'use client'

import { Moon, Sun } from 'lucide-react'
import { useTheme } from 'next-themes'
import type { MouseEvent } from 'react'
import { flushSync } from 'react-dom'
import { Button } from '../ui/button'

export const AnimatedThemeToggler = () => {
    const { setTheme, resolvedTheme } = useTheme()
    const isDark = resolvedTheme === 'dark'
    const label = isDark ? 'Switch to light mode' : 'Switch to dark mode'

    function changeTheme(event: MouseEvent<HTMLButtonElement>) {
        const update = () => setTheme(isDark ? 'light' : 'dark')
        if (
            !(typeof document.startViewTransition === 'function' && event.detail) ||
            matchMedia('(prefers-reduced-motion: reduce)').matches
        ) {
            update()
            return
        }
        const { top, left, width, height } = event.currentTarget.getBoundingClientRect()
        const origin = `${left + width / 2}px ${top + height / 2}px`
        const transition = document.startViewTransition(() => flushSync(update))
        transition.ready.then(
            () => {
                document.documentElement.animate(
                    { clipPath: [`circle(0% at ${origin})`, `circle(150% at ${origin})`] },
                    {
                        duration: 280,
                        easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
                        pseudoElement: '::view-transition-new(root)',
                    },
                )
            },
            () => {
                // The browser can skip a transition when another toggle interrupts it.
            },
        )
    }

    return (
        <Button aria-label={label} onClick={changeTheme} size="icon" title={label} variant="ghost">
            {isDark ? <Sun className="size-5" /> : <Moon className="size-5" />}
        </Button>
    )
}
