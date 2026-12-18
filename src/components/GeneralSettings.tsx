'use client'

import { CircleAlert, RotateCcw, Search, Settings, X } from 'lucide-react'
import { type ReactNode, useRef, useState } from 'react'
import { ExchangeFeeInput } from '@/components/ExchangeFeeInput'
import ExchangeIcon from '@/components/ExchangeIcon'
import Feedback from '@/components/Feedback'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { filterExchanges, useEnabledExchanges } from '@/lib/enabled-exchanges'
import { resolveExchangeFees, useExchangeFees } from '@/lib/exchange-fees'
import { cn, defaultExchangeFees, exchangeTypes, formatExchangeName } from '@/lib/utils'

const allExchanges = filterExchanges('')

interface ExchangeTileProps {
    enabled: boolean
    exchange: string
    fee: number
    hidden: boolean
    onChange: (enabled: boolean) => void
    onFeeChange: (rate: number) => void
}

function ExchangeTile({ enabled, exchange, fee, hidden, onChange, onFeeChange }: ExchangeTileProps) {
    return (
        <li
            className={cn(
                'flex min-w-0 flex-col overflow-hidden rounded-xl border transition-colors',
                enabled ? 'border-ring/70 bg-ring/[0.035] ring-1 ring-ring/70' : 'text-muted-foreground',
            )}
            hidden={hidden}
        >
            <div className="relative flex flex-1 items-center justify-center px-1 py-2.5 text-center font-medium text-xs hover:bg-ring/5">
                <ExchangeIcon
                    aria-hidden
                    className="min-w-0 flex-col gap-1.5"
                    exchange={exchange}
                    imageClassName={cn('my-0 size-6.5 rounded-[6px]', !enabled && 'opacity-60 grayscale')}
                    labelClassName="max-w-full text-balance leading-tight"
                    withLabel
                />
                {enabled && <span aria-hidden className="absolute top-2 right-2 size-1.5 rounded-full bg-ring" />}
                <input
                    aria-label={formatExchangeName(exchange)}
                    checked={enabled}
                    className="absolute inset-0 size-full cursor-pointer appearance-none rounded-t-[11px] focus-visible:-outline-offset-2"
                    onChange={(event) => onChange(event.target.checked)}
                    title={exchangeTypes[exchange] === 'broker' ? 'Broker exchange' : 'Order book exchange'}
                    type="checkbox"
                />
            </div>
            <ExchangeFeeInput exchange={exchange} fee={fee} onCommit={onFeeChange} />
        </li>
    )
}

