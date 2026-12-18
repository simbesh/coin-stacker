// @ts-expect-error -- Bun provides bun:test at runtime without installed type definitions.
import { expect, test } from 'bun:test'
import { coinAmountColour } from './coin-amount-colour'
import { markets } from './constants'

test('every built-in coin has an amount colour distinct from the custom coin fallback', () => {
    const fallback = coinAmountColour('CUSTOM')
    for (const symbol of markets) {
        expect(coinAmountColour(symbol)).not.toBe(fallback)
    }
})

test('history matches symbols regardless of case and uses yellow for custom coins', () => {
    expect(coinAmountColour('btc')).toBe(coinAmountColour('BTC'))
    expect(coinAmountColour('CUSTOM')).toBe('text-yellow-800 dark:text-yellow-400')
})
