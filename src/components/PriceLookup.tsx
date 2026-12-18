'use client'

import { captureException } from '@sentry/nextjs'
import { useLocalStorage } from '@uidotdev/usehooks'
import { cloneDeep, round } from 'lodash'
import {
    ArrowDownLeft,
    ArrowRight,
    ArrowUpRight,
    ChevronRight,
    CircleAlert,
    HelpCircle,
    Pencil,
    SlidersHorizontal,
    X,
} from 'lucide-react'
import { MotionConfig, motion } from 'motion/react'
import { useQueryState } from 'nuqs'
import posthog from 'posthog-js'
import { useCallback, useEffect, useRef, useState } from 'react'
import Coin from '@/components/CoinIcon'
import { Combobox } from '@/components/Combobox'
import ExchangeIcon from '@/components/ExchangeIcon'
import GeneralSettings from '@/components/GeneralSettings'
import { PriceHistoryDropdown } from '@/components/price-history-dropdown'
import Spinner from '@/components/Spinner'
import { Button } from '@/components/ui/button'
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog'
import { defaultTradeAmount, isValidAmount, recentComparisons } from '@/lib/comparison'
import { LocalStorageKeys } from '@/lib/constants'
import { getDisabledExchanges, useEnabledExchanges } from '@/lib/enabled-exchanges'
import { useExchangeFees } from '@/lib/exchange-fees'
import { readPriceQueryStream } from '@/lib/read-ndjson-stream'
import { currencyFormat, formatExchangeName, median } from '@/lib/utils'
import type { PriceQueryBest, PriceQueryError, PriceQueryStreamEvent } from '@/types/price-query'
import type { PriceQueryParams } from '@/types/types'
import { LabeledSwitch } from './LabeledSwitch'
import { mockData, mockQuery } from './mock-data'
import PriceLookupTable from './PriceLookupTable'
import TextSwitch from './TextSwitch'
import { HybridTooltip, HybridTooltipContent, HybridTooltipTrigger } from './ui/hybrid-tooltip'

const DEBUG = process.env.NEXT_PUBLIC_MOCK_PRICES === 'true'
const PRICE_QUERY_MAX_ATTEMPTS = 3

export interface WithdrawalFees {
    fees: Record<string, number>
    feeType?: 'dynamic' | 'static' | 'unavailable'
}

type PriceQueryResult = PriceQueryBest

