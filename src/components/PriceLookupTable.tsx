import { useMediaQuery } from '@uidotdev/usehooks'
import { round } from 'lodash'
import { ChevronDown, ExternalLink } from 'lucide-react'
import { motion } from 'motion/react'
import posthog from 'posthog-js'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { getAfiliateOrTradeUrl } from '@/lib/constants'
import { cn, currencyFormat, exchangeTypes, formatExchangeName, getExchangeUrl } from '@/lib/utils'
import type { WithdrawalFees } from '@/lib/withdrawal-fees'
import type { PriceQueryBest, PriceQueryError } from '@/types/price-query'
import type { PriceQueryParams } from '@/types/types'
import ExchangeIcon from './ExchangeIcon'
import Spinner from './Spinner'

type QuoteRow = PriceQueryBest & {
    dif: string
    pctDif: string
    filteredReason?: string
    totalIncFees: number
}

interface TableProps {
    bestAvgPrice?: number
    disabledExchanges: string[]
    errors: PriceQueryError[]
    hideFiltered: boolean
    includeWithdrawalFees: boolean
    isLoading: boolean
    loadingWithdrawalFees: Record<string, boolean>
    onEnableExchange: (exchange: string) => void
    progressFraction: number
    resultInput: PriceQueryParams
    setHideFiltered: (hide: boolean) => void
    tableData: QuoteRow[]
    withdrawalFees: Record<string, WithdrawalFees>
}

function ExchangeLink({ exchange, input }: { exchange: string; input: PriceQueryParams }) {
    const { coin, quote = 'AUD' } = input
    return (
        <a
            className="inline-flex max-w-full items-center gap-1 text-left font-medium hover:underline"
            href={getExchangeUrl(exchange, coin, quote)}
            onClick={() =>
                posthog.capture('exchange-link', { exchange, url: getAfiliateOrTradeUrl(exchange, coin, quote) })
            }
            rel="noopener"
            target="_blank"
        >
            <ExchangeIcon
                className="min-w-0"
                exchange={exchange}
                imageClassName="shrink-0"
                labelClassName="min-w-0"
                withLabel
            />
            <ExternalLink aria-hidden className="hidden size-3 text-muted-foreground sm:block" />
        </a>
    )
}

interface RowProps {
    best: boolean
    bestAverage: boolean
    columnCount: number
    includeWithdrawalFees: boolean
    input: PriceQueryParams
    loadingFee?: boolean
    row: QuoteRow
    withdrawal?: WithdrawalFees
}

