import ClientOnly from '@/components/ClientOnly'
import PriceLookup from '@/components/PriceLookup'
import PriceWaves from '@/components/PriceWaves'

export default function HomePage() {
    return (
        <div className="comparison relative isolate flex flex-1 flex-col items-center">
            <PriceWaves />
            <header className="intro">
                <h1>
                    Compare crypto <span>prices</span>
                </h1>
                <p>Find the best deal across Australian exchanges, trading fees included.</p>
            </header>
            <ClientOnly>
                <PriceLookup />
            </ClientOnly>
        </div>
    )
}
