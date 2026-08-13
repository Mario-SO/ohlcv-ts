/**
 * CSV parsing for OHLCV data.
 *
 * Provides {@linkcode parseCsv} for parsing a full CSV string and
 * {@linkcode parseCsvStream} for memory-efficient parsing of a byte stream.
 * Both use the same optimized line parser (manual comma scanning, no regex).
 *
 * When `skipHeader` is enabled (the default), columns are located by header
 * name, so files with extra columns (e.g. Yahoo Finance's `Adj Close`) or
 * reordered columns parse correctly. Without a recognizable header, the
 * standard `Date,Open,High,Low,Close,Volume` layout is assumed.
 *
 * @example
 * ```typescript
 * import { parseCsv } from "@mso/ohlcv/parser";
 *
 * const rows = parseCsv(csvData);
 * ```
 *
 * @module
 */
import type { Row } from "../core/row.ts";
import { ParseError } from "../core/errors.ts";
import { yyyymmddToUnix } from "../utils/date.ts";

/**
 * Callback invoked when a line fails to parse and is skipped.
 *
 * @param error - The error describing why the line was skipped
 * @param lineNumber - The line number (1-indexed) in the input
 * @param lineContent - The raw content of the skipped line
 *
 * @example
 * ```typescript
 * const onSkipError: SkipErrorCallback = (error, lineNumber, lineContent) => {
 *   console.warn(`Skipped line ${lineNumber}: ${error.message}`);
 * };
 * ```
 */
export type SkipErrorCallback = (
  error: Error,
  lineNumber: number,
  lineContent: string,
) => void;

/**
 * Options accepted by {@linkcode parseCsv} and {@linkcode parseCsvStream}.
 */
export interface ParseOptions {
  /**
   * Skip the first non-empty line (header row) and use it to locate the
   * Date/Open/High/Low/Close/Volume columns by name. Defaults to true.
   * When false, the standard 6-column layout is assumed.
   */
  skipHeader?: boolean;
  /** Invoked for each line that fails to parse. Skipped lines never throw. */
  onSkipError?: SkipErrorCallback;
}

/** Column indices for each OHLCV field, plus the total column count. */
interface ColumnMap {
  count: number;
  date: number;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
}

const DEFAULT_COLUMNS: ColumnMap = {
  count: 6,
  date: 0,
  o: 1,
  h: 2,
  l: 3,
  c: 4,
  v: 5,
};

/**
 * Builds a column map from a header line, or returns null when the required
 * column names cannot all be found (in which case the caller falls back to
 * the standard 6-column layout).
 */
function columnsFromHeader(header: string): ColumnMap | null {
  const names = header.split(",").map((name) => name.trim().toLowerCase());
  const date = names.findIndex((n) =>
    n === "date" || n === "time" || n === "timestamp" || n === "datetime"
  );
  const o = names.indexOf("open");
  const h = names.indexOf("high");
  const l = names.indexOf("low");
  const c = names.indexOf("close");
  const v = names.findIndex((n) => n === "volume" || n === "vol");
  if (date < 0 || o < 0 || h < 0 || l < 0 || c < 0 || v < 0) return null;
  return { count: names.length, date, o, h, l, c, v };
}

/** Extracts field `idx` from a line given its comma positions. */
function fieldAt(line: string, commas: number[], idx: number): string {
  const start = idx === 0 ? 0 : commas[idx - 1] + 1;
  const end = idx === commas.length ? line.length : commas[idx];
  return line.substring(start, end);
}

/**
 * Parses one CSV line into a Row using the given column map.
 *
 * Returns a string describing the problem when the line cannot be parsed.
 * The `commas` scratch array (length `columns.count - 1`) is reused across
 * calls to avoid a per-line allocation.
 */
function parseLine(
  line: string,
  columns: ColumnMap,
  commas: number[],
): Row | string {
  let n = 0;
  for (let i = 0; i < line.length; ++i) {
    if (line.charCodeAt(i) === 44 /* "," */) {
      if (n === commas.length) {
        return `expected ${columns.count} fields, got more`;
      }
      commas[n++] = i;
    }
  }
  if (n !== commas.length) {
    return `expected ${columns.count} fields, got ${n + 1}`;
  }

  let ts: number;
  try {
    ts = yyyymmddToUnix(fieldAt(line, commas, columns.date).trim());
  } catch (e) {
    return `invalid date: ${(e as Error).message}`;
  }
  const o = +fieldAt(line, commas, columns.o);
  if (isNaN(o)) return "invalid open value";
  const h = +fieldAt(line, commas, columns.h);
  if (isNaN(h)) return "invalid high value";
  const l = +fieldAt(line, commas, columns.l);
  if (isNaN(l)) return "invalid low value";
  const c = +fieldAt(line, commas, columns.c);
  if (isNaN(c)) return "invalid close value";
  const v = +fieldAt(line, commas, columns.v);
  if (isNaN(v)) return "invalid volume value";

  // Reject all-zero placeholder rows (missing data in the source files)
  if (o === 0 && h === 0 && l === 0 && c === 0 && v === 0) {
    return "all-zero placeholder row";
  }

  return { ts, o, h, l, c, v };
}

