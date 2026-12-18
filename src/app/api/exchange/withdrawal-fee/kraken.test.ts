// @ts-expect-error -- Bun supplies bun:test at runtime without installed type definitions.
import { afterEach, expect, mock, spyOn, test } from 'bun:test'
import { createKrakenFeeLookup } from './kraken'

const credentials = { key: 'test-only', secret: 'Zml4dHVyZQ==' }
const now = 1_700_000_000_000
const endpoint = 'https://api.kraken.com/funding/v1/methods/withdraw'

function method(name: string, network: string, amount: string) {
    const asset = { class: 'currency', name }
    return {
        asset,
        network: { network_id: network, network_name: network },
        method_id: `${name}-${network}`,
        method_name: 'Standard',
        fees: { base: { asset, amount }, included: true },
    }
}

const btc = method('XBT', 'Bitcoin', '0.000015')
const usdc = method('USDC', 'Ethereum (ERC-20)', '1')

afterEach(() => mock.restore())

test('disabled integration leaves the median fallback intact without making a request', async () => {
    const request = spyOn(globalThis, 'fetch').mockRejectedValue(new Error('unexpected request'))
    expect(await createKrakenFeeLookup()('BTC')).toEqual({ fees: {} })
    expect(request).not.toHaveBeenCalled()
})

test('signs the exact path, follows cursor alone and shares a complete snapshot across coins', async () => {
    spyOn(Date, 'now').mockReturnValue(now)
    const request = spyOn(globalThis, 'fetch')
        .mockResolvedValueOnce(
            Response.json({ methods: [method('BTC', 'Lightning', '0'), usdc], next_cursor: 'a+b/=' }),
        )
        .mockResolvedValueOnce(Response.json({ methods: [btc, method('USDC', 'Solana', '0')] }))
    const lookup = createKrakenFeeLookup(credentials)
    const [bitcoin, stable] = await Promise.all([lookup('BTC'), lookup('USDC')])
    expect(bitcoin).toEqual({
        fees: { BTC: 0.000_015 },
        feeType: 'dynamic',
        estimate: { network: 'Bitcoin', included: true, stale: false },
    })
    expect(stable.fees).toEqual({ USDC: 1 })
    expect(await lookup('BTC')).toEqual(bitcoin)
    expect(request).toHaveBeenCalledTimes(2)
    // Independent vectors generated with Python hashlib and hmac using Kraken's Funding guide.
    expect(request).toHaveBeenNthCalledWith(
        1,
        `${endpoint}?limit=10000`,
        expect.objectContaining({
            cache: 'no-store',
            redirect: 'error',
            headers: {
                'API-Key': credentials.key,
                'API-Nonce': String(now),
                'API-Sign': '8f+N6jrdf2/wMDotKr4+xpNZM76vpi97zZ8wFNot5ZgOhMOS90TJ2GcAIiRel8T2ZiroyHejgSb4737BIkYuOQ==',
            },
        }),
    )
    expect(request).toHaveBeenNthCalledWith(
        2,
        `${endpoint}?cursor=a%2Bb%2F%3D`,
        expect.objectContaining({
            headers: {
                'API-Key': credentials.key,
                'API-Nonce': String(now + 1),
                'API-Sign': 'SZATz4YKclk2jut1qiqyYuUTQhwux4fH7WiJJOUir/0l8CAzWB7bbMQRfuUHGz2spWB5+mKekdRjWidtP7Vpcg==',
            },
        }),
    )
})

test('prefers Standard, respects fee floors and caps, and preserves zero and transaction bounds', async () => {
    const sol = method('SOL', 'Solana', '0')
    const doge = method('XDG', 'Dogecoin', '5')
    spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        Response.json({
            methods: [
                { ...usdc, method_id: 'fast', method_name: 'Fast' },
                {
                    ...usdc,
                    minimum_amount: '5',
                    maximum_amount: '500',
                    fees: { ...usdc.fees, included: false, min: { asset: usdc.asset, amount: '2' } },
                },
                { ...sol, fees: { ...sol.fees, percentage: '0.00' } },
                { ...doge, fees: { ...doge.fees, max: { asset: doge.asset, amount: '3' } } },
            ],
        }),
    )
    const lookup = createKrakenFeeLookup(credentials)
    expect(await lookup('USDC')).toMatchObject({
        fees: { USDC: 2 },
        estimate: { minimum: 5, maximum: 500, included: false },
    })
    expect((await lookup('SOL')).fees).toEqual({ SOL: 0 })
    expect((await lookup('DOGE')).fees).toEqual({ DOGE: 3 })
})

test('falls back for unsupported, ambiguous, malformed, percentage and cross-asset fees', async () => {
    const eth = method('ETH', 'Ethereum', '1')
    const sol = method('SOL', 'Solana', '1')
    spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        Response.json({
            methods: [
                { ...btc, fees: { ...btc.fees, percentage: '0.1' } },
                method('BTC', 'Lightning', '0'),
                { ...usdc, fees: btc.fees },
                eth,
                { ...eth, method_id: 'another' },
                { ...sol, fees: { ...sol.fees, min: btc.fees.base } },
                method('LINK', 'Ethereum', '1x'),
                method('USDT', 'Tron', '1'),
                method('ADA', 'Cardano', '-1'),
            ],
        }),
    )
    const lookup = createKrakenFeeLookup(credentials)
    for (const coin of ['BTC', 'USDC', 'ETH', 'SOL', 'LINK', 'USDT', 'ADA', 'XRP']) {
        expect(await lookup(coin)).toEqual({ fees: {} })
    }
})

test('discards partial refreshes, backs off, expires stale fees and recovers', async () => {
    const clock = spyOn(Date, 'now').mockReturnValue(now)
    const request = spyOn(globalThis, 'fetch')
        .mockResolvedValueOnce(Response.json({ methods: [btc] }))
        .mockResolvedValueOnce(Response.json({ methods: [usdc], next_cursor: 'another' }))
        .mockResolvedValueOnce(new Response(null, { status: 429 }))
        .mockResolvedValueOnce(Response.json({ methods: [] }))
        .mockResolvedValueOnce(Response.json({ methods: [usdc] }))
    const lookup = createKrakenFeeLookup(credentials)
    expect(await lookup('BTC')).toMatchObject({ estimate: { stale: false } })
    clock.mockReturnValue(now + 15 * 60_000)
    expect(await lookup('BTC')).toMatchObject({ estimate: { stale: true } })
    expect(await lookup('USDC')).toEqual({ fees: {} })
    expect(request).toHaveBeenCalledTimes(3)
    clock.mockReturnValue(now + 60 * 60_000)
    expect(await lookup('BTC')).toEqual({ fees: {} })
    clock.mockReturnValue(now + 61 * 60_000)
    expect((await lookup('USDC')).fees).toEqual({ USDC: 1 })
    expect(await lookup('BTC')).toEqual({ fees: {} })
})

test('stops a repeated cursor without publishing an incomplete page', async () => {
    const page = { methods: [btc], next_cursor: 'repeat' }
    const request = spyOn(globalThis, 'fetch')
        .mockResolvedValueOnce(Response.json(page))
        .mockResolvedValueOnce(Response.json(page))
    expect(await createKrakenFeeLookup(credentials)('BTC')).toEqual({ fees: {} })
    expect(request).toHaveBeenCalledTimes(2)
})
