# @mso/ohlcv

A fast, zero-dependency TypeScript library for fetching and parsing OHLCV (Open,
High, Low, Close, Volume) financial data in Deno.

## 🚀 Features

- **Fast**: optimized comma-scanning parser, integer date math (no regex, no
  `Date` objects)
- **Streaming Support**: parse large files chunk by chunk with `for await...of`,
  without loading them into memory
- **Header-Aware**: columns are located by name, so 7-column Yahoo Finance
  exports (`Adj Close`) and reordered columns just work
- **Built-in Data Sources**: pre-configured endpoints for BTC, ETH, SP500, and
  Gold data — or bring your own URL
- **Robust**: malformed lines are skipped and reported via a callback (with the
  failing field named), never thrown mid-parse
- **Zero Dependencies**: pure TypeScript, fully typed

## 📦 Installation

```bash
deno add jsr:@mso/ohlcv
```

```typescript
import { DataSource, fetchCsvAsText, parseCsv } from "@mso/ohlcv";
```

Specific modules can also be imported directly:

```typescript
import { fetchCsvAsStream } from "@mso/ohlcv/provider";
import { parseCsv, parseCsvStream } from "@mso/ohlcv/parser";
import type { Row } from "@mso/ohlcv/types";
```

## 🏃 Quick Start

```typescript
import { DataSource, fetchCsvAsText, parseCsv } from "@mso/ohlcv";

// Fetch and parse Bitcoin data
const csvData = await fetchCsvAsText(DataSource.BTC_CSV);
const rows = parseCsv(csvData);

console.log(`Parsed ${rows.length} rows`);
console.log("First row:", rows[0]);
// Output: { ts: 1640995200, o: 47686.81, h: 47865.45, l: 46617.24, c: 46498.76, v: 1234567 }
```

## 📊 Data Structure

The library works with a standardized `Row` interface:

```typescript
interface Row {
  ts: number; // Unix timestamp (seconds since epoch)
  o: number; // Open price
  h: number; // High price
  l: number; // Low price
  c: number; // Close price
  v: number; // Volume
}
```

The expected CSV format is `Date,Open,High,Low,Close,Volume` with dates in
`YYYY-MM-DD` format. When a header row is present, columns are matched by name
instead of position, so extra columns (like Yahoo Finance's `Adj Close`) are
ignored and reordered columns are handled. Quoted fields and escaped commas are
not supported — real OHLCV exports don't use them, and skipping them keeps the
parser fast.

## 🔄 Data Sources

Pre-configured data sources are available, but any URL works:

```typescript
enum DataSource {
  BTC_CSV =
    "https://raw.githubusercontent.com/Mario-SO/ohlcv/main/data/btc.csv",
  SP500_CSV =
    "https://raw.githubusercontent.com/Mario-SO/ohlcv/main/data/sp500.csv",
  ETH_CSV =
    "https://raw.githubusercontent.com/Mario-SO/ohlcv/main/data/eth.csv",
  GOLD_CSV =
    "https://raw.githubusercontent.com/Mario-SO/ohlcv/main/data/gold.csv",
}

// Or your own URL:
const csvData = await fetchCsvAsText("https://example.com/my-data.csv");
```

## 🔧 Parsing

### Parse a string

```typescript
import { parseCsv } from "@mso/ohlcv";

const rows = parseCsv(csvData);

// With options:
const rowsWithLogging = parseCsv(csvData, {
  skipHeader: true, // default
  onSkipError: (error, lineNumber, lineContent) => {
    console.warn(`Skipped line ${lineNumber}: ${error.message}`);
  },
});
```

Malformed lines (wrong field count, invalid numbers or dates, all-zero
placeholder rows) are skipped, not thrown. Use `onSkipError` to observe them;
the error message names the failing field (e.g. `invalid open value`).

### Parse a stream

For large files, parse rows as the bytes arrive without buffering the whole
file:

```typescript
import { DataSource, fetchCsvAsStream, parseCsvStream } from "@mso/ohlcv";

const stream = await fetchCsvAsStream(DataSource.SP500_CSV);

for await (const row of parseCsvStream(stream)) {
  console.log(`Close: ${row.c} at ${new Date(row.ts * 1000)}`);
}
```

`parseCsvStream` accepts the same options as `parseCsv`.

## 🛠 Utility Functions

### Date Conversion

```typescript
import { yyyymmddToUnix } from "@mso/ohlcv/utils";

const timestamp = yyyymmddToUnix("2023-01-01"); // Returns Unix timestamp
```

### Error Handling

```typescript
import { FetchError, HttpError } from "@mso/ohlcv/errors";

try {
  const data = await fetchCsvAsText(DataSource.BTC_CSV);
} catch (error) {
  if (error instanceof HttpError) {
    console.error(`HTTP Error ${error.statusCode}: ${error.statusText}`);
  } else if (error instanceof FetchError) {
    console.error(`Fetch Error: ${error.message}`);
  }
}
```

Exported error types: `BaseError`, `ParseError`, `DateError`,
`InvalidDateFormatError`, `DateBeforeEpochError`, `FetchError`, `HttpError`.

## 📈 Performance

Run the included benchmarks:

```bash
deno bench bench.ts
```

Both parsers process a ~5,000-row CSV in under 4ms on a typical machine:

```
benchmark        time/iter (avg)        iter/s      (min … max)
---------------- ----------------------------- ---------------------
parseCsv                  3.6 ms         278.6 (  3.3 ms …   4.2 ms)
parseCsvStream            3.8 ms         264.9 (  3.4 ms …   4.5 ms)
```

## 🔒 Permissions

Fetching remote data requires the Deno network permission:

```bash
deno run --allow-net your_script.ts
```

Parsing itself requires no permissions.

## 🧪 Running Examples

```bash
deno run --allow-net examples/demo.ts
```

## 📝 API Reference

### Fetching

- `fetchCsvAsText(source: string | URL): Promise<string>` - Fetch CSV as a
  complete string
- `fetchCsvAsStream(source: string | URL): Promise<ReadableStream<Uint8Array>>` -
  Fetch CSV as a stream

### Parsing

- `parseCsv(csvContent: string, options?: ParseOptions): Row[]` - Parse a
  complete CSV string
- `parseCsvStream(stream: ReadableStream<Uint8Array>, options?: ParseOptions): AsyncGenerator<Row>` -
  Parse a CSV byte stream, yielding rows as they are parsed

### Types

- `Row` - Main data structure for OHLCV data
- `ParseOptions` - `{ skipHeader?: boolean; onSkipError?: SkipErrorCallback }`
- `SkipErrorCallback` - `(error, lineNumber, lineContent) => void`, called for
  each skipped line

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## 📄 License

MIT License - see the [LICENSE](LICENSE) file for details.

## 🔗 Links

- [JSR Package](https://jsr.io/@mso/ohlcv)
- [Source Code](https://github.com/Mario-SO/ohlcv-ts)
- [Data Repository](https://github.com/Mario-SO/ohlcv)

---

Built with ❤️ for the Deno community
