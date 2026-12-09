![coinstacker-logo](./.github/coinstacker-logo-256-wide.png)
# [CoinStacker.com.au](https://coinstacker.com.au) - Australian Exchange Price Aggregator

Compare prices across Australian exchanges and find the best price for your next trade.

Includes fees and orderbook liquidity in the price comparison.

![coinstacker-screenshot](./.github/screenshot-2026.png)

## Feedback rate limit

`POST /api/contact` accepts up to three requests per IP in each one-minute window. Excess requests receive `429 Too Many Requests` with a `Retry-After` header in seconds. The counters live in memory on each server instance and reset when it restarts. Vercel supplies the client IP through `X-Forwarded-For`. When self-hosting, configure the trusted reverse proxy to overwrite that header with a single client IP. Requests without a valid IP share a single counter.
