'use client'

import { useLocalStorage } from '@uidotdev/usehooks'
import { round } from 'lodash'
import { useEffect } from 'react'
import { LocalStorageKeys } from '@/lib/constants'
import { defaultExchangeFees, OLD_KRAKEN_TAKER_FEE, overrideDefaultExchangeFees } from '@/lib/utils'

const percentagePattern = /^(?:\d+(?:[.,]\d*)?|[.,]\d+)$/

export function parseFeePercentage(input: string) {
    const text = input.trim()
    if (!percentagePattern.test(text)) {
        return
    }
    const percentage = Number(text.replace(',', '.'))
    if (percentage <= 100) {
        return round(percentage / 100, 4)
    }
}

export function resolveExchangeFees(stored: Record<string, number>, reset: readonly string[] = []) {
    const fees: Record<string, number> = {}
    for (const [exchange, defaultFee] of Object.entries(defaultExchangeFees)) {
        fees[exchange] = reset.includes(exchange) ? defaultFee : (stored[exchange] ?? defaultFee)
    }
    return fees
}

export function migrateLegacyFees(stored: Record<string, number>) {
    const fees = resolveExchangeFees(stored)
    for (const [exchange, { old, new: newFee }] of Object.entries(overrideDefaultExchangeFees)) {
        if (fees[exchange] === old) {
            fees[exchange] = newFee
        }
    }
    if (fees.kraken === OLD_KRAKEN_TAKER_FEE) {
        fees.kraken = defaultExchangeFees.kraken ?? 0
    }
    return fees
}

export function useExchangeFees() {
    const [stored, setFees] = useLocalStorage<Record<string, number>>(
        LocalStorageKeys.ExchangeFees,
        defaultExchangeFees,
    )
    const [migrated, setMigrated] = useLocalStorage(LocalStorageKeys.ExchangeFeeDefaultsMigrated, false)

    const fees = migrated ? resolveExchangeFees(stored) : migrateLegacyFees(stored)

    // A user can deliberately enter a rate that used to be the default.
    useEffect(() => {
        if (!migrated) {
            setFees(fees)
            setMigrated(true)
        }
    }, [fees, migrated, setFees, setMigrated])

    return { fees, setFees }
}
