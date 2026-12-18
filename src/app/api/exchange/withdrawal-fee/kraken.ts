import { createHash, createHmac } from 'node:crypto'
import { captureException } from '@sentry/nextjs'
import { z } from 'zod'

const REFRESH_MS = 15 * 60_000
const RETRY_MS = 60_000
const MAX_AGE_MS = 60 * 60_000

const decimal = z
    .string()
    .regex(/^\+?(?:\d+\.?\d*|\.\d+)$/)
    .transform(Number)
    .pipe(z.number().finite())
const asset = z.object({ class: z.string(), name: z.string().min(1) })
const money = z.object({ asset, amount: decimal })
const method = z.object({
    asset,
    method_id: z.string().min(1),
    method_name: z.string(),
    network: z.object({ network_id: z.string().min(1), network_name: z.string().min(1) }).optional(),
    minimum_amount: decimal.optional(),
    maximum_amount: decimal.optional(),
    fees: z.object({
        base: money,
        included: z.boolean(),
        percentage: decimal.optional(),
        min: money.optional(),
        max: money.optional(),
    }),
})
const pageSchema = z.object({ methods: z.array(z.unknown()), next_cursor: z.string().min(1).optional() })
type Method = z.infer<typeof method>

const nativeNetworks: Record<string, string[]> = {
    BTC: ['bitcoin', 'btc', 'xbt'],
    ETH: ['ethereum', 'eth', 'erc20', 'ethereumerc20'],
    SOL: ['solana', 'sol'],
    XRP: ['xrp', 'xrpledger', 'ripple'],
    ADA: ['cardano', 'ada'],
    DOGE: ['dogecoin', 'doge'],
    LTC: ['litecoin', 'ltc'],
    BCH: ['bitcoincash', 'bch'],
    AVAX: ['avalanchecchain', 'avaxc', 'avalanche'],
    DOT: ['polkadot', 'dot', 'polkadotassethub'],
    XLM: ['stellar', 'xlm'],
    ETC: ['ethereumclassic', 'etc'],
    ALGO: ['algorand', 'algo'],
    XTZ: ['tezos', 'xtz'],
    EOS: ['eos', 'vaulta'],
    MATIC: ['polygon', 'polygonpos', 'matic'],
    SUI: ['sui'],
    TRUMP: ['solana', 'sol'],
    HYPE: ['hyperliquid', 'hyperevm'],
}
const separators = /[\s_()-]/g

function symbol(name: string) {
    const code = name.toUpperCase()
    if (code === 'XBT') {
        return 'BTC'
    }
    return code === 'XDG' ? 'DOGE' : code
}

function selectMethod(methods: Method[], coin: string) {
    // Compare tokens on Ethereum by default. Never substitute Lightning, a wrapped asset or the cheapest chain.
    const networks = nativeNetworks[coin] ?? ['ethereum', 'eth', 'erc20', 'ethereumerc20']
    const candidates = methods.filter(
        ({ network }) => network && networks.includes(network.network_name.toLowerCase().replace(separators, '')),
    )
    if (candidates.length === 1) {
        return candidates[0]
    }
    if (new Set(candidates.map((item) => item.network?.network_id)).size !== 1) {
        return
    }
    const standard = candidates.filter((item) => item.method_name.toLowerCase() === 'standard')
    return standard.length === 1 ? standard[0] : undefined
}

function projectFee(methods: Method[], coin: string, stale: boolean) {
    const selected = selectMethod(methods, coin)
    if (!selected?.network || selected.fees.percentage) {
        return { fees: {} }
    }
    const { base, included, min, max } = selected.fees
    for (const component of [base, min, max]) {
        if (component && (component.asset.class !== 'currency' || symbol(component.asset.name) !== coin)) {
            return { fees: {} }
        }
    }
    const floor = min?.amount ?? 0
    const ceiling = max?.amount ?? Number.POSITIVE_INFINITY
    if (floor > ceiling || (selected.minimum_amount ?? 0) > (selected.maximum_amount ?? Number.POSITIVE_INFINITY)) {
        return { fees: {} }
    }
    return {
        fees: { [coin]: Math.min(ceiling, Math.max(floor, base.amount)) },
        feeType: 'dynamic' as const,
        estimate: {
            network: selected.network.network_name,
            included,
            minimum: selected.minimum_amount,
            maximum: selected.maximum_amount,
            stale,
        },
    }
}

interface Credentials {
    key: string
    secret: string
}

async function loadMethods(credentials: Credentials, nextNonce: () => string) {
    const methods = new Map<string, Method>()
    const cursors = new Set<string>()
    const signal = AbortSignal.timeout(10_000)
    let query = 'limit=10000'
    while (true) {
        // Funding Beta signs the exact query and an empty GET body, unlike Kraken's legacy private API.
        const path = `/funding/v1/methods/withdraw?${query}`
        const nonce = nextNonce()
        const digest = createHash('sha256').update(nonce).digest()
        const signature = createHmac('sha512', Buffer.from(credentials.secret, 'base64'))
            .update(path)
            .update(digest)
            .digest('base64')
        const response = await fetch(`https://api.kraken.com${path}`, {
            cache: 'no-store',
            redirect: 'error',
            signal,
            headers: { 'API-Key': credentials.key, 'API-Nonce': nonce, 'API-Sign': signature },
        })
        if (!response.ok) {
            throw new Error(`Kraken methods request failed (HTTP ${response.status})`)
        }
        const page = pageSchema.parse(await response.json())
        for (const raw of page.methods) {
            const result = method.safeParse(raw)
            if (result.success && result.data.asset.class === 'currency' && result.data.network) {
                methods.set(result.data.method_id, result.data)
            }
        }
        if (!page.next_cursor) {
            break
        }
        if (cursors.has(page.next_cursor)) {
            throw new Error('Kraken repeated a funding cursor')
        }
        cursors.add(page.next_cursor)
        query = new URLSearchParams({ cursor: page.next_cursor }).toString()
    }
    if (!methods.size) {
        throw new Error('No usable Kraken withdrawal methods')
    }
    return { methods: [...methods.values()], fetchedAt: Date.now() }
}

export function createKrakenFeeLookup(credentials?: Credentials) {
    let snapshot: Awaited<ReturnType<typeof loadMethods>> | undefined
    let pending: Promise<void> | undefined
    let retryAt = 0
    let nonce = 0

    function nextNonce() {
        nonce = Math.max(Date.now(), nonce + 1)
        return String(nonce)
    }

    async function refresh(keys: Credentials) {
        try {
            snapshot = await loadMethods(keys, nextNonce)
        } catch {
            retryAt = Date.now() + RETRY_MS
            // Avoid sending signed request details, cursor values or exchange responses to monitoring.
            captureException(new Error('Could not refresh Kraken withdrawal fees'))
        } finally {
            pending = undefined
        }
    }

    return async (currency: string) => {
        if (!credentials) {
            return { fees: {} }
        }
        const now = Date.now()
        if (now >= retryAt && (!snapshot || now - snapshot.fetchedAt >= REFRESH_MS)) {
            pending ??= refresh(credentials)
            await pending
        }
        if (!snapshot || Date.now() - snapshot.fetchedAt >= MAX_AGE_MS) {
            return { fees: {} }
        }
        const coin = symbol(currency)
        const methods = snapshot.methods.filter((item) => symbol(item.asset.name) === coin)
        return projectFee(methods, coin, Date.now() - snapshot.fetchedAt >= REFRESH_MS)
    }
}
