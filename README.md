# ServicePulse

[Open the live dashboard](https://servicepulse-analytics.vercel.app/) · [View the API response](https://servicepulse-analytics.vercel.app/api/usage)

ServicePulse helps an operations lead decide which of eight services to investigate first. In the final seven days of the dataset, `search` had the largest weekly rise in error rate, from **0.84% to 2.70%**. Select **Inspect service** to compare daily error rates and p95 latency.

![October 30 dashboard highlighting rising search errors](docs/overview.png)

## Run locally

With Node.js 24, npm and the [supplied dataset](https://hiring.id8devhub.com/datasets/service-usage.json) in place, run this from the repository root.

```sh
npm start
```

This installs dependencies, checks types, builds the frontend and starts Express.

[Open dashboard](http://localhost:3000/) · [View usage API](http://localhost:3000/api/usage)

## How it works

- React fetches the data once. Filter by service and date to see the final day's snapshot and trends across the selected range.
- Error rates use summed errors and requests from the same valid rows. Weekly comparisons skip services with incomplete data.
- Express cleans 241 rows in memory, excluding one duplicate and one conflicting record. Two missing latency readings and one negative cost are flagged in **Data quality**. Valid fields remain usable. The original file stays unchanged.

## Verify

Run `npm test` to check data cleaning and metric calculations. With all services selected, October 30 should show **1,693,167 requests**, **12,884 errors** and a **0.76% error rate**.

## Development notes

I used Codex to audit the data, build the API and dashboard, and check the UI in Chromium. I ruled out reassigning the October 19 record based on traffic patterns alone.

With more time, I’d use stable service IDs to resolve naming conflicts instead of relying on spelling frequency.
