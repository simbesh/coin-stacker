import { median } from '@/lib/utils'
import type { PriceQueryBest } from '@/types/price-query'

export interface WithdrawalFees {
    estimate?: {
        network: string
        included: boolean
        minimum?: number
        maximum?: number
        stale: boolean
    }
    fees: Record<string, number>
    feeType?: 'dynamic' | 'static' | 'unavailable'
    limitReason?: string
}

export const isWithdrawalFees = (value: unknown): value is WithdrawalFees => {
    if (!(value && typeof value === 'object' && 'fees' in value && value.fees && typeof value.fees === 'object')) {
        return false
    }

    if (Array.isArray(value.fees) || 'limitReason' in value) {
        return false
    }
    if ('estimate' in value) {
        const estimate = value.estimate
        if (
            !(
                estimate &&
                typeof estimate === 'object' &&
                'network' in estimate &&
                typeof estimate.network === 'string' &&
                'included' in estimate &&
                typeof estimate.included === 'boolean' &&
                'stale' in estimate &&
                typeof estimate.stale === 'boolean' &&
                (!('minimum' in estimate) || Number.isFinite(estimate.minimum)) &&
                (!('maximum' in estimate) || Number.isFinite(estimate.maximum))
            )
        ) {
            return false
        }
    }
    const hasValidFees = Object.values(value.fees).every((fee) => typeof fee === 'number' && Number.isFinite(fee))
    const hasValidFeeType =
        !('feeType' in value) ||
        value.feeType === undefined ||
        value.feeType === 'dynamic' ||
        value.feeType === 'static' ||
        value.feeType === 'unavailable'
    return hasValidFees && hasValidFeeType
}

export function calculateTotalWithWithdrawalFees(
    best: PriceQueryBest,
    options: {
        coin: string
        finalWithdrawalFees: Record<string, WithdrawalFees>
        includeWithdrawalFees: boolean
        side: 'buy' | 'sell'
    },
): number {
    const { includeWithdrawalFees, coin, finalWithdrawalFees, side } = options
    let totalIncFees = best.netCost
    if (!(includeWithdrawalFees && coin)) {
        return totalIncFees
    }

    const exchangeFees = finalWithdrawalFees[best.exchange]
    if (!exchangeFees) {
        return totalIncFees
    }

    const withdrawalFee = exchangeFees.fees[coin] ?? exchangeFees.fees.override
    if (withdrawalFee === undefined) {
        return totalIncFees
    }

    const withdrawalFeeAUD = withdrawalFee * best.netPrice
    if (side === 'buy') {
        totalIncFees += withdrawalFeeAUD
    } else {
        totalIncFees -= withdrawalFeeAUD
    }

    return totalIncFees
}

function withdrawalLimit(data: WithdrawalFees, coin: string, amount: number) {
    const { estimate } = data
    const fee = data.fees[coin]
    if (!estimate || fee === undefined) {
        return
    }
    // The comparison amount is the available balance. Some methods quote limits before adding the fee.
    const extra = estimate.included ? 0 : fee
    // Avoid rejecting exact decimal boundaries such as 0.1 + 0.2.
    const tolerance = amount * Number.EPSILON
    if (amount <= fee || (estimate.minimum !== undefined && amount + tolerance < estimate.minimum + extra)) {
        return 'Below withdrawal minimum'
    }
    if (estimate.maximum !== undefined && amount - tolerance > estimate.maximum + extra) {
        return 'Above withdrawal maximum'
    }
}

export function resolveWithdrawalFees(byExchange: Record<string, WithdrawalFees>, coin: string, amount: number) {
    const resolved: Record<string, WithdrawalFees> = {}
    const known: number[] = []
    for (const [exchange, data] of Object.entries(byExchange)) {
        const limitReason = withdrawalLimit(data, coin, amount)
        if (limitReason) {
            resolved[exchange] = { fees: {}, feeType: 'unavailable', limitReason }
            continue
        }
        resolved[exchange] = data
        const fee = data.fees[coin]
        if (data.feeType && fee !== undefined) {
            known.push(fee)
        }
    }
    const fallback = median(known)
    if (fallback !== undefined) {
        for (const [exchange, data] of Object.entries(resolved)) {
            if (!data.feeType) {
                resolved[exchange] = { ...data, fees: { ...data.fees, [coin]: fallback } }
            }
        }
    }
    return resolved
}