function ResultRow({
    row,
    input,
    best,
    bestAverage,
    columnCount,
    withdrawal,
    loadingFee,
    includeWithdrawalFees,
}: RowProps) {
    const [expanded, setExpanded] = useState(false)
    const { coin, amount, side } = input
    const fee = withdrawal?.fees[coin] ?? withdrawal?.fees.override
    const feeCost = fee === undefined ? (withdrawal?.limitReason ?? 'Unavailable') : currencyFormat(fee * row.netPrice)
    const estimate = withdrawal?.estimate
    const feeSource = estimate
        ? `${estimate.network} · ${estimate.stale ? 'cached estimate' : 'estimate'}`
        : (withdrawal?.feeType ?? 'median estimate')
    const unitPrice = currencyFormat(row.grossAveragePrice, 'AUD', row.grossAveragePrice < 5 ? 4 : 2)
    const feeSign = side === 'buy' ? '+' : '−'
    const exchangeName = formatExchangeName(row.exchange)
    const toggle = () => setExpanded(!expanded)
    const feePending = includeWithdrawalFees && loadingFee
    const total = currencyFormat(row.totalIncFees)
    return (
        // Move the quote and its expanded breakdown together when the ranking changes.
        <motion.tbody animate={{ opacity: 1 }} initial={{ opacity: 0 }} layout="position">
            <tr className={cn('quote-result', best && 'best-quote')}>
                <th scope="row">
                    <ExchangeLink exchange={row.exchange} input={input} />
                    {row.filteredReason && <span className="block text-xs">{row.filteredReason}</span>}
                </th>
                <td>
                    <button
                        aria-expanded={expanded}
                        className="text-right font-semibold"
                        onClick={toggle}
                        type="button"
                    >
                        <span className="sr-only">Breakdown for {exchangeName} </span>
                        {feePending ? 'Checking…' : total}
                        <span className={cn('block text-xs md:hidden', !best && 'font-normal text-muted-foreground')}>
                            {best && 'Best price'}
                            {!best && row.dif !== '-' && row.dif}
                        </span>
                    </button>
                    {includeWithdrawalFees &&
                        !loadingFee &&
                        (!withdrawal?.feeType || estimate || fee === undefined) &&
                        !withdrawal?.limitReason && (
                            <span className="block text-xs">{fee === undefined ? 'Fee missing' : 'Estimated fee'}</span>
                        )}
                </td>
                <td className={cn('hidden md:table-cell', bestAverage && 'font-semibold')}>{unitPrice}</td>
                <td className="hidden md:table-cell">
                    {currencyFormat(row.fees)}
                    <span className="block text-muted-foreground text-xs">{round(row.feeRate * 100, 3)}%</span>
                </td>
                <td className="hidden lg:table-cell">
                    {loadingFee ? 'Checking…' : feeCost}
                    {fee !== undefined && (
                        <span className="block text-muted-foreground text-xs">
                            {fee} {coin}
                            {estimate && ` · ${estimate.network}`}
                        </span>
                    )}
                </td>
                <td className="hidden md:table-cell">
                    {best && <span className="best-label">Best price</span>}
                    {!best && row.dif !== '-' && (
                        <>
                            {row.dif}
                            <span className="block text-muted-foreground text-xs">{row.pctDif}</span>
                        </>
                    )}
                </td>
                <td>
                    <button
                        aria-expanded={expanded}
                        aria-label={`Fee breakdown for ${exchangeName}`}
                        className="expand-quote"
                        onClick={toggle}
                        type="button"
                    >
                        <ChevronDown className="size-4" />
                    </button>
                </td>
            </tr>
            {expanded && (
                <tr>
                    <td className="breakdown" colSpan={columnCount}>
                        <dl>
                            <div>
                                <dt>Exchange type</dt>
                                <dd>{exchangeTypes[row.exchange] === 'broker' ? 'Broker' : 'Order book'}</dd>
                            </div>
                            <div>
                                <dt>Average per {coin}</dt>
                                <dd>{unitPrice}</dd>
                            </div>
                            <div>
                                <dt>Before fees</dt>
                                <dd>{currencyFormat(Number(amount) * row.grossAveragePrice)}</dd>
                            </div>
                            <div>
                                <dt>Trading fee ({round(row.feeRate * 100, 3)}%)</dt>
                                <dd>
                                    {feeSign}
                                    {currencyFormat(row.fees)}
                                </dd>
                            </div>
                            <div>
                                <dt>
                                    Withdrawal {includeWithdrawalFees ? '' : '(excluded)'}
                                    {fee !== undefined && (
                                        <span className="block text-xs">
                                            {fee} {coin} · {feeSource}
                                        </span>
                                    )}
                                </dt>
                                <dd>{loadingFee ? 'Checking…' : feeCost}</dd>
                            </div>
                            <div className="border-t pt-2 font-semibold">
                                <dt>
                                    {side === 'buy' ? 'Total cost' : 'You receive'} ({input.quote})
                                </dt>
                                <dd>{feePending ? 'Checking…' : total}</dd>
                            </div>
                            {row.dif !== '-' && (
                                <div>
                                    <dt>Difference</dt>
                                    <dd>
                                        {row.dif} ({row.pctDif})
                                    </dd>
                                </div>
                            )}
                        </dl>
                    </td>
                </tr>
            )}
        </motion.tbody>
    )
}

