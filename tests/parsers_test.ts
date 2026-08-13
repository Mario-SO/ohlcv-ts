import { assertEquals, assertMatch } from "@std/assert";
import type { Row } from "../src/core/row.ts";
import { parseCsv, parseCsvStream } from "../src/parser/parse.ts";

// Fixture with a header, valid rows, and one of each malformed-line kind:
// wrong field count, non-numeric price, invalid date, all-zero values, blank.
const CSV_FIXTURE = `Date,Open,High,Low,Close,Volume
2023-01-01,100.5,102.75,99.25,101.8,1500000
2023-01-02,101.8,103.2,100.9,102.45,1750000
bad line without commas
2023-01-03,notanumber,104.1,101.5,103.75,1600000
2023-99-01,100,101,99,100,1000
2023-01-04,0,0,0,0,0

2023-01-05,104.2,106.5,103.9,105.85,1900000
`;

const EXPECTED_ROWS: Row[] = [
  { ts: 1672531200, o: 100.5, h: 102.75, l: 99.25, c: 101.8, v: 1500000 },
  { ts: 1672617600, o: 101.8, h: 103.2, l: 100.9, c: 102.45, v: 1750000 },
  { ts: 1672876800, o: 104.2, h: 106.5, l: 103.9, c: 105.85, v: 1900000 },
];

function streamFromString(
  data: string,
  chunkSize: number,
): ReadableStream<Uint8Array> {
  const bytes = new TextEncoder().encode(data);
  return new ReadableStream({
    start(controller) {
      for (let i = 0; i < bytes.length; i += chunkSize) {
        controller.enqueue(bytes.slice(i, i + chunkSize));
      }
      controller.close();
    },
  });
}

async function collectStream(
  data: string,
  chunkSize: number,
  options?: Parameters<typeof parseCsvStream>[1],
): Promise<Row[]> {
  const rows: Row[] = [];
  for await (
    const row of parseCsvStream(streamFromString(data, chunkSize), options)
  ) {
    rows.push(row);
  }
  return rows;
}

Deno.test("parseCsv parses valid rows and skips malformed ones", () => {
  assertEquals(parseCsv(CSV_FIXTURE), EXPECTED_ROWS);
});

Deno.test("parseCsv reports skipped lines via onSkipError", () => {
  const skipped: number[] = [];
  parseCsv(CSV_FIXTURE, {
    onSkipError: (_error, lineNumber) => skipped.push(lineNumber),
  });
  // bad field count (4), invalid open (5), invalid date (6), all zeros (7)
  assertEquals(skipped, [4, 5, 6, 7]);
});

Deno.test("parseCsvStream parses across chunk boundaries", async () => {
  // Chunk size of 7 forces lines and even UTF-8 sequences to span chunks.
  assertEquals(await collectStream(CSV_FIXTURE, 7), EXPECTED_ROWS);
});

Deno.test("parseCsvStream reports skipped lines via onSkipError", async () => {
  const skipped: number[] = [];
  await collectStream(CSV_FIXTURE, 16, {
    onSkipError: (_error, lineNumber) => skipped.push(lineNumber),
  });
  assertEquals(skipped, [4, 5, 6, 7]);
});

Deno.test("both parsers handle CRLF line endings", async () => {
  const crlf = CSV_FIXTURE.replaceAll("\n", "\r\n");
  assertEquals(parseCsv(crlf), EXPECTED_ROWS);
  assertEquals(await collectStream(crlf, 16), EXPECTED_ROWS);
});

Deno.test("both parsers handle a missing trailing newline", async () => {
  const noTrailing = CSV_FIXTURE.trimEnd();
  assertEquals(parseCsv(noTrailing), EXPECTED_ROWS);
  assertEquals(await collectStream(noTrailing, 16), EXPECTED_ROWS);
});

Deno.test("skipHeader: false keeps the first line", async () => {
  const noHeader = "2023-01-01,100.5,102.75,99.25,101.8,1500000\n";
  assertEquals(parseCsv(noHeader, { skipHeader: false }), [EXPECTED_ROWS[0]]);
  assertEquals(await collectStream(noHeader, 16, { skipHeader: false }), [
    EXPECTED_ROWS[0],
  ]);
});

Deno.test("both parsers return no rows for empty input", async () => {
  assertEquals(parseCsv(""), []);
  assertEquals(await collectStream("", 16), []);
});

Deno.test("skip reasons name the failing field", () => {
  const messages: string[] = [];
  parseCsv(CSV_FIXTURE, {
    onSkipError: (error) => messages.push(error.message),
  });
  assertMatch(messages[0], /expected 6 fields, got 1/); // bad line
  assertMatch(messages[1], /open/); // notanumber
  assertMatch(messages[2], /date/); // 2023-99-01
  assertMatch(messages[3], /zero/); // all-zero row
});

Deno.test("Yahoo Finance format (7 columns with Adj Close) is header-mapped", async () => {
  const yahoo = "Date,Open,High,Low,Close,Adj Close,Volume\n" +
    "2023-01-01,100.5,102.75,99.25,101.8,100.9,1500000\n" +
    "2023-01-02,101.8,103.2,100.9,102.45,101.2,1750000\n";
  const expected = EXPECTED_ROWS.slice(0, 2);
  assertEquals(parseCsv(yahoo), expected);
  assertEquals(await collectStream(yahoo, 16), expected);
});

Deno.test("reordered columns are header-mapped", () => {
  const reordered = "Volume,Close,Date,Low,High,Open\n" +
    "1500000,101.8,2023-01-01,99.25,102.75,100.5\n";
  assertEquals(parseCsv(reordered), [EXPECTED_ROWS[0]]);
});

Deno.test("without a recognizable header, extra fields are skipped", () => {
  const extra = "2023-01-01,100.5,102.75,99.25,101.8,1500000,extra\n";
  const messages: string[] = [];
  const rows = parseCsv(extra, {
    skipHeader: false,
    onSkipError: (error) => messages.push(error.message),
  });
  assertEquals(rows, []);
  assertMatch(messages[0], /expected 6 fields, got more/);
});