const isWithdrawalFees = (value: unknown): value is WithdrawalFees => {
    if (!(value && typeof value === 'object' && 'fees' in value && value.fees && typeof value.fees === 'object')) {
        return false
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

function calculateTotalWithWithdrawalFees(
    best: PriceQueryResult,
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

function filterPriceOutliers(prices: number[]): number[] {
    if (prices.length === 0) {
        return []
    }

    // Calculate median
    const sortedPrices = [...prices].sort((a, b) => a - b)
    const mid = Math.floor(sortedPrices.length / 2)
    const lowerMid = sortedPrices[mid - 1]
    const upperMid = sortedPrices[mid]
    const medianPrice =
        sortedPrices.length % 2 === 0 && lowerMid !== undefined && upperMid !== undefined
            ? (lowerMid + upperMid) / 2
            : upperMid

    if (typeof medianPrice !== 'number') {
        return prices
    }

    // Filter prices within threshold bounds (plus/minus 10% from median)
    const lowerBound = medianPrice * 0.9
    const upperBound = medianPrice * 1.1
    return prices.filter((price) => price >= lowerBound && price <= upperBound)
}

function getComparableCost(
    result: PriceQueryResult & { totalIncFees?: number },
    includeWithdrawalFees: boolean,
): number {
    if (includeWithdrawalFees) {
        return result.totalIncFees ?? result.netCost
    }

    return result.netCost
}

function getDifPct(
    bests: (PriceQueryResult & { totalIncFees?: number })[],
    i: number,
    options: {
        includeWithdrawalFees: boolean
        side: 'buy' | 'sell'
    },
): string {
    if (i === 0) {
        return '-'
    }

    const best = bests[0]
    const current = bests[i]
    if (!(best && current)) {
        return '-'
    }

    const bestCost = getComparableCost(best, options.includeWithdrawalFees)
    const currentCost = getComparableCost(current, options.includeWithdrawalFees)
    const pct = currentCost / bestCost - 1
    const prefix = options.side === 'buy' ? '+' : '-'

    return `${prefix}${round(Math.abs(pct * 100), 2)}%`
}

function getDif(
    bests: (PriceQueryResult & { totalIncFees?: number })[],
    i: number,
    options: {
        includeWithdrawalFees: boolean
        side: 'buy' | 'sell'
    },
): string {
    if (i === 0) {
        return '-'
    }

    const best = bests[0]
    const current = bests[i]
    if (!(best && current)) {
        return '-'
    }

    const bestCost = getComparableCost(best, options.includeWithdrawalFees)
    const currentCost = getComparableCost(current, options.includeWithdrawalFees)
    const dif = currentCost - bestCost
    const prefix = options.side === 'buy' ? '+' : ''

    return `${prefix}${currencyFormat(dif)}`
}

const quickSelectCoins = ['BTC', 'ETH', 'SOL', 'USDC', 'USDT']

const PriceLookup = () => {
    const [side, setSide] = useQueryState<'buy' | 'sell'>('side', {
        defaultValue: 'buy',
        parse: (value: string): 'buy' | 'sell' => (value === 'buy' || value === 'sell' ? value : 'buy'),
    })
    const [hideFiltered, setHideFiltered] = useState(true)
    const [includeWithdrawalFees, setIncludeWithdrawalFees] = useLocalStorage(
        LocalStorageKeys.IncludeWithdrawalFees,
        false,
    )
    const [amount, setAmount] = useQueryState('amount')
    const [coin, setCoin] = useQueryState('coin')
    const selectedCoin = coin || 'BTC'
    // Switching sides or coins shouldn't change the amount already in the form.
    const [defaultAmount] = useState(() => defaultTradeAmount(side, selectedCoin))
    const [localAmount, setLocalAmount] = useState<string>(amount ?? defaultAmount)
    const [quoteParam, setQuote] = useQueryState('quote', { defaultValue: 'AUD' })
    const quote = quoteParam || 'AUD'
    const [isLoading, setIsLoading] = useState(false)
    const [priceQueryError, setPriceQueryError] = useState<string>()
    const [priceQueryResult, setPriceQueryResult] = useState<{
        best: PriceQueryResult[]
        errors: PriceQueryError[]
    }>({ best: [], errors: [] })
    const [priceQueryProgress, setPriceQueryProgress] = useState<{ completed: number; total: number }>()
    const [resultInput, setResultInput] = useState<PriceQueryParams | undefined>(DEBUG ? mockQuery : undefined)
    const [, setHistory] = useLocalStorage<PriceQueryParams[]>(LocalStorageKeys.PriceQueryHistory, [])
    const { fees } = useExchangeFees()
    const [bestAvgPrice, setBestAvgPrice] = useState<number>()
    const [tableData, setTableData] = useState<
        (PriceQueryResult & { dif: string; pctDif: string; filteredReason?: string; totalIncFees: number })[]
    >([])

    useEffect(() => {
        if (!priceQueryError) {
            return
        }

        const timeout = setTimeout(() => setPriceQueryError(undefined), 5000)
        return () => clearTimeout(timeout)
    }, [priceQueryError])
    const [feesByCoin, setFeesByCoin] = useState<Record<string, Record<string, WithdrawalFees>>>({})
    const amountRef = useRef<HTMLInputElement>(null)
    const resultsRef = useRef<HTMLElement>(null)
    const lastAutoFetchKeyRef = useRef<string | null>(null)
    const initialAutoFetchCheckedRef = useRef(false)
    const activePriceQueryRef = useRef<AbortController | undefined>(undefined)
    const priceQueryIdRef = useRef(0)
    const [loadingWithdrawalFees, setLoadingWithdrawalFees] = useState<Record<string, boolean>>({})
    const fetchedWithdrawalFeesRef = useRef<Set<string>>(new Set())
    const [finalWithdrawalFees, setFinalWithdrawalFees] = useState<Record<string, WithdrawalFees>>({})
    const resultCoin = resultInput?.coin ?? ''
    const resultSide = resultInput?.side ?? side

    useEffect(() => {
        const allFees: number[] = []
        const newWithdrawalFees = cloneDeep(feesByCoin[resultCoin] ?? {})
        if (!resultCoin) {
            setFinalWithdrawalFees(newWithdrawalFees)
            return
        }

        for (const data of Object.values(newWithdrawalFees)) {
            if (data.feeType !== undefined && data.fees[resultCoin] !== undefined) {
                allFees.push(data.fees[resultCoin])
            }
        }
        const medianFee = median(allFees)
        if (medianFee !== undefined) {
            for (const data of Object.values(newWithdrawalFees)) {
                if (data.feeType === undefined) {
                    data.fees[resultCoin] = medianFee
                }
            }
        }
        setFinalWithdrawalFees(newWithdrawalFees)
    }, [feesByCoin, resultCoin])

    // Fetch withdrawal fees from API
    const fetchWithdrawalFees = useCallback(async (exchange: string, currency: string) => {
        try {
            const response = await fetch(`/api/exchange/withdrawal-fee?exchange=${exchange}&currency=${currency}`)
            if (response.ok) {
                let data: unknown
                try {
                    data = await response.json()
                } catch (error) {
                    captureException(error, {
                        tags: { operation: 'withdrawal-fee-response' },
                        extra: { exchange, currency, responseStatus: response.status },
                    })
                    return
                }
                if (!isWithdrawalFees(data)) {
                    captureException(new Error('Withdrawal fee response was malformed'), {
                        tags: { operation: 'withdrawal-fee-response' },
                        extra: { exchange, currency, responseStatus: response.status },
                    })
                    return
                }
                setFeesByCoin((prev) => ({
                    ...prev,
                    [currency]: { ...prev[currency], [exchange]: data },
                }))
            }
        } catch (error) {
            console.error('Error fetching withdrawal fees:', error)
        }
    }, [])

    const { enabledExchanges, setExchangeEnabled } = useEnabledExchanges()
    const [refreshPrompt, setRefreshPrompt] = useState({ exchange: '', open: false })
    const getPrices = useCallback(getPricesImpl, [enabledExchanges, fees, setHistory])

    useEffect(
        () => () => {
            activePriceQueryRef.current?.abort()
            initialAutoFetchCheckedRef.current = false
            lastAutoFetchKeyRef.current = null
        },
        [],
    )

    useEffect(() => {
        setLocalAmount(amount ?? defaultAmount)
    }, [amount, defaultAmount])

    useEffect(() => {
        if (initialAutoFetchCheckedRef.current) {
            return
        }

        initialAutoFetchCheckedRef.current = true

        if (!(coin && amount)) {
            lastAutoFetchKeyRef.current = null
            return
        }

        const autoFetchKey = `${side}|${amount}|${coin}|${quote}`
        if (lastAutoFetchKeyRef.current === autoFetchKey) {
            return
        }

        lastAutoFetchKeyRef.current = autoFetchKey

        getPrices({ side, amount, coin, quote })
    }, [amount, coin, getPrices, quote, side])

    useEffect(() => {
        if (priceQueryResult.best.length > 0) {
            if (resultSide === 'buy') {
                const lowestAvgPrice = priceQueryResult.best.reduce(
                    (min, obj) => Math.min(min, obj.grossAveragePrice),
                    Number.POSITIVE_INFINITY,
                )
                setBestAvgPrice(lowestAvgPrice)
            } else {
                const highestAvgPrice = priceQueryResult.best.reduce(
                    (min, obj) => Math.max(min, obj.grossAveragePrice),
                    Number.NEGATIVE_INFINITY,
                )
                setBestAvgPrice(highestAvgPrice)
            }
            const removedOutliers: number[] = filterPriceOutliers(
                priceQueryResult.best.map((best) => best.grossAveragePrice),
            )

            // Calculate total including withdrawal fees for each result
            const resultsWithWithdrawalFees = priceQueryResult.best.map((best) => ({
                ...best,
                totalIncFees: calculateTotalWithWithdrawalFees(best, {
                    includeWithdrawalFees,
                    coin: resultCoin,
                    finalWithdrawalFees,
                    side: resultSide,
                }),
            }))

            // Sort by totalIncFees when includeWithdrawalFees is true, otherwise by netCost
            const sortField = includeWithdrawalFees ? 'totalIncFees' : 'netCost'
            resultsWithWithdrawalFees.sort((a, b) => {
                const aInOutliers = removedOutliers.includes(a.grossAveragePrice)
                const bInOutliers = removedOutliers.includes(b.grossAveragePrice)
                if (aInOutliers && !bInOutliers) {
                    return -1
                }
                if (!aInOutliers && bInOutliers) {
                    return 1
                }

                // Sort by the appropriate field based on side
                const sortMultiplier = resultSide === 'buy' ? 1 : -1
                if (a[sortField] < b[sortField]) {
                    return -sortMultiplier
                }
                if (b[sortField] < a[sortField]) {
                    return sortMultiplier
                }
                return 0
            })

            const data = resultsWithWithdrawalFees.map((best, i) => ({
                ...best,
                dif: getDif(resultsWithWithdrawalFees, i, {
                    includeWithdrawalFees,
                    side: resultSide,
                }),
                pctDif: getDifPct(resultsWithWithdrawalFees, i, {
                    includeWithdrawalFees,
                    side: resultSide,
                }),
                filteredReason: removedOutliers.includes(best.grossAveragePrice)
                    ? undefined
                    : `Price outlier: ${getDifPct(resultsWithWithdrawalFees, i, {
                          includeWithdrawalFees,
                          side: resultSide,
                      })}`,
            }))
            setTableData(data)
        }
    }, [priceQueryResult.best, includeWithdrawalFees, resultCoin, resultSide, finalWithdrawalFees])

    // Fetch withdrawal fees when price results change
    useEffect(() => {
        if (priceQueryResult.best.length > 0 && resultCoin) {
            const exchanges = [...new Set(priceQueryResult.best.map((row) => row.exchange))]

            // Only set loading and fetch for exchanges we haven't fetched yet
            const exchangesToFetch = exchanges.filter((exchange) => {
                const key = `${exchange}-${resultCoin}`
                return !fetchedWithdrawalFeesRef.current.has(key)
            })

            if (exchangesToFetch.length > 0) {
                setLoadingWithdrawalFees((prev) => ({
                    ...prev,
                    ...Object.fromEntries(exchangesToFetch.map((e) => [`${e}-${resultCoin}`, true])),
                }))

                Promise.all(
                    exchangesToFetch.map(async (exchange) => {
                        const key = `${exchange}-${resultCoin}`
                        fetchedWithdrawalFeesRef.current.add(key)
                        await fetchWithdrawalFees(exchange, resultCoin)
                        setLoadingWithdrawalFees((prev) => ({ ...prev, [key]: false }))
                    }),
                ).catch((error: unknown) => {
                    console.error('Error fetching withdrawal fees:', error)
                })
            }
        }
    }, [priceQueryResult.best, resultCoin, fetchWithdrawalFees])

    async function getPricesImpl({ side, amount, coin, quote = 'AUD' }: PriceQueryParams) {
        if (!(isValidAmount(amount) && coin && quote && Object.values(enabledExchanges).some(Boolean))) {
            return
        }
        const floatAmount = Number(amount)
        const queryId = priceQueryIdRef.current + 1
        priceQueryIdRef.current = queryId
        let activeAttemptController: AbortController | undefined
        let hasSnapshot = false
        let lastProgress: { completed: number; total: number } | undefined
        try {
            activePriceQueryRef.current?.abort()
            posthog.capture('price-lookup', { side, amount: floatAmount, coin })
            setHistory((prev) => recentComparisons(prev ?? [], { quote, side, amount, coin }))
            setIsLoading(true)
            setPriceQueryError(undefined)
            setPriceQueryProgress(undefined)
            setHideFiltered(true)
            setTableData([])
            setPriceQueryResult({ best: [], errors: [] })
            setResultInput(DEBUG ? mockQuery : { side, amount, coin, quote })

            if (DEBUG) {
                setPriceQueryResult({
                    best: mockData.best.filter((row) => enabledExchanges[row.exchange]),
                    errors: mockData.errors.filter((error) => enabledExchanges[error.name]),
                })
            } else {
                const requestBody = JSON.stringify({
                    fees,
                    base: coin,
                    quote,
                    side,
                    amount: floatAmount,
                    omitExchanges: getDisabledExchanges(enabledExchanges),
                })

                for (let attempt = 1; attempt <= PRICE_QUERY_MAX_ATTEMPTS; attempt += 1) {
                    const abortController = new AbortController()
                    activeAttemptController = abortController
                    activePriceQueryRef.current = abortController
                    const prices = await fetch('api/price-query', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        signal: abortController.signal,
                        body: requestBody,
                    })
                    if (!prices.ok) {
                        throw new Error(`Price query failed with status ${prices.status}`)
                    }
                    if (!prices.body) {
                        throw new Error('Price query response did not contain a stream')
                    }

                    try {
                        await readPriceQueryStream(prices.body, (event: PriceQueryStreamEvent): void => {
                            if (priceQueryIdRef.current !== queryId) {
                                return
                            }
                            if (event.type === 'start') {
                                setPriceQueryProgress({ completed: 0, total: event.total })
                                return
                            }

                            hasSnapshot ||= event.type === 'snapshot'
                            lastProgress = { completed: event.completed, total: event.total }
                            setPriceQueryResult({ best: event.best, errors: event.errors })
                            setPriceQueryProgress(lastProgress)
                            if (event.type === 'complete') {
                                setIsLoading(false)
                            }
                        })
                        break
                    } catch (error) {
                        const queryWasCancelled = abortController.signal.aborted || priceQueryIdRef.current !== queryId
                        if (queryWasCancelled) {
                            return
                        }
                        if (attempt < PRICE_QUERY_MAX_ATTEMPTS) {
                            continue
                        }
                        throw error
                    }
                }
            }
        } catch (error) {
            const queryWasCancelled =
                activeAttemptController?.signal.aborted === true || priceQueryIdRef.current !== queryId
            if (!queryWasCancelled) {
                captureException(error, {
                    tags: { operation: 'price-query-client' },
                    extra: { coin, side, quote, hasSnapshot, ...lastProgress },
                })
                setPriceQueryError(
                    hasSnapshot
                        ? 'Some exchanges did not finish. Showing partial results.'
                        : 'Unable to get prices. Please try again.',
                )
            }
            return
        } finally {
            if (priceQueryIdRef.current === queryId) {
                activePriceQueryRef.current = undefined
                setIsLoading(false)
            }
        }
    }

    useEffect(() => {
        if (resultInput) {
            resultsRef.current?.focus({ preventScroll: true })
            resultsRef.current?.scrollIntoView({ block: 'start' })
        }
    }, [resultInput])

    function compare(input: PriceQueryParams) {
        if (isLoading) {
            return
        }
        setSide(input.side)
        setLocalAmount(input.amount)
        setAmount(input.amount)
        setCoin(input.coin)
        setQuote(input.quote ?? 'AUD')
        getPrices(input)
    }

    const enabled = Object.keys(enabledExchanges).filter((key) => enabledExchanges[key])
    const featured = ['binance', 'coinbase', 'kraken', 'coinspot']
    const exchangePreview = [...new Set([...featured, ...enabled])].filter((key) => enabledExchanges[key]).slice(0, 4)
    const submitDisabled = !(isValidAmount(localAmount) && enabled.length) || isLoading
    const progress =
        priceQueryProgress && priceQueryProgress.total > 0
            ? `${priceQueryProgress.completed} of ${priceQueryProgress.total}`
            : ''

    return (
        <>
            <section aria-label="Compare prices" className="trade-card">
                <div className="flex items-center justify-between">
                    <TextSwitch setSide={setSide} side={side} />
                    <div className="flex gap-1 text-muted-foreground">
                        <PriceHistoryDropdown disabled={isLoading} raiseHistory={compare} />
                        <GeneralSettings>
                            <Button
                                aria-label="Trading fees"
                                onClick={() => posthog.capture('open-config-fees')}
                                size="icon"
                                title="Trading fees"
                                type="button"
                                variant="ghost"
                            >
                                <SlidersHorizontal className="size-5" />
                            </Button>
                        </GeneralSettings>
                    </div>
                </div>
                <form
                    className="amount-box"
                    id="comparison-form"
                    onSubmit={(event) => {
                        event.preventDefault()
                        if (!submitDisabled) {
                            compare({ amount: localAmount, coin: selectedCoin, side, quote })
                        }
                    }}
                >
                    <div className="min-w-0 flex-1">
                        <label htmlFor="amount">Amount to {side}</label>
                        <input
                            aria-invalid={localAmount !== '' && !isValidAmount(localAmount)}
                            id="amount"
                            inputMode="decimal"
                            min="0"
                            onChange={(event) => setLocalAmount(event.target.value)}
                            placeholder="0.00"
                            ref={amountRef}
                            required
                            step="any"
                            type="number"
                            value={localAmount}
                        />
                    </div>
                    <Combobox optionType="Coin" setValue={setCoin} value={selectedCoin} />
                </form>
                <div className="quick-coins">
                    {quickSelectCoins.map((symbol) => (
                        <button
                            aria-pressed={symbol === selectedCoin}
                            key={symbol}
                            onClick={() => setCoin(symbol)}
                            type="button"
                        >
                            <Coin className="size-[18px]" symbol={symbol} />
                            {symbol}
                        </button>
                    ))}
                </div>
                <div className="quote-row">
                    <span>Price in</span>
                    <Combobox optionType="Quote" setValue={setQuote} value={quote} />
                </div>
                <button className="compare-button" disabled={submitDisabled} form="comparison-form" type="submit">
                    {isLoading ? (
                        <>
                            <Spinner /> Comparing {progress}
                        </>
                    ) : (
                        <>
                            Compare prices <ArrowRight />
                        </>
                    )}
                </button>
                {localAmount !== '' && !isValidAmount(localAmount) && (
                    <p className="mt-3 text-center text-red-500 text-sm" role="alert">
                        Enter an amount greater than zero.
                    </p>
                )}
            </section>
            <GeneralSettings>
                <button className="exchange-count" type="button">
                    <span aria-hidden="true" className="flex -space-x-1.5">
                        {exchangePreview.map((exchange) => (
                            <ExchangeIcon className="exchange-avatar" exchange={exchange} key={exchange} />
                        ))}
                    </span>
                    {enabled.length
                        ? `${enabled.length} exchange${enabled.length === 1 ? '' : 's'} enabled`
                        : 'Choose exchanges to compare'}
                    <ChevronRight className="size-4" />
                </button>
            </GeneralSettings>
            {resultInput && (
                <section aria-label="Comparison results" className="results" ref={resultsRef} tabIndex={-1}>
                    <div className="flex flex-wrap items-center justify-between gap-3 py-4">
                        <div className="flex min-w-0 items-center gap-2">
                            <h2
                                aria-live="polite"
                                className="flex min-w-0 flex-wrap items-center gap-2 font-semibold text-xl tracking-tight [overflow-wrap:anywhere]"
                            >
                                <span className="trade-badge" data-side={resultInput.side}>
                                    {resultInput.side === 'buy' ? (
                                        <ArrowDownLeft aria-hidden />
                                    ) : (
                                        <ArrowUpRight aria-hidden />
                                    )}
                                    {resultInput.side}
                                </span>
                                {resultInput.amount}
                                <Coin symbol={resultInput.coin} />
                                {resultInput.coin} in {resultInput.quote}
                            </h2>
                            <button
                                aria-label="Edit comparison"
                                className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
                                onClick={() => {
                                    amountRef.current?.focus({ preventScroll: true })
                                    amountRef.current?.select()
                                    window.scrollTo({ top: 0 })
                                }}
                                title="Edit comparison"
                                type="button"
                            >
                                <Pencil className="size-4" />
                            </button>
                        </div>
                        <div className="flex items-center gap-2">
                            <LabeledSwitch
                                checked={includeWithdrawalFees}
                                label="Include withdrawal fees"
                                onCheckedChange={setIncludeWithdrawalFees}
                            />
                            <HybridTooltip>
                                <HybridTooltipTrigger aria-label="About withdrawal fees">
                                    <HelpCircle className="size-4" />
                                </HybridTooltipTrigger>
                                <HybridTooltipContent>
                                    Include the {resultInput.coin} withdrawal fee in each total.
                                </HybridTooltipContent>
                            </HybridTooltip>
                        </div>
                    </div>
                    {isLoading && <output className="sr-only">Checking exchanges {progress}</output>}
                    <MotionConfig
                        reducedMotion="user"
                        transition={{
                            layout: { duration: 0.24, ease: [0.23, 1, 0.32, 1] },
                            opacity: { delay: 0.06, duration: 0.16, ease: 'easeOut' },
                        }}
                    >
                        <PriceLookupTable
                            bestAvgPrice={bestAvgPrice}
                            disabledExchanges={getDisabledExchanges(enabledExchanges, priceQueryResult)}
                            errors={priceQueryResult.errors}
                            hideFiltered={hideFiltered}
                            includeWithdrawalFees={includeWithdrawalFees}
                            isLoading={isLoading}
                            loadingWithdrawalFees={loadingWithdrawalFees}
                            onEnableExchange={(exchange) => {
                                setExchangeEnabled(exchange, true)
                                setRefreshPrompt({ exchange: formatExchangeName(exchange), open: true })
                            }}
                            progressFraction={
                                priceQueryProgress?.total ? priceQueryProgress.completed / priceQueryProgress.total : 0
                            }
                            resultInput={resultInput}
                            setHideFiltered={setHideFiltered}
                            tableData={tableData}
                            withdrawalFees={finalWithdrawalFees}
                        />
                        {priceQueryResult.best.length > 0 && (
                            <motion.p className="mt-4 text-center text-muted-foreground text-sm" layout="position">
                                Support CoinStacker by signing up through our exchange links or{' '}
                                <a className="underline underline-offset-4" href="https://ko-fi.com/simonbechard">
                                    buying us a coffee
                                </a>
                                .
                            </motion.p>
                        )}
                    </MotionConfig>
                    <Dialog
                        onOpenChange={(open) => setRefreshPrompt((prompt) => ({ ...prompt, open }))}
                        open={refreshPrompt.open}
                    >
                        <DialogContent
                            className="w-[calc(100%-2rem)] max-w-md rounded-xl bg-card"
                            onCloseAutoFocus={(event) => {
                                event.preventDefault()
                                resultsRef.current?.focus({ preventScroll: true })
                            }}
                        >
                            <DialogHeader>
                                <DialogTitle className="pr-5">{refreshPrompt.exchange} enabled</DialogTitle>
                                <DialogDescription>
                                    Refresh prices to include {refreshPrompt.exchange} in this comparison?
                                </DialogDescription>
                            </DialogHeader>
                            <DialogFooter className="gap-y-2">
                                <DialogClose asChild>
                                    <Button type="button" variant="outline">
                                        Not now
                                    </Button>
                                </DialogClose>
                                <DialogClose asChild>
                                    <Button onClick={() => getPrices(resultInput)} type="button">
                                        Refresh prices
                                    </Button>
                                </DialogClose>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>
                </section>
            )}
            {priceQueryError && (
                <div
                    aria-live="assertive"
                    className="fixed right-4 bottom-4 z-50 flex max-w-sm items-center gap-3 rounded-lg border border-red-500/40 bg-red-950 px-4 py-3 text-red-50 shadow-xl"
                    role="alert"
                >
                    <CircleAlert aria-hidden="true" className="size-5 shrink-0 text-red-400" />
                    <span className="font-medium text-sm">{priceQueryError}</span>
                    <button
                        aria-label="Dismiss error"
                        className="ml-2 rounded p-1 text-red-200 hover:bg-red-900 hover:text-white"
                        onClick={() => setPriceQueryError(undefined)}
                        type="button"
                    >
                        <X aria-hidden="true" className="size-4" />
                    </button>
                </div>
            )}
        </>
    )
}

export default PriceLookup
