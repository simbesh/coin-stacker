// @ts-expect-error -- Bun supplies bun:test at runtime without installed type definitions.
import { afterEach, expect, mock, spyOn, test } from 'bun:test'
import { defaultExchangeFees, getBestOrders } from '@/lib/utils'
import { MarketNotFoundError } from '../types'
import { getPepperstoneCryptoOrderBook } from './pepperstonecrypto'

afterEach(() => mock.restore())

test('fetches one spot snapshot and applies fees once across multiple price levels', async () => {
    const request = spyOn(globalThis, 'fetch')
    request.mockResolvedValueOnce(
        Response.json({
            lastUpdateId: 123,
            asks: [
                ['110', '2'],
                ['100', '0.5'],
            ],
            bids: [
                ['80', '2'],
                ['90', '0.5'],
            ],
        }),
    )
    const value = await getPepperstoneCryptoOrderBook('BTC', 'AUD')
    expect(request).toHaveBeenCalledTimes(1)
    expect(request).toHaveBeenCalledWith(
        'https://api.pcrypto.com/openapi/quote/v1/depth?symbol=BTCAUD&limit=50',
        expect.objectContaining({ cache: 'no-store', signal: expect.any(AbortSignal) }),
    )
    const books = { pepperstonecrypto: { value } }
    const buy = getBestOrders(books, 1, defaultExchangeFees, 'BTC', 'AUD', 'buy', 'BTC')
    expect(buy.sortedBests[0]).toMatchObject({ grossAveragePrice: 105, feeRate: 0.001, netCost: 105.105 })
    const sell = getBestOrders(books, 1, { pepperstonecrypto: 0.002 }, 'BTC', 'AUD', 'sell', 'BTC')
    expect(sell.sortedBests[0]).toMatchObject({ grossAveragePrice: 85, feeRate: 0.002, netCost: 84.83 })
})

test('accepts exact fractional fills but excludes partial fills from comparisons', async () => {
    const request = spyOn(globalThis, 'fetch')
    request.mockResolvedValueOnce(
        Response.json({
            asks: [
                ['100', '0.1'],
                ['110', '0.7'],
            ],
            bids: [],
        }),
    )
    const books = { pepperstonecrypto: { value: await getPepperstoneCryptoOrderBook('BTC', 'AUD') } }
    const exact = getBestOrders(books, 0.8, defaultExchangeFees, 'BTC', 'AUD', 'buy', 'BTC')
    expect(exact.sortedBests).toHaveLength(1)
    const large = getBestOrders(books, 1, defaultExchangeFees, 'BTC', 'AUD', 'buy', 'BTC')
    expect(large.sortedBests).toEqual([])
    expect(large.orderbookErrors[0]?.error.name).toContain('Insufficient liquidity')
})

test('reports unsupported markets even when the API returns HTTP 200', async () => {
    const request = spyOn(globalThis, 'fetch')
    request.mockResolvedValueOnce(Response.json({ code: -100_011, msg: 'Not supported symbols' }))
    await expect(getPepperstoneCryptoOrderBook('ADA', 'AUD')).rejects.toThrow(MarketNotFoundError)
})

test('distinguishes upstream errors from unsupported markets', async () => {
    const request = spyOn(globalThis, 'fetch')
    request.mockResolvedValueOnce(new Response('Unavailable', { status: 503 }))
    await expect(getPepperstoneCryptoOrderBook('ETH', 'AUD')).rejects.toThrow('HTTP 503')
    request.mockResolvedValueOnce(Response.json({ code: -1003, msg: 'Too many requests' }))
    await expect(getPepperstoneCryptoOrderBook('ETH', 'AUD')).rejects.toThrow('API error: -1003')
})

test('rejects malformed depth before it can affect a comparison', async () => {
    const request = spyOn(globalThis, 'fetch')
    for (const asks of [undefined, [['10', '0']], [['Infinity', '2']], [[true, 1]], [['3', '-1']]]) {
        request.mockResolvedValueOnce(Response.json({ asks, bids: [] }))
        await expect(getPepperstoneCryptoOrderBook('BTC', 'AUD')).rejects.toThrow('invalid order book')
    }
})

test('propagates timeout and invalid JSON failures without quoting a price', async () => {
    const request = spyOn(globalThis, 'fetch')
    const timeout = new DOMException('Request timed out', 'TimeoutError')
    request.mockRejectedValueOnce(timeout)
    await expect(getPepperstoneCryptoOrderBook('BTC', 'AUD')).rejects.toBe(timeout)
    request.mockResolvedValueOnce(new Response('not JSON'))
    await expect(getPepperstoneCryptoOrderBook('BTC', 'AUD')).rejects.toThrow(SyntaxError)
})
