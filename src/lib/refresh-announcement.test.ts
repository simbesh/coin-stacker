// @ts-expect-error -- Bun provides bun:test at runtime without installed type definitions.
import { expect, test } from 'bun:test'
import { LocalStorageKeys } from './constants'
import { dismissRefreshAnnouncement, refreshVideoSrc, shouldShowRefreshAnnouncement } from './refresh-announcement'

test('the walkthrough matches the screen layout and resolved appearance', () => {
    expect(refreshVideoSrc(true, 'light')).toBe('/updates/refresh-mobile-light.mp4')
    expect(refreshVideoSrc(false, 'light')).toBe('/updates/refresh-desktop-light.mp4')
    expect(refreshVideoSrc(true, 'dark')).toBe('/updates/refresh-mobile.mp4')
    expect(refreshVideoSrc(false, 'dark')).toBe('/updates/refresh-desktop.mp4')
    expect(refreshVideoSrc(true, undefined)).toBe('/updates/refresh-mobile.mp4')
})

test('the refresh announcement stays available until dismissed, independently of previous announcements', () => {
    const values = new Map<string, string>([[LocalStorageKeys.BinanceAnnouncementDismissed, 'true']])
    const browser = {
        localStorage: {
            getItem: (key: string) => values.get(key) ?? null,
            setItem: (key: string, value: string) => values.set(key, value),
        },
    }

    expect(shouldShowRefreshAnnouncement(browser)).toBe(true)
    expect(values.has(LocalStorageKeys.RefreshAnnouncementDismissed)).toBe(false)
    dismissRefreshAnnouncement(browser)
    expect(shouldShowRefreshAnnouncement(browser)).toBe(false)
    expect(values.get(LocalStorageKeys.BinanceAnnouncementDismissed)).toBe('true')
})

test('blocked storage cannot trap the user in the announcement', () => {
    const browser = {
        get localStorage(): never {
            throw new Error('Storage blocked')
        },
    }
    expect(shouldShowRefreshAnnouncement(browser)).toBe(false)
    expect(() => dismissRefreshAnnouncement(browser)).not.toThrow()
})
