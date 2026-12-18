'use client'

import { useLocalStorage } from '@uidotdev/usehooks'
import { History } from 'lucide-react'
import posthog from 'posthog-js'
import { useState } from 'react'
import Coin from '@/components/CoinIcon'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { coinAmountColour } from '@/lib/coin-amount-colour'
import { LocalStorageKeys } from '@/lib/constants'
import type { PriceQueryParams } from '@/types/types'

export function PriceHistoryDropdown({
    raiseHistory,
    disabled,
}: {
    raiseHistory: (data: PriceQueryParams) => void
    disabled: boolean
}) {
    const [open, setOpen] = useState(false)
    const [history] = useLocalStorage<PriceQueryParams[]>(LocalStorageKeys.PriceQueryHistory, [])

    return (
        <Popover
            onOpenChange={(next) => {
                setOpen(next)
                if (next) {
                    posthog.capture('open-price-history', { 'history-count': history.length })
                }
            }}
            open={open}
        >
            <PopoverTrigger asChild>
                <Button
                    aria-label="Recent comparisons"
                    disabled={disabled}
                    size="icon"
                    title="Recent comparisons"
                    type="button"
                    variant="ghost"
                >
                    <History className="size-5" />
                </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="p-2" collisionPadding={12}>
                <h3 className="p-2 font-semibold text-sm">Recent comparisons</h3>
                {history.length === 0 && (
                    <p className="p-2 text-muted-foreground text-sm">Your last six comparisons will appear here.</p>
                )}
                {history.map((item) => (
                    <button
                        className="flex w-full items-center gap-2 rounded-lg p-2 text-sm hover:bg-accent"
                        key={`${item.side}-${item.amount}-${item.coin}-${item.quote}`}
                        onClick={() => {
                            raiseHistory(item)
                            setOpen(false)
                        }}
                        type="button"
                    >
                        <Coin symbol={item.coin} />
                        <span className="truncate">
                            <span className="capitalize">{item.side}</span>{' '}
                            <span className={`font-semibold ${coinAmountColour(item.coin)}`}>{item.amount}</span>{' '}
                            {item.coin}
                        </span>
                        <span className="ml-auto text-muted-foreground">{item.quote ?? 'AUD'}</span>
                    </button>
                ))}
            </PopoverContent>
        </Popover>
    )
}
