/**
 * Data providers: pre-configured {@linkcode DataSource} endpoints and helpers
 * to fetch CSV data as text or as a stream.
 *
 * @example
 * ```typescript
 * import { DataSource, fetchCsvAsStream } from "@mso/ohlcv/provider";
 *
 * const stream = await fetchCsvAsStream(DataSource.BTC_CSV);
 * ```
 *
 * @module
 */
export { DataSource } from "./data_sources.ts";
export { fetchCsvAsStream, fetchCsvAsText } from "./fetch.ts";
