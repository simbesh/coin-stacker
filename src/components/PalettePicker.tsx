'use client'

import { Check, Palette as PaletteIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { LocalStorageKeys } from '@/lib/constants'
import { type Palette, palettes, readPalette } from '@/lib/palettes'

const contours = Array.from({ length: 12 }, (_, i) => i * 2)

function Swatch({ name }: { name: Palette }) {
    return (
        <span aria-hidden="true" className="palette-swatch" data-palette={name}>
            <svg fill="none" preserveAspectRatio="none" viewBox="0 0 74 44">
                <title>{name}</title>
                {name === 'Follow trade' && (
                    <defs>
                        <linearGradient id="trade-wave">
                            <stop offset=".4" stopColor="var(--buy-accent)" />
                            <stop offset=".6" stopColor="var(--sell-accent)" />
                        </linearGradient>
                    </defs>
                )}
                {contours.map((y) => (
                    <path
                        d={`M-2 ${8 + y} C25 ${16 + y * 1.8} 48 ${40 - y * 1.8} 76 ${16 + y}`}
                        key={y}
                        opacity={1 - y / 29}
                        stroke="currentColor"
                        strokeWidth=".9"
                    />
                ))}
            </svg>
            <Check className="palette-check" strokeWidth={3} />
        </span>
    )
}

export default function PalettePicker() {
    const active = useRef<HTMLInputElement>(null)
    const [open, setOpen] = useState(false)
    const [selected, setSelected] = useState(() => readPalette(document.documentElement.dataset.palette))

    useEffect(() => {
        function syncPalette(event: StorageEvent) {
            if (event.key === LocalStorageKeys.Palette || event.key === null) {
                const next = readPalette(event.newValue)
                document.documentElement.dataset.palette = next
                setSelected(next)
            }
        }
        window.addEventListener('storage', syncPalette)
        return () => window.removeEventListener('storage', syncPalette)
    }, [])

    function choose(name: Palette) {
        document.documentElement.dataset.palette = name
        setSelected(name)
        try {
            localStorage.setItem(LocalStorageKeys.Palette, name)
        } catch {
            // Keep the selection for this tab if storage is blocked.
        }
    }

    return (
        <Popover onOpenChange={setOpen} open={open}>
            <PopoverTrigger asChild>
                <Button
                    aria-label="Colour theme"
                    className="data-[state=open]:bg-accent data-[state=open]:text-[var(--highlight)]"
                    size="icon"
                    title="Colour theme"
                    variant="ghost"
                >
                    <PaletteIcon className="size-5" />
                </Button>
            </PopoverTrigger>
            <PopoverContent
                align="end"
                alignOffset={-40}
                aria-label="Colour theme"
                className="max-h-(--radix-popover-content-available-height) w-[352px] max-w-(--radix-popover-content-available-width) overflow-y-auto rounded-2xl max-[376px]:p-3"
                collisionPadding={12}
                onOpenAutoFocus={(event) => {
                    event.preventDefault()
                    active.current?.focus({ preventScroll: true })
                }}
                sideOffset={10}
            >
                <fieldset>
                    <legend className="mb-3 w-full font-semibold text-sm">
                        Colour theme
                        {selected === 'Follow trade' && (
                            <span className="float-right flex items-center gap-3 font-medium text-xs">
                                <span className="flex items-center gap-1.5">
                                    <span className="size-2 rounded-full bg-[var(--buy-accent)]" />
                                    Buy
                                </span>
                                <span className="flex items-center gap-1.5">
                                    <span className="size-2 rounded-full bg-[var(--sell-accent)]" />
                                    Sell
                                </span>
                            </span>
                        )}
                    </legend>
                    <div className="grid grid-cols-4 gap-x-2 gap-y-3">
                        {palettes.map((name) => (
                            <label className="palette-option" key={name}>
                                <input
                                    checked={selected === name}
                                    className="sr-only"
                                    name="palette"
                                    onChange={() => choose(name)}
                                    onClick={(event) => {
                                        // Arrow keys also trigger radio clicks. Keep the group open for navigation.
                                        if (event.detail > 0) {
                                            setOpen(false)
                                        }
                                    }}
                                    ref={selected === name ? active : undefined}
                                    type="radio"
                                    value={name}
                                />
                                <Swatch name={name} />
                                <span className="justify-self-center whitespace-nowrap">{name}</span>
                            </label>
                        ))}
                    </div>
                </fieldset>
            </PopoverContent>
        </Popover>
    )
}
