// Run with: deno run --allow-net examples/demo.ts
import {
  DataSource,
  fetchCsvAsStream,
  fetchCsvAsText,
  parseCsv,
  parseCsvStream,
  type Row,
} from "../mod.ts";

// 1. Fetch as text, parse the whole string
const btcText = await fetchCsvAsText(DataSource.BTC_CSV);
const rows = parseCsv(btcText, {
  onSkipError: (error, lineNumber) =>
    console.warn(`Skipped line ${lineNumber}: ${error.message}`),
});
console.log(`parseCsv: ${rows.length} BTC rows. First:`, rows[0]);

// 2. Fetch as stream, parse incrementally
const stream = await fetchCsvAsStream(DataSource.SP500_CSV);
let count = 0;
let last: Row | undefined;
for await (const row of parseCsvStream(stream)) {
  count++;
  last = row;
}
console.log(`parseCsvStream: ${count} SP500 rows. Last:`, last);
