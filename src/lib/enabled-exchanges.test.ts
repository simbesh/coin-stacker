// @ts-expect-error -- Bun provides bun:test at runtime without installed type definitions.
import { expect, test } from 'bun:test'
import {
    filterExchanges,
    getDisabledExchanges,
    resolveEnabledExchanges,
    updateExchangePreferences,
} from './enabled-exchanges'
import { defaultEnabledExchanges, formatExchangeName } from './utils'

test('the picker lists all exchanges alphabetically and ignores case and spacing in searches', () => {
    const names = filterExchanges('').map(formatExchangeName)
    expect(names).toEqual(
        Object.keys(defaultEnabledExchanges)
            .map(formatExchangeName)
            .sort((a, b) => a.localeCompare(b, 'en-AU')),
    )
    expect(filterExchanges('  independent ReS ')).toEqual(['independentreserve'])
    expect(filterExchanges('btc markets')).toEqual(['btcmarkets'])
    expect(filterExchanges('no match')).toEqual([])
})

test('bulk edits affect only matching exchanges and preserve hidden preferences', () => {
    const initial = updateExchangePreferences(undefined, { exchanges: ['kraken'], enabled: false })
    const matches = filterExchanges('coin')
    const cleared = updateExchangePreferences(initial, { exchanges: matches, enabled: false })
    const restored = updateExchangePreferences(cleared, { exchanges: matches, enabled: true })
    expect(resolveEnabledExchanges(cleared)).toMatchObject({ kraken: false, coinspot: false, kucoin: false })
    expect(resolveEnabledExchanges(restored)).toMatchObject({ kraken: false, coinspot: true, kucoin: true })
    expect(restored.touched.binance).toBeUndefined()
    expect(initial.touched).toEqual({ kraken: true })
})

test('individual tile changes preserve other selections between clearing and selecting all', () => {
    const cleared = updateExchangePreferences(undefined, { exchanges: filterExchanges(''), enabled: false })
    expect(Object.values(resolveEnabledExchanges(cleared)).some(Boolean)).toBe(false)
    const first = updateExchangePreferences(cleared, { exchanges: ['kraken'], enabled: true })
    const pair = updateExchangePreferences(first, { exchanges: ['coinspot'], enabled: true })
    expect(resolveEnabledExchanges(pair)).toMatchObject({ kraken: true, coinspot: true, binance: false })
    const single = updateExchangePreferences(pair, { exchanges: ['coinspot'], enabled: false })
    expect(resolveEnabledExchanges(single)).toMatchObject({ kraken: true, coinspot: false, binance: false })
    const all = updateExchangePreferences(single, { exchanges: filterExchanges(''), enabled: true })
    expect(Object.values(resolveEnabledExchanges(all)).every(Boolean)).toBe(true)
})

test('enabling a filtered exchange removes only that exchange from the next request’s omissions', () => {
    const preferences = updateExchangePreferences(undefined, { exchanges: ['kraken', 'coinspot'], enabled: false })
    expect(getDisabledExchanges(resolveEnabledExchanges(preferences))).toEqual(['coinspot', 'kraken'])
    const updated = updateExchangePreferences(preferences, { exchanges: ['coinspot'], enabled: true })
    expect(getDisabledExchanges(resolveEnabledExchanges(updated))).toEqual(['kraken'])
})

test('filtered exchanges never duplicate a quote or an error when settings change after a comparison', () => {
    const settings = { kraken: false, coinspot: false, coinjar: false }
    const results = { best: [{ exchange: 'kraken' }], errors: [{ name: 'coinspot' }] }
    expect(getDisabledExchanges(settings, results)).toEqual(['coinjar'])
    expect(getDisabledExchanges({ ...settings, coinjar: true }, results)).toEqual([])
})
