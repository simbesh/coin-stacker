'use client'

import { CircleHelp, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { Credenza, CredenzaContent, CredenzaDescription, CredenzaTitle, CredenzaTrigger } from '@/components/Credenza'
import { RefreshAnnouncementContent } from './RefreshAnnouncement'
import { Button } from './ui/button'

export default function HowDialog() {
    const [showAnnouncement, setShowAnnouncement] = useState(false)

    return (
        <Credenza
            onOpenChange={(open) => {
                if (open) {
                    setShowAnnouncement(false)
                }
            }}
        >
            <CredenzaTrigger asChild>
                <Button aria-label="How it works" className="gap-2 px-3" variant="ghost">
                    <CircleHelp className="size-5 sm:size-4" />
                    <span className="hidden sm:inline">How it works</span>
                </Button>
            </CredenzaTrigger>
            {showAnnouncement ? (
                <RefreshAnnouncementContent />
            ) : (
                <HowContent onShowAnnouncement={() => setShowAnnouncement(true)} />
            )}
        </Credenza>
    )
}

function HowContent({ onShowAnnouncement }: { onShowAnnouncement: () => void }) {
    return (
        <CredenzaContent className="max-h-[96dvh] gap-5 overflow-y-auto bg-card p-6 pb-10 after:hidden sm:pb-6">
            <div className="flex items-center justify-between gap-2 min-[769px]:pr-7">
                <CredenzaTitle>How it works</CredenzaTitle>
                <Button
                    className="shrink-0 gap-1.5 rounded-full border-ring/30 px-3 text-[var(--highlight)] text-xs"
                    onClick={onShowAnnouncement}
                    size="sm"
                    type="button"
                    variant="outline"
                >
                    <Sparkles aria-hidden className="size-3.5" />
                    What’s new
                </Button>
            </div>
            <CredenzaDescription>
                Choose how much crypto to buy or sell. CoinStacker simulates a market order on each enabled exchange. No
                trades are placed.
            </CredenzaDescription>
            <div className="space-y-2 text-sm">
                <h3 className="font-semibold">Why the amount matters</h3>
                <p className="text-muted-foreground">
                    Your order may fill at several prices. For example, buying 1.5 BTC might take two orders.
                </p>
                <dl className="space-y-2 rounded-xl bg-muted p-4 tabular-nums">
                    <div className="flex justify-between">
                        <dt>1 BTC at $105,000</dt>
                        <dd>$105,000</dd>
                    </div>
                    <div className="flex justify-between">
                        <dt>0.5 BTC at $110,000</dt>
                        <dd>$55,000</dd>
                    </div>
                    <div className="flex justify-between border-t pt-2 font-medium">
                        <dt>Before fees</dt>
                        <dd>$160,000</dd>
                    </div>
                    <div className="flex justify-between">
                        <dt>Average per BTC</dt>
                        <dd>$106,667</dd>
                    </div>
                </dl>
            </div>
            <div className="space-y-2 text-sm">
                <h3 className="font-semibold">How we rank exchanges</h3>
                <p className="text-muted-foreground">
                    We include trading fees and rank by the lowest cost to buy or highest proceeds from selling. You can
                    set custom trading fees before comparing and include withdrawal fees in the results.
                </p>
            </div>
        </CredenzaContent>
    )
}
