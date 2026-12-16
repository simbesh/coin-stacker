'use client'

import { useLocalStorage, useMediaQuery } from '@uidotdev/usehooks'
import assets from 'cryptocurrency-icons/manifest.json'
import { Check, ChevronDown, Plus } from 'lucide-react'
import Image from 'next/image'
import { useState } from 'react'
import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { markets } from '@/lib/constants'
import Coin from './CoinIcon'

const quotes = ['AUD', 'USD', 'USDT', 'USDC']
const names = new Map(assets.map(({ symbol, name }) => [symbol, name]))
names.set('AUD', 'Australian dollar')
names.set('USD', 'US dollar')
names.set('SOL', 'Solana')

function CurrencyIcon({ symbol }: { symbol: string }) {
    if (symbol === 'AUD') {
        return <Image alt="" height={24} src="/au-flag-32.png" width={24} />
    }
    return <Coin className="size-6" symbol={symbol} />
}

interface Props {
    optionType: 'Coin' | 'Quote'
    setValue: (value: string) => void
    value: string
}

export function Combobox({ optionType, value, setValue }: Props) {
    const [open, setOpen] = useState(false)
    const [search, setSearch] = useState('')
    const isSmallDevice = useMediaQuery('(max-width: 768px)')
    const [custom, setCustom] = useLocalStorage<string[]>(`${optionType}-values`, [])
    const options = [...new Set([...(optionType === 'Coin' ? markets : quotes), ...custom])]
    const query = search.trim().toUpperCase()
    const filtered = options.filter(
        (symbol) => symbol.includes(query) || names.get(symbol)?.toUpperCase().includes(query),
    )
    const listId = `${optionType}-combobox-list`

    function changeOpen(next: boolean) {
        setOpen(next)
        if (!next) {
            setSearch('')
        }
    }

    function choose(symbol: string) {
        setValue(symbol)
        changeOpen(false)
    }

    return (
        <Popover onOpenChange={changeOpen} open={open}>
            <PopoverTrigger asChild>
                <button
                    aria-controls={listId}
                    aria-expanded={open}
                    aria-label={`Select ${optionType}, ${value}`}
                    className="currency-select"
                    role="combobox"
                    type="button"
                >
                    <CurrencyIcon key={value} symbol={value} />
                    <span className="truncate">{value}</span>
                    <ChevronDown className="size-4 shrink-0" />
                </button>
            </PopoverTrigger>
            <PopoverContent
                align="end"
                className="w-64 p-0"
                collisionPadding={12}
                onOpenAutoFocus={(e) => isSmallDevice && e.preventDefault()}
            >
                <Command shouldFilter={false}>
                    <CommandInput
                        maxLength={32}
                        onValueChange={setSearch}
                        placeholder={optionType === 'Coin' ? 'Search coins' : 'Search currencies'}
                        value={search}
                    />
                    <CommandList className="max-h-[min(17rem,40dvh)]" id={listId}>
                        <CommandGroup>
                            {filtered.map((symbol) => (
                                <CommandItem
                                    className="cursor-pointer gap-2 rounded-lg p-2"
                                    key={symbol}
                                    onSelect={() => choose(symbol)}
                                    value={symbol}
                                >
                                    <CurrencyIcon symbol={symbol} />
                                    <span className="font-medium">{symbol}</span>
                                    <span className="truncate text-muted-foreground text-xs">{names.get(symbol)}</span>
                                    {value === symbol && <Check className="ml-auto size-4 shrink-0" />}
                                </CommandItem>
                            ))}
                            {query && !options.includes(query) && (
                                <CommandItem
                                    className="cursor-pointer gap-2 p-2"
                                    onSelect={() => {
                                        setCustom([...custom, query])
                                        choose(query)
                                    }}
                                    value={query}
                                >
                                    <Plus className="size-4" /> Add {query}
                                </CommandItem>
                            )}
                        </CommandGroup>
                    </CommandList>
                </Command>
            </PopoverContent>
        </Popover>
    )
}
