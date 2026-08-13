/**
 * Fetch and parse OHLCV (Open, High, Low, Close, Volume) financial data.
 *
 * This is the main entrypoint of the library. It exports the {@linkcode Row}
 * data type, pre-configured {@linkcode DataSource} endpoints, fetch helpers,
 * the {@linkcode parseCsv} and {@linkcode parseCsvStream} parsing functions,
 * and the error types thrown by them.
 *
 * @example
 * ```typescript
 * import { DataSource, fetchCsvAsText, parseCsv } from "@mso/ohlcv";
 *
 * const csvData = await fetchCsvAsText(DataSource.BTC_CSV);
 * const rows = parseCsv(csvData);
 * console.log(`Parsed ${rows.length} rows`);
 * ```
 *
 * @module
 */

// Core types
export type { Row } from "./src/core/row.ts";
export * from "./src/core/errors.ts";

// Provider functions and types
export { DataSource } from "./src/provider/data_sources.ts";
export { fetchCsvAsStream, fetchCsvAsText } from "./src/provider/fetch.ts";

// Parser functions
export { parseCsv, parseCsvStream } from "./src/parser/parse.ts";
export type { ParseOptions, SkipErrorCallback } from "./src/parser/parse.ts";

// Utilities
export { yyyymmddToUnix } from "./src/utils/date.ts";
