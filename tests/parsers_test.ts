import { assertEquals } from "@std/assert";
import type { Row } from "../src/core/row.ts";
import { parseWithSimpleSplit } from "../src/parser/simple_split.ts";
import { parseFullStringWithStateMachine } from "../src/parser/state_machine_full_string.ts";
import { parseStreamWithStateMachine } from "../src/parser/stream_state_machine.ts";
import { parseStreamOptimizedOhlcv } from "../src/parser/stream_optimized_ohlcv.ts";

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

async function collectStreamRows(
  parse: (
    stream: ReadableStream<Uint8Array>,
    onRow: (row: Row) => void,
  ) => Promise<number>,
  data: string,
  chunkSize: number,
): Promise<{ rows: Row[]; total: number }> {
  const rows: Row[] = [];
  const total = await parse(
    streamFromString(data, chunkSize),
    (row) => rows.push(row),
  );
  return { rows, total };
}

Deno.test("parseWithSimpleSplit parses valid rows and skips malformed ones", () => {
  assertEquals(parseWithSimpleSplit(CSV_FIXTURE), EXPECTED_ROWS);
});

Deno.test("parseWithSimpleSplit reports skipped lines via onSkipError", () => {
  const skipped: number[] = [];
  parseWithSimpleSplit(CSV_FIXTURE, true, (_error, lineNumber) => {
    skipped.push(lineNumber);
  });
  // bad field count (4), invalid open (5), invalid date (6), all zeros (7)
  assertEquals(skipped, [4, 5, 6, 7]);
});

Deno.test("parseFullStringWithStateMachine parses valid rows and skips malformed ones", () => {
  assertEquals(parseFullStringWithStateMachine(CSV_FIXTURE), EXPECTED_ROWS);
});

Deno.test("parseStreamWithStateMachine parses across chunk boundaries", async () => {
  // Chunk size of 7 forces lines and even UTF-8 sequences to span chunks.
  const { rows, total } = await collectStreamRows(
    (stream, onRow) => parseStreamWithStateMachine(stream, onRow),
    CSV_FIXTURE,
    7,
  );
  assertEquals(rows, EXPECTED_ROWS);
  assertEquals(total, EXPECTED_ROWS.length);
});

Deno.test("parseStreamOptimizedOhlcv parses across chunk boundaries", async () => {
  const { rows, total } = await collectStreamRows(
    (stream, onRow) => parseStreamOptimizedOhlcv(stream, onRow),
    CSV_FIXTURE,
    7,
  );
  assertEquals(rows, EXPECTED_ROWS);
  assertEquals(total, EXPECTED_ROWS.length);
});

Deno.test("all parsers handle CRLF line endings", async () => {
  const crlf = CSV_FIXTURE.replaceAll("\n", "\r\n");
  assertEquals(parseWithSimpleSplit(crlf), EXPECTED_ROWS);
  assertEquals(parseFullStringWithStateMachine(crlf), EXPECTED_ROWS);
  const sm = await collectStreamRows(
    (stream, onRow) => parseStreamWithStateMachine(stream, onRow),
    crlf,
    16,
  );
  assertEquals(sm.rows, EXPECTED_ROWS);
  const opt = await collectStreamRows(
    (stream, onRow) => parseStreamOptimizedOhlcv(stream, onRow),
    crlf,
    16,
  );
  assertEquals(opt.rows, EXPECTED_ROWS);
});

Deno.test("all parsers handle a missing trailing newline", async () => {
  const noTrailing = CSV_FIXTURE.trimEnd();
  assertEquals(parseWithSimpleSplit(noTrailing), EXPECTED_ROWS);
  assertEquals(parseFullStringWithStateMachine(noTrailing), EXPECTED_ROWS);
  const sm = await collectStreamRows(
    (stream, onRow) => parseStreamWithStateMachine(stream, onRow),
    noTrailing,
    16,
  );
  assertEquals(sm.rows, EXPECTED_ROWS);
  const opt = await collectStreamRows(
    (stream, onRow) => parseStreamOptimizedOhlcv(stream, onRow),
    noTrailing,
    16,
  );
  assertEquals(opt.rows, EXPECTED_ROWS);
});

Deno.test("parseWithSimpleSplit keeps the first line when skipHeader is false", () => {
  const noHeader = "2023-01-01,100.5,102.75,99.25,101.8,1500000\n";
  assertEquals(parseWithSimpleSplit(noHeader, false), [EXPECTED_ROWS[0]]);
});

Deno.test("parsers return no rows for empty input", async () => {
  assertEquals(parseWithSimpleSplit(""), []);
  assertEquals(parseFullStringWithStateMachine(""), []);
  const opt = await collectStreamRows(
    (stream, onRow) => parseStreamOptimizedOhlcv(stream, onRow),
    "",
    16,
  );
  assertEquals(opt.rows, []);
});