/**
 * Parses a complete CSV string of OHLCV data.
 *
 * Columns are located by header name when a header is present (see
 * {@linkcode ParseOptions.skipHeader}), so extra or reordered columns are
 * handled. Lines that fail to parse are skipped, not thrown; provide
 * `options.onSkipError` to be notified about each skipped line and why.
 *
 * @param csvContent - The complete CSV content as a string
 * @param options - Parsing options (header handling, skip-error callback)
 * @returns Array of parsed Row objects
 *
 * @example
 * ```typescript
 * import { DataSource, fetchCsvAsText, parseCsv } from "@mso/ohlcv";
 *
 * const csvData = await fetchCsvAsText(DataSource.BTC_CSV);
 * const rows = parseCsv(csvData, {
 *   onSkipError: (error, lineNumber) =>
 *     console.warn(`Skipped line ${lineNumber}: ${error.message}`),
 * });
 * console.log(`Parsed ${rows.length} rows`);
 * ```
 */
export function parseCsv(
  csvContent: string,
  options: ParseOptions = {},
): Row[] {
  const { skipHeader = true, onSkipError } = options;
  const rows: Row[] = [];
  const lines = csvContent.split("\n");
  let columns = DEFAULT_COLUMNS;
  let commas = new Array<number>(columns.count - 1).fill(0);
  let headerPending = skipHeader;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line.length === 0) continue;
    if (headerPending) {
      headerPending = false;
      const mapped = columnsFromHeader(line);
      if (mapped) {
        columns = mapped;
        commas = new Array<number>(columns.count - 1).fill(0);
      }
      continue;
    }
    const result = parseLine(line, columns, commas);
    if (typeof result === "string") {
      onSkipError?.(new ParseError(result), i + 1, line);
    } else {
      rows.push(result);
    }
  }
  return rows;
}

/**
 * Parses a stream of CSV bytes into OHLCV rows, yielding rows as they are
 * parsed.
 *
 * Memory-efficient for large files: only one chunk is held in memory at a
 * time. Columns are located by header name when a header is present (see
 * {@linkcode ParseOptions.skipHeader}). Lines that fail to parse are skipped,
 * not thrown; provide `options.onSkipError` to be notified about them.
 *
 * @param stream - ReadableStream of CSV data as Uint8Array chunks
 * @param options - Parsing options (header handling, skip-error callback)
 * @returns Async iterable of parsed Row objects
 *
 * @example
 * ```typescript
 * import { DataSource, fetchCsvAsStream, parseCsvStream } from "@mso/ohlcv";
 *
 * const stream = await fetchCsvAsStream(DataSource.SP500_CSV);
 * for await (const row of parseCsvStream(stream)) {
 *   console.log(`Close: ${row.c}`);
 * }
 * ```
 */
export async function* parseCsvStream(
  stream: ReadableStream<Uint8Array>,
  options: ParseOptions = {},
): AsyncGenerator<Row, void, undefined> {
  const { skipHeader = true, onSkipError } = options;
  const decoder = new TextDecoder();
  let buffer = "";
  let lineNumber = 0;
  let columns = DEFAULT_COLUMNS;
  let commas = new Array<number>(columns.count - 1).fill(0);
  let headerPending = skipHeader;

  const handleLine = (line: string): Row | null => {
    lineNumber++;
    if (line.length === 0) return null;
    if (headerPending) {
      headerPending = false;
      const mapped = columnsFromHeader(line);
      if (mapped) {
        columns = mapped;
        commas = new Array<number>(columns.count - 1).fill(0);
      }
      return null;
    }
    const result = parseLine(line, columns, commas);
    if (typeof result === "string") {
      onSkipError?.(new ParseError(result), lineNumber, line);
      return null;
    }
    return result;
  };

  for await (const chunk of stream) {
    buffer += decoder.decode(chunk, { stream: true });
    let newlineIndex;
    while ((newlineIndex = buffer.indexOf("\n")) >= 0) {
      const line = buffer.substring(0, newlineIndex).trim();
      buffer = buffer.substring(newlineIndex + 1);
      const row = handleLine(line);
      if (row) yield row;
    }
  }

  buffer += decoder.decode();
  const lastLine = buffer.trim();
  if (lastLine.length > 0) {
    const row = handleLine(lastLine);
    if (row) yield row;
  }
}
