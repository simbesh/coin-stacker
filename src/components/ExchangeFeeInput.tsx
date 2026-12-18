'use client'

import { round } from 'lodash'
import { Pencil } from 'lucide-react'
import { type CSSProperties, useState } from 'react'
import { parseFeePercentage } from '@/lib/exchange-fees'
import { cn, defaultExchangeFees, formatExchangeName } from '@/lib/utils'

interface ExchangeFeeInputProps {
    exchange: string
    fee: number
    onCommit: (rate: number) => void
}

export function ExchangeFeeInput({ exchange, fee, onCommit }: ExchangeFeeInputProps) {
    const [draft, setDraft] = useState<string>()
    const value = draft ?? String(round(fee * 100, 2))
    const defaultFee = defaultExchangeFees[exchange] ?? 0
    const rate = parseFeePercentage(value)

    function commit() {
        if (draft !== undefined && rate !== undefined && rate !== fee) {
            onCommit(rate)
        }
        setDraft(undefined)
    }

    return (
        <label
            className={cn(
                'group relative flex h-10 cursor-text items-center justify-center gap-px rounded-b-[11px] border-t bg-foreground/[0.04] text-[13px] tabular-nums focus-within:ring-2 focus-within:ring-ring focus-within:ring-inset hover:bg-foreground/[0.08] sm:h-9',
                fee !== defaultFee && 'text-ring',
                rate === undefined && 'focus-within:ring-destructive',
            )}
            title={`Default trading fee: ${round(defaultFee * 100, 2)}%`}
        >
            <input
                aria-invalid={rate === undefined}
                aria-label={`${formatExchangeName(exchange)} trading fee percentage`}
                autoComplete="off"
                className="field-sizing-content w-[var(--fee-width)] min-w-[1.2ch] max-w-[75%] bg-transparent text-center text-base outline-none supports-[field-sizing:content]:w-auto sm:text-[13px]"
                data-editing={draft !== undefined}
                inputMode="decimal"
                onBlur={commit}
                onChange={(event) => setDraft(event.target.value)}
                onFocus={(event) => event.currentTarget.select()}
                onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                        setDraft(undefined)
                    } else if (event.key === 'Enter') {
                        event.currentTarget.blur()
                    }
                }}
                style={{ '--fee-width': `${value.length + 0.15}ch` } as CSSProperties}
                type="text"
                value={value}
            />
            <span aria-hidden className={cn('pointer-events-none', fee === defaultFee && 'text-muted-foreground')}>
                %
            </span>
            <Pencil
                aria-hidden
                className="pointer-events-none absolute right-2 hidden size-3 text-muted-foreground group-focus-within:invisible group-hover:block"
            />
        </label>
    )
}
