import { ArrowDownLeft, ArrowUpRight } from 'lucide-react'
import { useLayoutEffect } from 'react'

type Side = 'buy' | 'sell'

export default function TextSwitch({ side, setSide }: { side: Side; setSide: (side: Side) => void }) {
    useLayoutEffect(() => {
        document.documentElement.dataset.side = side
        return () => {
            delete document.documentElement.dataset.side
        }
    }, [side])

    return (
        <div className="trade-side" data-side={side}>
            <button aria-pressed={side === 'buy'} onClick={() => setSide('buy')} type="button">
                <ArrowDownLeft /> Buy
            </button>
            <button aria-pressed={side === 'sell'} onClick={() => setSide('sell')} type="button">
                <ArrowUpRight /> Sell
            </button>
        </div>
    )
}
