'use client'

import { useLocalStorage } from '@uidotdev/usehooks'
import { round } from 'lodash'
import { RotateCcw, SlidersHorizontal } from 'lucide-react'
import posthog from 'posthog-js'
import { useEffect, useState } from 'react'
import {
    Credenza,
    CredenzaBody,
    CredenzaContent,
    CredenzaDescription,
    CredenzaTitle,
    CredenzaTrigger,
} from '@/components/Credenza'
import ExchangeIcon from '@/components/ExchangeIcon'
import ExchangeType from '@/components/ExchangeType'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { LocalStorageKeys } from '@/lib/constants'
import { useEnabledExchanges } from '@/lib/enabled-exchanges'
import { cn, defaultExchangeFees, exchangeTypes, formatExchangeName } from '@/lib/utils'

export function FeeParams() {
    const [open, setOpen] = useState(false)
    const [fees, setFees] = useLocalStorage<Record<string, number>>(LocalStorageKeys.ExchangeFees, defaultExchangeFees)
    const { enabledExchanges, setExchangeEnabled } = useEnabledExchanges()
    const exchangeFeeEntries: [string, number][] = Object.entries(defaultExchangeFees).map(([exchange, defaultFee]) => [
        exchange,
        fees[exchange] ?? defaultFee,
    ])

    useEffect(() => {
        const defaultExchangeKeys = Object.keys(defaultExchangeFees)
        const currentExchangeKeys = Object.keys(fees)
        const missingKeys = defaultExchangeKeys.filter((x) => !currentExchangeKeys.includes(x))
        const removedKeys = currentExchangeKeys.filter((x) => !defaultExchangeKeys.includes(x))

        if (missingKeys.length > 0 || removedKeys.length > 0) {
            const normalizedFees: Record<string, number> = {}

            for (const key of defaultExchangeKeys) {
                normalizedFees[key] = fees[key] ?? defaultExchangeFees[key] ?? 0
            }

            setFees(normalizedFees)
        }
    }, [fees, setFees])

    useEffect(() => {
        if (open) {
            posthog.capture('open-config-fees')
        }
    }, [open])

    return (
        <Credenza onOpenChange={setOpen} open={open}>
            <CredenzaTrigger asChild>
                <Button aria-label="Trading fees" size="icon" title="Trading fees" type="button" variant="ghost">
                    <SlidersHorizontal className="size-[1.2rem]" />
                </Button>
            </CredenzaTrigger>
            <CredenzaContent
                className="max-h-[90dvh] overflow-auto bg-card pb-8 md:max-w-lg"
                onOpenAutoFocus={(e) => e.preventDefault()}
            >
                <CredenzaBody>
                    <div className="grid gap-4">
                        <div className="space-y-2">
                            <CredenzaTitle>Trading fees</CredenzaTitle>
                            <CredenzaDescription>Set your trading fee for each exchange.</CredenzaDescription>
                        </div>
                        <div className="grid gap-1">
                            {exchangeFeeEntries.map(([exchange, fee]) => {
                                const isEnabled = enabledExchanges[exchange] ?? true
                                const defaultFee = defaultExchangeFees[exchange] ?? 0
                                const isCustomFee = fee !== defaultFee

                                return (
                                    <div
                                        className="grid grid-cols-[auto_minmax(0,1fr)_auto_5rem] items-center gap-2 sm:grid-cols-[auto_minmax(0,1fr)_auto_7rem]"
                                        key={`${exchange}-fee-input-key`}
                                    >
                                        <Switch
                                            aria-label={`Toggle ${formatExchangeName(exchange)} exchange`}
                                            checked={isEnabled}
                                            onCheckedChange={(checked) => setExchangeEnabled(exchange, checked)}
                                            size="sm"
                                        />

                                        <button
                                            className={cn(
                                                'flex min-w-0 items-center gap-2 py-2 text-left text-sm',
                                                !isEnabled && 'opacity-50 grayscale',
                                            )}
                                            onClick={() => setExchangeEnabled(exchange, !isEnabled)}
                                            type="button"
                                        >
                                            <ExchangeIcon className="hidden min-[370px]:flex" exchange={exchange} />
                                            {formatExchangeName(exchange)}
                                        </button>
                                        <ExchangeType type={exchangeTypes[exchange]} />
                                        <div>
                                            <div className="relative">
                                                <Input
                                                    aria-label={`${formatExchangeName(exchange)} fee percentage`}
                                                    className={cn(
                                                        'h-9 pr-6 pl-2',
                                                        isCustomFee && 'border-ring text-[var(--highlight)]',
                                                    )}
                                                    disabled={!isEnabled}
                                                    id={`${exchange}-fee-input`}
                                                    inputMode="decimal"
                                                    onChange={(event) => {
                                                        const rate = round(Number(event.target.value) / 100, 4)
                                                        setFees((prev) => ({ ...prev, [exchange]: rate }))
                                                    }}
                                                    step="any"
                                                    type="number"
                                                    value={round(fee * 100, 2)}
                                                />
                                                <span className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground text-sm">
                                                    %
                                                </span>
                                            </div>
                                            {isCustomFee && (
                                                <span className="block text-muted-foreground text-xs">
                                                    Default {round(defaultFee * 100, 2)}%
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    </div>

                    <Button
                        aria-label="Reset fees to default"
                        className={'mt-4 w-full gap-2 bg-transparent'}
                        onClick={() => setFees(defaultExchangeFees)}
                        variant="outline"
                    >
                        <RotateCcw className="size-4" />
                        Reset to default
                    </Button>
                </CredenzaBody>
            </CredenzaContent>
        </Credenza>
    )
}
