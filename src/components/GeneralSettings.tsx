'use client'

import { Settings } from 'lucide-react'
import type { ReactNode } from 'react'
import ExchangeIcon from '@/components/ExchangeIcon'
import Feedback from '@/components/Feedback'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { Switch } from '@/components/ui/switch'
import { useEnabledExchanges } from '@/lib/enabled-exchanges'
import { cn, formatExchangeName } from '@/lib/utils'

export default function GeneralSettings({ children }: { children?: ReactNode }) {
    const { enabledExchanges, setAllExchangesEnabled, setExchangeEnabled } = useEnabledExchanges()

    return (
        <Sheet>
            <SheetTrigger asChild>
                {children ?? (
                    <Button aria-label="Exchange settings" size="icon" title="Exchange settings" variant="ghost">
                        <Settings className="size-5" />
                    </Button>
                )}
            </SheetTrigger>
            <SheetContent className="w-full overflow-y-auto bg-card">
                <SheetHeader>
                    <SheetTitle>Exchange settings</SheetTitle>
                    <SheetDescription>Choose which exchanges to compare.</SheetDescription>
                </SheetHeader>
                <div className="my-4 flex gap-2">
                    <Button onClick={() => setAllExchangesEnabled(true)} size="sm" variant="secondary">
                        Enable all
                    </Button>
                    <Button onClick={() => setAllExchangesEnabled(false)} size="sm" variant="secondary">
                        Disable all
                    </Button>
                </div>
                {Object.entries(enabledExchanges).map(([exchange, enabled]) => (
                    <label
                        className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-2.5 text-sm hover:bg-accent"
                        htmlFor={`setting-${exchange}`}
                        key={exchange}
                    >
                        <ExchangeIcon
                            className={cn(!enabled && 'opacity-50 grayscale')}
                            exchange={exchange}
                            withLabel
                        />
                        <Switch
                            aria-label={formatExchangeName(exchange)}
                            checked={enabled}
                            id={`setting-${exchange}`}
                            onCheckedChange={(checked) => setExchangeEnabled(exchange, checked)}
                            size="sm"
                        />
                    </label>
                ))}
                <div className="mt-4 flex items-center justify-between border-t pt-4 text-muted-foreground text-xs">
                    <Feedback />
                    <span>
                        v{process.env.APP_VERSION} · {process.env.COMMIT_HASH}
                    </span>
                </div>
            </SheetContent>
        </Sheet>
    )
}
