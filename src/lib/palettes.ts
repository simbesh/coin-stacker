import { LocalStorageKeys } from './constants'

export const palettes = ['Graphite', 'Slate', 'Glacier', 'Dusk', 'Ember', 'Tasman', 'Reef', 'Follow trade'] as const
export type Palette = (typeof palettes)[number]

export function readPalette(value: string | null | undefined): Palette {
    return palettes.find((name) => name === value) ?? 'Graphite'
}

// Run before first paint, including direct links to a Sell comparison.
export const paletteScript = `try {
    const root = document.documentElement
    const palette = localStorage.getItem('${LocalStorageKeys.Palette}')
    if (${JSON.stringify(palettes)}.includes(palette)) root.dataset.palette = palette
    if (new URLSearchParams(location.search).get('side') === 'sell') root.dataset.side = 'sell'
} catch {}`
