// @ts-expect-error -- Bun provides bun:test at runtime without installed type definitions.
import { expect, test } from 'bun:test'
import { defaultTradeAmount, isValidAmount, recentComparisons } from './comparison'

test('only a new BTC buy starts at 0.1', () => {
    expect(defaultTradeAmount('buy', 'BTC')).toBe('0.1')
    expect(defaultTradeAmount('sell', 'BTC')).toBe('1')
    expect(defaultTradeAmount('buy', 'ETH')).toBe('1')
})

test('only positive finite trade amounts can be compared', () => {
    expect(['0.000001', '1', '2.5'].every(isValidAmount)).toBe(true)
    expect(['', '0', '-1', '1 BTC', 'Infinity', '1e350'].some(isValidAmount)).toBe(false)
})

test('history distinguishes currencies and moves repeated comparisons to the front', () => {
    const saved = { coin: 'BTC', amount: '1', side: 'buy' } as const
    const usd = { ...saved, quote: 'USD' }
    const aud = { ...saved, quote: 'AUD' }
    expect(recentComparisons([usd, saved], aud)).toEqual([aud, usd])
    expect(recentComparisons([aud, usd], usd)).toEqual([usd, aud])
    expect(
        recentComparisons(
            Array.from({ length: 6 }, (_, i) => ({ ...saved, amount: String(i + 2) })),
            usd,
        ),
    ).toHaveLength(6)
})
