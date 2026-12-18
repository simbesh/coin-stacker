// @ts-expect-error -- Bun provides bun:test at runtime without installed type definitions.
import { expect, test } from 'bun:test'
import { LocalStorageKeys } from './constants'
import { dismissRefreshAnnouncement, shouldShowRefreshAnnouncement } from './refresh-announcement'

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
