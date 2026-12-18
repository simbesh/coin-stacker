import { LocalStorageKeys } from './constants'

export function refreshVideoSrc(portrait: boolean, resolvedTheme: string | undefined) {
    const layout = portrait ? 'mobile' : 'desktop'
    const variant = resolvedTheme === 'light' ? '-light' : ''
    return `/updates/refresh-${layout}${variant}.mp4`
}

interface Browser {
    localStorage: Pick<Storage, 'getItem' | 'setItem'>
}

export function shouldShowRefreshAnnouncement(browser: Browser) {
    try {
        return browser.localStorage.getItem(LocalStorageKeys.RefreshAnnouncementDismissed) !== 'true'
    } catch {
        // Skip the announcement if the browser can't remember a dismissal.
        return false
    }
}

export function dismissRefreshAnnouncement(browser: Browser) {
    try {
        browser.localStorage.setItem(LocalStorageKeys.RefreshAnnouncementDismissed, 'true')
    } catch {
        // The dialog still closes when storage is full or blocked.
    }
}
