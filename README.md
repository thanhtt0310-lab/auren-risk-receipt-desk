# Risk Receipt Desk

An original, AI-assisted external client for the [AUREN Risk API](https://github.com/Ayush441-python/AUREN). Send a synthetic portfolio to `/risk`, inspect the exact response, compare consecutive live scores and export a timestamped receipt.

**No wallet, API key, LLM subscription or npm dependencies are required.** The live API responded without authentication or payment during the captured test. Continued availability or future pricing is not guaranteed; this client never signs or pays a challenge.

## Run the live integration

Node.js 22 or newer:

```sh
git clone https://github.com/thanhtt0310-lab/auren-risk-receipt-desk.git
cd auren-risk-receipt-desk
npm start
```

Open **http://127.0.0.1:18766** and click **Run live API**. The local Node server sends a real `POST /risk` to `https://auren-api-8yrq.onrender.com/risk`, the endpoint advertised by the upstream `render.yaml` at source reference [`0a355675113bb77bc25ba00e19d637b554339dde`](https://github.com/Ayush441-python/AUREN/blob/0a355675113bb77bc25ba00e19d637b554339dde/render.yaml#L35). This reference is **not proof of the hosted deployment's commit**.

To use a separately running local upstream, set `AUREN_API_URL` to a loopback HTTP URL ending in `/risk` before starting. Other remote destinations, credentials, redirects and automatic payment are excluded. The upstream API implementation lives at `backend.app.main:app`; no upstream source is bundled or licensed by this repository.

## Reproduce a receipt without the browser

```sh
npm run capture
```

The capture command makes a real request through `client.mjs`, writes `evidence/live-run.json` only if that file does not already exist, and refuses to replace an existing receipt. The repository includes the actual first captured hosted response; preserve or move it before deliberately making another capture. Use synthetic inputs only. The server does not persist portfolios or connect to any wallet.

## Public preview versus a live call

The static preview can open the included **recorded response**. It cannot run the Node proxy. To make a fresh request, run the local client above. A failed live call stays a failure; the app does not silently switch to a recording. Editing an input marks the displayed result as belonging to the previous request.

The included receipt contains the synthetic allocations `NVDA:40, MSFT:30, GOOGL:20, ETH-USD:10`, API status, UTC times, the original response hash and selected derived metrics. Historical price/drawdown series and other unselected fields are omitted from the public recording; the omitted fields and date-window metadata are listed explicitly. The hash is of the original full API response, not the reduced public summary. It is an API-integration demonstration, not a private or traded portfolio. Only the input allocations are synthetic; the origin of the returned market history is unknown.

## Data limitations

The hosted API does not report its data origin, fallback status, as-of date or deployed commit. Upstream source inspection found bundled-history and proxy-history fallbacks. Consequently, **a live API response is not evidence of live market prices**. The app displays this limitation and preserves the upstream response instead of inventing data provenance or investment advice.

API metrics are analytics only. This integration does not validate AUREN's financial mathematics or recommend transactions. No money is moved.

## Validation

```sh
npm test
```

Nine offline tests cover percentage validation, ticker collisions, destination restrictions, wire input, response validation, failure propagation, request size/origin limits, static-path boundaries and omission of historical feeds from public receipts. Test doubles are not live API proof. The separate captured receipt records the actual hosted invocation.

## Bounty status and authorship

Prepared for consideration under the upstream [API Integration bounty](https://github.com/Ayush441-python/AUREN/blob/main/BOUNTY.md): 25 USDC for each of the first six qualifying developers or agents. Remaining capacity, the designated submission channel and acceptance/payment have not been confirmed. This repository does not claim an award or income.

Original client implementation by `thanhtt0310-lab`, with disclosed AI assistance. MIT applies only to our client code. No upstream implementation is bundled. Upstream branding and third-party data are not relicensed by us. The reduced API-output receipt retains derived metrics; historical price feeds are excluded because their origin and redistribution terms have not been established.
