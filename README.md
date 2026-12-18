![coinstacker-logo](./.github/coinstacker-logo-256-wide.png)
# [CoinStacker.com.au](https://coinstacker.com.au) - Australian Exchange Price Aggregator

Compare prices across Australian exchanges and find the best price for your next trade.

The comparison starts with a buy of 0.1 BTC in AUD. Choose Buy or Sell, enter an amount and select a currency. Prices include trading fees and order book liquidity. Expand any result to inspect its costs or turn on withdrawal fees to include them in the ranking. Recent comparisons are saved in this browser.

Expand the filtered results to see disabled exchanges. **Enable** turns an exchange on immediately. Choose **Refresh prices** to include it in the current comparison or **Not now** to keep the displayed prices.

Open **Exchanges** from the settings icon, the exchange count or the sliders icon. Select an exchange by its logo or name. Edit the trading fee at the bottom of its tile, even when the exchange is off. Press Enter or leave the field to save the percentage in this browser. Escape cancels an edit.

**Reset fees** restores default rates, including those for deselected exchanges. While searching, **Select shown**, **Clear shown** and **Reset shown fees** affect only the matching exchanges.

Slate is the default colour theme. Use the palette button in the header to change it. Clicking a theme applies it and closes the picker. Follow trade switches between Tasman for Buy and Reef for Sell. The sun and moon button switches between light and dark mode independently. Both preferences are saved in this browser.

The new look announcement plays a short walkthrough that matches the screen layout and light or dark mode. It waits for you to press Play if you prefer reduced motion. Dismissing it saves `cs-refresh-announcement-dismissed` in this browser. To watch it again, open **How it works** and select **What’s new**.

![coinstacker-screenshot](./.github/screenshot-2026.png)

## Feedback rate limit

`POST /api/contact` accepts up to three requests per IP in each one-minute window. Excess requests receive `429 Too Many Requests` with a `Retry-After` header in seconds. The counters live in memory on each server instance and reset when it restarts. Vercel supplies the client IP through `X-Forwarded-For`. When self-hosting, configure the trusted reverse proxy to overwrite that header with a single client IP. Requests without a valid IP share a single counter.

## Kraken withdrawal estimates

Set `KRAKEN_KEY` and `KRAKEN_SECRET` on the server to enable [Kraken Funding Beta](https://docs.kraken.com/api-reference/funding-beta/list-funding-methods). Use a dedicated key with only **Query Funds** on a representative Australian account. Keep both values private. Visitors need no API keys. The integration only reads withdrawal methods and never requests a transfer.

Coin Stacker estimates fixed fees in the withdrawn asset using a preferred network, such as Bitcoin for BTC and Ethereum for USDC. Expand a quote to see the network. Methods depend on the configured account and fees can change before withdrawal. The comparison treats the entered amount as the available balance. When withdrawal fees are included, quotes outside the method's transaction limits move to the filtered results.

Each server instance refreshes the full schedule on demand every 15 minutes and shares the request across coins. After a failed refresh it retries after one minute and can use a marked cached estimate up to one hour old. The browser rechecks Kraken on subsequent comparisons after one minute. Missing keys, unsupported or ambiguous methods, percentage fees, fees in another asset and expired data fall back to the median for that coin when available.
