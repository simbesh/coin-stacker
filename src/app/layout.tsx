import '@/styles/globals.css'

import { Analytics } from '@vercel/analytics/react'
import { GeistSans } from 'geist/font/sans'
import type { Metadata } from 'next'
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

const siteUrl = 'https://coinstacker.com.au'
const socialPreview = {
    title: `${title} – Compare crypto prices in Australia`,
    description:
        'Compare buy and sell prices across Australian exchanges, including trading fees and optional withdrawal fees.',
    images: [
        {
            url: `${siteUrl}/og.png`,
            width: 1200,
            height: 630,
            alt: 'CoinStacker set to compare the cost of buying 0.1 BTC in Australian dollars.',
        },
    ],
}

export const metadata: Metadata = {
    title,
    description: 'Australian Crypto Price Aggregator',
    openGraph: {
        ...socialPreview,
        url: siteUrl,
        type: 'website',
        siteName: 'CoinStacker',
        locale: 'en_AU',
    },
    twitter: {
        ...socialPreview,
        card: 'summary_large_image',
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
