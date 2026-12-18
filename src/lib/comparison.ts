import type { PriceQueryParams } from '@/types/types'

export function defaultTradeAmount(side: PriceQueryParams['side'], coin: string) {
    return side === 'buy' && coin === 'BTC' ? '0.1' : '1'
}

export function isValidAmount(amount: string) {
    return Number.isFinite(Number(amount)) && Number(amount) > 0
}

export function recentComparisons(previous: PriceQueryParams[], next: PriceQueryParams) {
    return [
        next,
        ...previous.filter(
            (item) =>
                item.side !== next.side ||
                item.coin !== next.coin ||
                item.amount !== next.amount ||
                (item.quote ?? 'AUD') !== next.quote,
        ),
    ].slice(0, 6)
}
