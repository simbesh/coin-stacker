'use client'

import { useMediaQuery } from '@uidotdev/usehooks'
import { Pause, Play, RotateCcw } from 'lucide-react'
import { useTheme } from 'next-themes'
import { useRef, useState } from 'react'
import { Credenza, CredenzaClose, CredenzaContent, CredenzaDescription, CredenzaTitle } from '@/components/Credenza'
import { Button } from '@/components/ui/button'
import { dismissRefreshAnnouncement, refreshVideoSrc, shouldShowRefreshAnnouncement } from '@/lib/refresh-announcement'
import { cn } from '@/lib/utils'

const playbackActions = {
    paused: { icon: Play, label: 'Play' },
    playing: { icon: Pause, label: 'Pause' },
    ended: { icon: RotateCcw, label: 'Replay' },
}

function RefreshVideo() {
    const { resolvedTheme } = useTheme()
    const portrait = useMediaQuery('(max-width: 768px) and (orientation: portrait)')
    const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
    const video = useRef<HTMLVideoElement>(null)
    const [playback, setPlayback] = useState<keyof typeof playbackActions>('paused')
    const { icon: Icon, label } = playbackActions[playback]

    async function togglePlayback() {
        const player = video.current
        if (!player) {
            return
        }
        if (!player.paused) {
            player.pause()
            return
        }
        try {
            await player.play()
        } catch {
            setPlayback('paused')
        }
    }

    return (
        <>
            <video
                aria-label="Slate is the default theme. Choose Follow trade in the palette menu, then switch from Buy to Sell."
                autoPlay={!reduceMotion}
                className={cn(
                    'mx-auto w-full shrink-0 rounded-xl border bg-background',
                    portrait
                        ? 'aspect-[9/16] max-w-[min(35dvh,calc(54dvh-8rem))]'
                        : 'aspect-[8/5] max-w-[min(96dvh,calc(153.6dvh-13.5rem))]',
                )}
                data-vaul-no-drag=""
                muted
                onEmptied={() => setPlayback('paused')}
                onEnded={() => setPlayback('ended')}
                onPause={() => setPlayback('paused')}
                onPlay={() => setPlayback('playing')}
                playsInline
                ref={video}
                src={refreshVideoSrc(portrait, resolvedTheme)}
            />
            <div className="flex shrink-0 items-center justify-between gap-3">
                <Button className="gap-2 rounded-xl" onClick={togglePlayback} type="button" variant="ghost">
                    <Icon aria-hidden className="size-4" />
                    {label}
                </Button>
                <CredenzaClose asChild>
                    <Button className="rounded-xl px-8" type="button">
                        Got it
                    </Button>
                </CredenzaClose>
            </div>
        </>
    )
}

export function RefreshAnnouncementContent() {
    return (
        <CredenzaContent className="max-h-[96dvh] gap-4 overflow-y-auto bg-card p-4 pb-[max(1rem,env(safe-area-inset-bottom))] after:hidden data-[vaul-drawer-direction=bottom]:mt-0 data-[vaul-drawer-direction=bottom]:max-h-[96dvh] md:max-w-3xl md:p-6 [@media(max-height:600px)]:gap-2 [@media(max-height:600px)]:p-3">
            <div className="space-y-1.5">
                <CredenzaTitle className="text-xl max-sm:text-lg md:pr-6">New look, same best prices</CredenzaTitle>
                <CredenzaDescription className="[@media(max-height:480px)]:sr-only">
                    We’ve refreshed the UI and added colour themes.
                </CredenzaDescription>
            </div>
            <RefreshVideo />
        </CredenzaContent>
    )
}

export default function RefreshAnnouncement() {
    const [open, setOpen] = useState(() => shouldShowRefreshAnnouncement(window))

    function handleOpenChange(nextOpen: boolean) {
        setOpen(nextOpen)
        if (!nextOpen) {
            dismissRefreshAnnouncement(window)
        }
    }

    return (
        <Credenza onOpenChange={handleOpenChange} open={open}>
            <RefreshAnnouncementContent />
        </Credenza>
    )
}
