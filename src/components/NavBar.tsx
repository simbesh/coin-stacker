import Link from 'next/link'
import ClientOnly from '@/components/ClientOnly'
import Feedback from '@/components/Feedback'
import GeneralSettings from '@/components/GeneralSettings'
import HowDialog from '@/components/HowDialog'
import PalettePicker from '@/components/PalettePicker'
import { AnimatedThemeToggler } from './magicui/animated-theme-toggler'

export default function NavBar() {
    return (
        <nav className="site-nav">
            <div className="site-width flex items-center justify-between">
                <Link className="brand flex items-center gap-2" href="/">
                    <svg aria-hidden="true" fill="none" height="36" viewBox="0 0 40 40" width="36">
                        <title>CoinStacker</title>
                        <defs>
                            <linearGradient id="edge">
                                <stop stopColor="var(--wave)" />
                                <stop offset=".32" stopColor="var(--shine)" />
                                <stop offset=".68" stopColor="var(--brand)" />
                                <stop offset="1" stopColor="var(--tone)" />
                            </linearGradient>
                            <linearGradient id="face" x2=".3" y2="1">
                                <stop stopColor="var(--shine)" />
                                <stop offset="1" stopColor="var(--tone)" />
                            </linearGradient>
                            <path d="M4 10q16 11 32 0v5c0 9-32 9-32 0z" fill="url(#edge)" id="coin" />
                        </defs>
                        <g transform="rotate(-12 20 20)">
                            <use href="#coin" y="14" />
                            <use href="#coin" y="5" />
                            <ellipse cx="20" cy="9" fill="url(#face)" rx="16" ry="6" />
                        </g>
                    </svg>
                    CoinStacker
                </Link>
                <div className="flex items-center text-muted-foreground">
                    <ClientOnly>
                        <HowDialog />
                        <div className="hidden sm:block">
                            <Feedback />
                        </div>
                        <span className="mx-3 hidden h-5 w-px bg-border sm:block" />
                        <GeneralSettings />
                        <PalettePicker />
                        <AnimatedThemeToggler />
                    </ClientOnly>
                </div>
            </div>
        </nav>
    )
}
