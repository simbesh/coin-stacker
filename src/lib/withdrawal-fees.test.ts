// @ts-expect-error -- Bun supplies bun:test at runtime without installed type definitions.
import { expect, test } from 'bun:test'
import { calculateTotalWithWithdrawalFees, isWithdrawalFees, resolveWithdrawalFees } from './withdrawal-fees'

const kraken = {
    feeType: 'dynamic' as const,
    fees: { USDC: 1 },
    estimate: { network: 'Ethereum', minimum: 5, maximum: 10, included: true, stale: false },
}
const other = { feeType: 'static' as const, fees: { USDC: 3 } }

test('accepts an estimate and rejects malformed network or limit metadata', () => {
    expect(isWithdrawalFees(kraken)).toBe(true)
    expect(isWithdrawalFees({ ...kraken, limitReason: 'untrusted' })).toBe(false)
    expect(isWithdrawalFees({ ...kraken, estimate: { ...kraken.estimate, network: {} } })).toBe(false)
    expect(isWithdrawalFees({ ...kraken, estimate: { ...kraken.estimate, minimum: '5' } })).toBe(false)
})

test('rechecks limits when amounts change and keeps unavailable amounts out of the median', () => {
    const source = { kraken, other, missing: { fees: {} } }
    const small = resolveWithdrawalFees(source, 'USDC', 4)
    expect(small.kraken?.limitReason).toBe('Below withdrawal minimum')
    expect(small.missing?.fees.USDC).toBe(3)
    expect(resolveWithdrawalFees(source, 'USDC', 5).missing?.fees.USDC).toBe(2)
    expect(resolveWithdrawalFees(source, 'USDC', 10).kraken).toEqual(kraken)
    expect(resolveWithdrawalFees(source, 'USDC', 11).kraken?.limitReason).toBe('Above withdrawal maximum')
    const excluded = { kraken: { ...kraken, estimate: { ...kraken.estimate, included: false } } }
    expect(resolveWithdrawalFees(excluded, 'USDC', 5).kraken?.limitReason).toBe('Below withdrawal minimum')
    expect(resolveWithdrawalFees(excluded, 'USDC', 6).kraken?.fees.USDC).toBe(1)
})

test('accepts decimal minimums at the fee-exclusive boundary', () => {
    const schedule = {
        fees: { USDC: 0.1 },
        feeType: 'dynamic' as const,
        estimate: { ...kraken.estimate, minimum: 0.2, included: false },
    }
    expect(resolveWithdrawalFees({ kraken: schedule }, 'USDC', 0.3).kraken?.fees.USDC).toBe(0.1)
})

test('uses the median only for missing sources and preserves explicit zero fees', () => {
    const empty = { kraken: { fees: {} } }
    expect(resolveWithdrawalFees(empty, 'USDC', 10).kraken?.fees.USDC).toBeUndefined()
    expect(resolveWithdrawalFees({ ...empty, other }, 'USDC', 10).kraken?.fees.USDC).toBe(3)
    const free = { ...kraken, fees: { USDC: 0 } }
    expect(resolveWithdrawalFees({ kraken: free, other }, 'USDC', 10).kraken?.fees.USDC).toBe(0)
})

test('includes the fixed withdrawal cost exactly once on both sides when enabled', () => {
    const row = {
        exchange: 'kraken',
        grossAveragePrice: 1.4,
        grossPrice: 1.4,
        netPrice: 1.5,
        netCost: 15,
        fees: 1,
        feeRate: 0.1,
    }
    const options = { coin: 'USDC', finalWithdrawalFees: { kraken }, includeWithdrawalFees: true }
    expect(calculateTotalWithWithdrawalFees(row, { ...options, side: 'buy' })).toBe(16.5)
    expect(calculateTotalWithWithdrawalFees(row, { ...options, side: 'sell' })).toBe(13.5)
    expect(calculateTotalWithWithdrawalFees(row, { ...options, side: 'buy', includeWithdrawalFees: false })).toBe(15)
})