function ExchangePicker() {
    const { fees, setFees } = useExchangeFees()
    const { enabledExchanges, setExchangeEnabled, updateSelection } = useEnabledExchanges()
    const [query, setQuery] = useState('')
    const search = useRef<HTMLInputElement>(null)
    const exchanges = filterExchanges(query)
    const selected = allExchanges.filter((id) => enabledExchanges[id])
    const scope = query.trim() ? 'shown' : 'all'

    return (
        <>
            <div className="shrink-0 px-4 pt-2.5">
                <div className="mb-2 flex items-center justify-between pr-10">
                    <SheetTitle>Exchanges</SheetTitle>
                    <Button
                        className="gap-1.5 px-1 text-[13px] text-muted-foreground hover:text-foreground"
                        disabled={!exchanges.some((id) => fees[id] !== defaultExchangeFees[id])}
                        onClick={() => setFees(resolveExchangeFees(fees, exchanges))}
                        size="sm"
                        type="button"
                        variant="link"
                    >
                        <RotateCcw aria-hidden className="size-3.5" />
                        {query.trim() ? 'Reset shown fees' : 'Reset fees'}
                    </Button>
                </div>
                <div className="relative flex items-center">
                    <Search aria-hidden className="pointer-events-none absolute left-3 size-4 text-muted-foreground" />
                    <Input
                        aria-label="Search exchanges"
                        autoComplete="off"
                        className="bg-[var(--surface)] px-9 text-base sm:text-sm [&::-webkit-search-cancel-button]:hidden"
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder="Search exchanges"
                        ref={search}
                        type="search"
                        value={query}
                    />
                    {query && (
                        <Button
                            aria-label="Clear search"
                            className="absolute right-0 text-muted-foreground"
                            onClick={() => {
                                setQuery('')
                                search.current?.focus()
                            }}
                            size="icon"
                            type="button"
                            variant="ghost"
                        >
                            <X aria-hidden className="size-4" />
                        </Button>
                    )}
                </div>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2">
                    <output className="text-[13px] text-muted-foreground tabular-nums">
                        {selected.length} of {allExchanges.length} selected
                    </output>
                    <div className="-mr-2 flex items-center text-muted-foreground">
                        <Button
                            className="px-2 text-[13px] text-foreground"
                            disabled={exchanges.every((id) => enabledExchanges[id])}
                            onClick={() => updateSelection({ exchanges, enabled: true })}
                            size="sm"
                            type="button"
                            variant="link"
                        >
                            Select {scope}
                        </Button>
                        <span aria-hidden>·</span>
                        <Button
                            className="px-2 text-[13px] text-foreground"
                            disabled={!exchanges.some((id) => enabledExchanges[id])}
                            onClick={() => updateSelection({ exchanges, enabled: false })}
                            size="sm"
                            type="button"
                            variant="link"
                        >
                            Clear {scope}
                        </Button>
                    </div>
                </div>
                {selected.length === 0 && (
                    <output className="flex items-center gap-2 pb-2 text-ring text-sm">
                        <CircleAlert aria-hidden className="size-4 shrink-0" />
                        Select at least one exchange to compare prices.
                    </output>
                )}
            </div>
            <ul className="grid min-h-0 flex-1 auto-rows-max grid-cols-2 content-start gap-2 overflow-y-auto overscroll-contain px-4 pt-1 pb-4 sm:gap-2.5 min-[360px]:grid-cols-3">
                {exchanges.length === 0 && (
                    <li className="col-span-full py-8 text-center text-muted-foreground text-sm">
                        <output>No exchanges found.</output>
                    </li>
                )}
                {allExchanges.map((exchange) => (
                    <ExchangeTile
                        enabled={enabledExchanges[exchange] ?? false}
                        exchange={exchange}
                        fee={fees[exchange] ?? 0}
                        hidden={!exchanges.includes(exchange)}
                        key={exchange}
                        onChange={(enabled) => setExchangeEnabled(exchange, enabled)}
                        onFeeChange={(rate) => setFees({ ...fees, [exchange]: rate })}
                    />
                ))}
            </ul>
        </>
    )
}

export default function GeneralSettings({ children }: { children?: ReactNode }) {
    return (
        <Sheet>
            <SheetTrigger asChild>
                {children ?? (
                    <Button
                        aria-label="Exchange settings"
                        size="icon"
                        title="Exchange settings"
                        type="button"
                        variant="ghost"
                    >
                        <Settings className="size-5" />
                    </Button>
                )}
            </SheetTrigger>
            <SheetContent
                className="flex h-dvh w-full flex-col gap-0 bg-card p-0 sm:max-w-[464px] [&>button]:top-2 [&>button]:right-2 [&>button]:grid [&>button]:size-10 [&>button]:place-items-center"
                onEscapeKeyDown={(event) => {
                    if (event.target instanceof HTMLInputElement && event.target.dataset.editing === 'true') {
                        event.preventDefault()
                    }
                }}
                onOpenAutoFocus={(event) => {
                    if (event.currentTarget instanceof HTMLElement) {
                        event.preventDefault()
                        event.currentTarget.focus()
                    }
                }}
            >
                <SheetDescription className="sr-only">Choose exchanges and edit their trading fees.</SheetDescription>
                <ExchangePicker />
                <div className="flex shrink-0 items-center justify-between border-t py-2 pr-5 pl-2 text-muted-foreground text-xs">
                    <Feedback />
                    <span>
                        v{process.env.APP_VERSION} · {process.env.COMMIT_HASH}
                    </span>
                </div>
            </SheetContent>
        </Sheet>
    )
}
