import '@/styles/globals.css'

import { Analytics } from '@vercel/analytics/react'
import { GeistSans } from 'geist/font/sans'
import Link from 'next/link'
import { NuqsAdapter } from 'nuqs/adapters/next/app'
import { Suspense } from 'react'
import { PHProvider, PostHogPageview } from '@/app/providers'
import NavBar from '@/components/NavBar'
import { ThemeProvider } from '@/components/theme-provider'
import { TouchProvider } from '@/components/ui/hybrid-tooltip'
import { TooltipProvider } from '@/components/ui/tooltip'
import { paletteScript } from '@/lib/palettes'

const titlePrefix = process.env.NODE_ENV !== 'production' ? '[DEV] ' : ''
const title = `${titlePrefix}CoinStacker`

export const metadata = {
    title,
    description: 'Australian Crypto Price Aggregator',
    openGraph: {
        url: 'https://coinstacker.com.au',
        type: 'website',
        title,
        description: 'Australian Crypto Price Aggregator',
        images: [
            {
                url: 'https://opengraph.b-cdn.net/production/images/178c6278-ea1b-44d7-8fa7-e249c959486c.png?token=Auv-p_COy0vtMIaoFA74gBohN7st9GRM5jl0tJzaktY&height=630&width=1200&expires=33291583602',
                width: 1200,
                height: 630,
                alt: 'CoinStacker',
            },
        ],
    },
    twitter: {
        card: 'summary_large_image',
        domain: 'coinstacker.com.au',
        url: 'https://coinstacker.com.au',
        title,
        description: 'Australian Crypto Price Aggregator',
        images: [
            'https://opengraph.b-cdn.net/production/images/178c6278-ea1b-44d7-8fa7-e249c959486c.png?token=Auv-p_COy0vtMIaoFA74gBohN7st9GRM5jl0tJzaktY&height=630&width=1200&expires=33291583602',
        ],
    },
    icons: { icon: '/stack.svg' },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="en" suppressHydrationWarning>
            <body className={GeistSans.className}>
                <script>{paletteScript}</script>
                <ThemeProvider attribute="class" defaultTheme="dark" disableTransitionOnChange enableSystem>
                    <TooltipProvider>
                        <TouchProvider>
                            <NavBar />
                            <Suspense>
                                <PostHogPageview />
                            </Suspense>
                            <PHProvider>
                                <NuqsAdapter>
                                    <main className="flex flex-1 flex-col" id="main">
                                        {children}
                                    </main>
                                    <footer className="site-width flex items-center justify-between py-6 text-muted-foreground text-xs">
                                        <span>© {new Date().getFullYear()} CoinStacker</span>
                                        <div className="flex items-center gap-5">
                                            <a className="hover:text-foreground" href="https://ko-fi.com/simonbechard">
                                                Support us
                                            </a>
                                            <Link className="hover:text-foreground" href="/privacy">
                                                Privacy
                                            </Link>
                                        </div>
                                    </footer>
                                </NuqsAdapter>
                            </PHProvider>
                        </TouchProvider>
                    </TooltipProvider>
                </ThemeProvider>
                <Analytics />
            </body>
        </html>
    )
}
