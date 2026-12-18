// @ts-expect-error -- Bun provides bun:test at runtime without installed type definitions.
import { expect, test } from 'bun:test'
import { runInNewContext } from 'node:vm'
import { LocalStorageKeys } from './constants'
import { paletteScript, palettes, readPalette } from './palettes'

function firstPaint(saved: string | null, search = '') {
    const dataset: Record<string, string> = {}
    runInNewContext(paletteScript, {
        document: { documentElement: { dataset } },
        localStorage: { getItem: (key: string) => (key === LocalStorageKeys.Palette ? saved : null) },
        location: { search },
        URLSearchParams,
    })
    return dataset
}

test('a sell link restores Follow trade before the comparison controls mount', () => {
    expect(firstPaint('Follow trade', '?coin=ETH&side=sell')).toEqual({ palette: 'Follow trade', side: 'sell' })
    expect(firstPaint('Follow trade', '?side=buy')).toEqual({ palette: 'Follow trade' })
})

test('Slate appears first, followed by Graphite, and is the default theme', () => {
    expect(palettes.slice(0, 2)).toEqual(['Slate', 'Graphite'])
    expect(readPalette(firstPaint(null).palette)).toBe('Slate')
    expect(readPalette(firstPaint('unknown').palette)).toBe('Slate')
    expect(readPalette('unknown')).toBe('Slate')
})

test('the picker restores each saved selection', () => {
    for (const name of palettes) {
        expect(readPalette(firstPaint(name, '?side=sell').palette)).toBe(name)
    }
})