export default function PriceLookupTable({
    tableData,
    errors,
    disabledExchanges,
    onEnableExchange,
    hideFiltered,
    setHideFiltered,
    isLoading,
    progressFraction,
    resultInput,
    includeWithdrawalFees,
    withdrawalFees,
    loadingWithdrawalFees,
    bestAvgPrice,
}: TableProps) {
    // Spanning hidden columns would reserve empty cells to the right of mobile quotes.
    const showDetails = useMediaQuery('(min-width: 48rem)')
    const showWithdrawal = useMediaQuery('(min-width: 64rem)')
    const columnCount = 3 + (showDetails ? 3 : 0) + (showWithdrawal ? 1 : 0)
    const filteredCount =
        errors.length + disabledExchanges.length + tableData.filter((row) => row.filteredReason).length
    const rows = hideFiltered ? tableData.filter((row) => !row.filteredReason) : tableData
    const pending =
        isLoading ||
        (includeWithdrawalFees && rows.some((row) => loadingWithdrawalFees[`${row.exchange}-${resultInput.coin}`]))
    return (
        <motion.div className="quote-table" layout style={{ borderRadius: 20 }}>
            <table aria-label="Ranked exchange quotes">
                <motion.thead layout="position">
                    <tr>
                        <th scope="col">Exchange</th>
                        <th scope="col">Total ({resultInput.quote})</th>
                        <th className="hidden md:table-cell" scope="col">
                            Avg. price
                        </th>
                        <th className="hidden md:table-cell" scope="col">
                            Trading fee
                        </th>
                        <th className="hidden lg:table-cell" scope="col">
                            Withdrawal {!includeWithdrawalFees && <span className="block text-xs">(excluded)</span>}
                        </th>
                        <th className="hidden md:table-cell" scope="col">
                            vs. best
                        </th>
                        <th scope="col">
                            <span className="sr-only">Details</span>
                            {isLoading && (
                                <span
                                    aria-hidden="true"
                                    className="query-progress"
                                    style={{ transform: `scaleX(${progressFraction})` }}
                                />
                            )}
                        </th>
                    </tr>
                </motion.thead>
                {rows.map((row, i) => (
                    <ResultRow
                        best={i === 0 && !pending && !row.filteredReason}
                        bestAverage={bestAvgPrice === row.grossAveragePrice}
                        columnCount={columnCount}
                        includeWithdrawalFees={includeWithdrawalFees}
                        input={resultInput}
                        key={row.exchange}
                        loadingFee={loadingWithdrawalFees[`${row.exchange}-${resultInput.coin}`]}
                        row={row}
                        withdrawal={withdrawalFees[row.exchange]}
                    />
                ))}
                {!hideFiltered && errors.length > 0 && (
                    <motion.tbody layout="position">
                        {errors.map(({ name, error }) => (
                            <tr key={name}>
                                <th scope="row">
                                    <ExchangeLink exchange={name} input={resultInput} />
                                </th>
                                <td className="text-muted-foreground" colSpan={columnCount - 1}>
                                    {error.message ?? error.name ?? 'Quote unavailable'}
                                </td>
                            </tr>
                        ))}
                    </motion.tbody>
                )}
                {!hideFiltered && disabledExchanges.length > 0 && (
                    <motion.tbody layout="position">
                        {disabledExchanges.map((exchange) => (
                            <tr key={exchange}>
                                <th scope="row">
                                    <ExchangeLink exchange={exchange} input={resultInput} />
                                </th>
                                <td colSpan={columnCount - 1}>
                                    <div className="flex flex-col items-end justify-end gap-1.5 pr-2 sm:flex-row sm:items-center sm:gap-3">
                                        <span className="text-muted-foreground text-xs sm:text-sm">
                                            Exchange disabled in settings
                                        </span>
                                        <Button
                                            aria-label={`Enable ${formatExchangeName(exchange)}`}
                                            onClick={() => onEnableExchange(exchange)}
                                            size="sm"
                                            type="button"
                                            variant="outline"
                                        >
                                            Enable
                                        </Button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </motion.tbody>
                )}
            </table>
            {isLoading && (
                <motion.div
                    className="flex items-center justify-center gap-2 p-6 text-muted-foreground text-sm"
                    layout="position"
                >
                    <Spinner className="size-4" /> Checking exchanges…
                </motion.div>
            )}
            {!(isLoading || rows.length) && (
                <motion.p className="p-6 text-center text-muted-foreground text-sm" layout="position">
                    No matching prices. Try another amount or trading pair.
                </motion.p>
            )}
            {filteredCount > 0 && (
                <motion.div layout="position">
                    <button
                        aria-expanded={!hideFiltered}
                        className="flex w-full items-center justify-center gap-2 border-t py-4 text-muted-foreground text-sm hover:text-foreground"
                        onClick={() => setHideFiltered(!hideFiltered)}
                        type="button"
                    >
                        {hideFiltered ? 'Show' : 'Hide'} {filteredCount} filtered{' '}
                        {filteredCount === 1 ? 'result' : 'results'}
                        <ChevronDown className={cn('size-4', !hideFiltered && 'rotate-180')} />
                    </button>
                </motion.div>
            )}
        </motion.div>
    )
}
