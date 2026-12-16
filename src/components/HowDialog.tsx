'use client'

import { CircleHelp } from 'lucide-react'
import { Credenza, CredenzaContent, CredenzaDescription, CredenzaTitle, CredenzaTrigger } from '@/components/Credenza'
import { Button } from './ui/button'

export default function HowDialog() {
    return (
        <Credenza>
            <CredenzaTrigger asChild>
                <Button aria-label="How it works" className="gap-2 px-3" variant="ghost">
                    <CircleHelp className="size-5 sm:size-4" />
                    <span className="hidden sm:inline">How it works</span>
                </Button>
            </CredenzaTrigger>
            <CredenzaContent className="gap-5 overflow-y-auto bg-card p-6 pb-10 sm:pb-6">
                <CredenzaTitle>How it works</CredenzaTitle>
                <CredenzaDescription>
                    Choose how much crypto to buy or sell. CoinStacker simulates a market order on each enabled
                    exchange. No trades are placed.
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
                        We include trading fees and rank by the lowest cost to buy or highest proceeds from selling. You
                        can set custom trading fees before comparing and include withdrawal fees in the results.
                    </p>
                </div>
            </CredenzaContent>
        </Credenza>
    )
}
