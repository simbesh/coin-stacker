import { z } from 'zod'
import { type ExchangeHandler, MarketNotFoundError } from '../types'

const DEPTH_URL = 'https://api.pcrypto.com/openapi/quote/v1/depth'
const INVALID_SYMBOL = -100_010
const UNSUPPORTED_SYMBOL = -100_011

const decimal = z.union([z.string(), z.number()]).pipe(z.coerce.number<string | number>().finite().positive())
const levels = z.array(z.tuple([decimal, decimal]))
const depth = z.object({
    asks: levels,
    bids: levels,
    lastUpdateId: z.number().int().optional(),
})

export const getPepperstoneCryptoOrderBook: ExchangeHandler = async (base, quote) => {
    const params = new URLSearchParams({ symbol: `${base}${quote}`.toUpperCase(), limit: '50' })
    const response = await fetch(`${DEPTH_URL}?${params}`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
    })
    if (!response.ok) {
        throw new Error(`Pepperstone Crypto API error: HTTP ${response.status}`)
    }

    // Pepperstone returns application errors with HTTP 200, including unsupported markets.
    const payload: unknown = await response.json()
    if (payload && typeof payload === 'object' && 'code' in payload) {
        if (payload.code === INVALID_SYMBOL || payload.code === UNSUPPORTED_SYMBOL) {
            throw new MarketNotFoundError(`${base}/${quote}`, 'pepperstonecrypto')
        }
        throw new Error(`Pepperstone Crypto API error: ${payload.code}`)
    }

    const book = depth.safeParse(payload)
    if (!book.success) {
        throw new Error(`Pepperstone Crypto returned an invalid order book for ${base}/${quote}`)
    }

    const timestamp = Date.now()
    return {
        asks: book.data.asks.sort(([a], [b]) => a - b),
        bids: book.data.bids.sort(([a], [b]) => b - a),
        datetime: new Date(timestamp).toISOString(),
        nonce: book.data.lastUpdateId ?? timestamp,
        timestamp,
    }
}
