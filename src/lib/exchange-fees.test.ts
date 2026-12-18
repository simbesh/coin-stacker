// @ts-expect-error -- Bun provides bun:test at runtime without installed type definitions.
import { expect, test } from 'bun:test'
import { migrateLegacyFees, parseFeePercentage, resolveExchangeFees } from './exchange-fees'
import { defaultExchangeFees } from './utils'

test('comparisons use current defaults for missing fees and preserve custom zero rates', () => {
    const fees = resolveExchangeFees({ binance: 0, retired: 0.01 })
    expect(fees).toEqual({ ...defaultExchangeFees, binance: 0 })
})

test('resetting filtered fees preserves custom rates outside the search', () => {
    const stored = { binance: 0.002, coinspot: 0.004, kraken: 0.003 }
    const fees = resolveExchangeFees(stored, ['binance', 'coinspot'])
    expect(fees).toEqual({ ...defaultExchangeFees, kraken: 0.003 })
    expect(stored.binance).toBe(0.002)
})

test('fees accept decimal percentages and preserve zero', () => {
    expect(parseFeePercentage('0')).toBe(0)
    expect(parseFeePercentage(' .08 ')).toBe(0.0008)
    expect(parseFeePercentage('0,45')).toBe(0.0045)
    expect(parseFeePercentage('0.125')).toBe(0.0013)
    expect(parseFeePercentage('100')).toBe(1)
})

test('invalid or incomplete input never changes a fee to zero', () => {
    for (const value of ['', ' ', '.', '1..2', '0.2abc', '1e2', '-1', '100.01']) {
        expect(parseFeePercentage(value)).toBeUndefined()
    }
})

test('legacy fees are updated during migration and later custom rates are preserved', () => {
    const oldRates = { binance: 0, kraken: 0.0026, okx: 0.005, coinstash: 0.0085 }
    expect(migrateLegacyFees(oldRates)).toEqual({ ...defaultExchangeFees, binance: 0 })
    expect(resolveExchangeFees(oldRates)).toMatchObject(oldRates)
})
