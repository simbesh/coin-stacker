import ClientOnly from '@/components/ClientOnly'
import PriceLookup from '@/components/PriceLookup'
import PriceWaves from '@/components/PriceWaves'
import RefreshAnnouncement from '@/components/RefreshAnnouncement'

export default function HomePage() {
    return (
        <div className="comparison relative isolate flex flex-1 flex-col items-center">
            <PriceWaves />
            <header className="intro">
                <h1>
                    Compare crypto <span>prices</span>
                </h1>
                <p>
                    See prices and{' '}
                    <span aria-hidden="true" className="fee-flip">
                        <span>trading</span>
                        <span>withdrawal</span>
                    </span>
                    <span className="fee-static">trading and withdrawal</span> fees across Australian exchanges.
                </p>
            </header>
            <ClientOnly>
                <PriceLookup />
                <RefreshAnnouncement />
            </ClientOnly>
        </div>
    )
}
