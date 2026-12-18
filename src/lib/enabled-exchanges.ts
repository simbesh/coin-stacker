'use client'

import { useLocalStorage } from '@uidotdev/usehooks'
import { useCallback, useEffect, useMemo } from 'react'
import { LocalStorageKeys } from '@/lib/constants'
import { defaultEnabledExchanges, formatExchangeName } from '@/lib/utils'

type EnabledExchangesMap = Record<string, boolean>

export interface EnabledExchangesPreferences {
    touched: EnabledExchangesMap
    values: EnabledExchangesMap
}

const legacyDefaultEnabledExchanges: EnabledExchangesMap = {
    ...defaultEnabledExchanges,
    pepperstonecrypto: false,
}

const createEmptyEnabledExchangesPreferences = (): EnabledExchangesPreferences => ({
    touched: {},
    values: {},
})

const isRecordOfBooleans = (value: unknown): value is EnabledExchangesMap => {
    if (!value || typeof value !== 'object') {
        return false
    }

    return Object.values(value).every((entry) => typeof entry === 'boolean')
}

const parseEnabledExchangesMap = (value: string | null): EnabledExchangesMap | undefined => {
    if (!value) {
        return undefined
    }

    try {
        const parsedValue = JSON.parse(value) as unknown
        return isRecordOfBooleans(parsedValue) ? parsedValue : undefined
    } catch {
        return undefined
    }
}

const normalizeEnabledExchangesPreferences = (
    preferences: EnabledExchangesPreferences | undefined,
): EnabledExchangesPreferences => {
    if (!preferences) {
        return createEmptyEnabledExchangesPreferences()
    }

    const values = isRecordOfBooleans(preferences.values) ? preferences.values : {}
    const touched = isRecordOfBooleans(preferences.touched) ? preferences.touched : {}

    const normalizedValues: EnabledExchangesMap = {}
    const normalizedTouched: EnabledExchangesMap = {}

    for (const exchange of Object.keys(defaultEnabledExchanges)) {
        if (touched[exchange] === true) {
            normalizedTouched[exchange] = true
            normalizedValues[exchange] = values[exchange] ?? defaultEnabledExchanges[exchange] ?? false
        }
    }

    return {
        touched: normalizedTouched,
        values: normalizedValues,
    }
}

const arePreferencesEqual = (left: EnabledExchangesPreferences, right: EnabledExchangesPreferences): boolean => {
    return JSON.stringify(left) === JSON.stringify(right)
}

const migrateLegacyEnabledExchanges = (
    legacyEnabledExchanges: EnabledExchangesMap | undefined,
): EnabledExchangesPreferences => {
    if (!legacyEnabledExchanges) {
        return createEmptyEnabledExchangesPreferences()
    }

    const migratedPreferences = createEmptyEnabledExchangesPreferences()

    for (const [exchange, enabled] of Object.entries(legacyEnabledExchanges)) {
        const legacyDefault = legacyDefaultEnabledExchanges[exchange] ?? defaultEnabledExchanges[exchange] ?? enabled

        if (enabled !== legacyDefault) {
            migratedPreferences.touched[exchange] = true
            migratedPreferences.values[exchange] = enabled
        }
    }

    return migratedPreferences
}

export const resolveEnabledExchanges = (preferences: EnabledExchangesPreferences | undefined): EnabledExchangesMap => {
    const normalizedPreferences = normalizeEnabledExchangesPreferences(preferences)
    const resolvedExchanges: EnabledExchangesMap = {}

    for (const [exchange, defaultEnabled] of Object.entries(defaultEnabledExchanges)) {
        resolvedExchanges[exchange] =
            normalizedPreferences.touched[exchange] === true
                ? (normalizedPreferences.values[exchange] ?? defaultEnabled)
                : defaultEnabled
    }

    return resolvedExchanges
}

const exchangeIds = Object.keys(defaultEnabledExchanges).sort((a, b) =>
    formatExchangeName(a).localeCompare(formatExchangeName(b), 'en-AU'),
)

export function getDisabledExchanges(
    enabled: EnabledExchangesMap,
    results?: {
        best: { exchange: string }[]
        errors: { name: string }[]
    },
) {
    // Changing settings after a comparison must not duplicate an existing quote or error.
    const reported = new Set([
        ...(results?.best.map((row) => row.exchange) ?? []),
        ...(results?.errors.map((error) => error.name) ?? []),
    ])
    return exchangeIds.filter((id) => !((enabled[id] ?? defaultEnabledExchanges[id]) || reported.has(id)))
}

const whitespace = /\s+/g
const searchKey = (name: string) => name.toLowerCase().replace(whitespace, '')

export const filterExchanges = (query: string) => {
    const key = searchKey(query)
    return exchangeIds.filter((id) => searchKey(formatExchangeName(id)).includes(key))
}

interface ExchangeSelection {
    enabled: boolean
    exchanges: string[]
}

export const updateExchangePreferences = (
    previousPreferences: EnabledExchangesPreferences | undefined,
    selection: ExchangeSelection,
): EnabledExchangesPreferences => {
    const preferences = normalizeEnabledExchangesPreferences(previousPreferences)

    for (const exchange of Object.keys(defaultEnabledExchanges)) {
        if (!selection.exchanges.includes(exchange)) {
            continue
        }
        preferences.values[exchange] = selection.enabled
        preferences.touched[exchange] = true
    }

    return preferences
}

export const useEnabledExchanges = () => {
    const [storedPreferences, setStoredPreferences] = useLocalStorage<EnabledExchangesPreferences | undefined>(
        LocalStorageKeys.EnabledExchanges,
        undefined,
    )

    useEffect(() => {
        if (typeof window === 'undefined') {
            return
        }

        if (storedPreferences === undefined) {
            const legacyStorageValue = window.localStorage.getItem(LocalStorageKeys.EnabledExchangesLegacy)
            const migratedPreferences = migrateLegacyEnabledExchanges(parseEnabledExchangesMap(legacyStorageValue))

            setStoredPreferences(migratedPreferences)
            return
        }

        const normalizedPreferences = normalizeEnabledExchangesPreferences(storedPreferences)

        if (!arePreferencesEqual(storedPreferences, normalizedPreferences)) {
            setStoredPreferences(normalizedPreferences)
        }
    }, [setStoredPreferences, storedPreferences])

    const enabledExchanges = useMemo(() => resolveEnabledExchanges(storedPreferences), [storedPreferences])

    const updateSelection = useCallback(
        (selection: ExchangeSelection) => {
            setStoredPreferences((previousPreferences) => updateExchangePreferences(previousPreferences, selection))
        },
        [setStoredPreferences],
    )

    const setExchangeEnabled = useCallback(
        (exchange: string, enabled: boolean) => updateSelection({ exchanges: [exchange], enabled }),
        [updateSelection],
    )

    return { enabledExchanges, setExchangeEnabled, updateSelection }
}
