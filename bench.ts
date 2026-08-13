// Run with: deno bench bench.ts
import { parseCsv, parseCsvStream } from "./mod.ts";

const SAMPLE_CSV_DATA = `Date,Open,High,Low,Close,Volume
2023-01-01,100.50,102.75,99.25,101.80,1500000
2023-01-02,101.80,103.20,100.90,102.45,1750000
2023-01-03,102.45,104.10,101.50,103.75,1600000
2023-01-04,103.75,105.30,102.80,104.20,1800000
2023-01-05,104.20,106.50,103.90,105.85,1900000
`.repeat(1000);

function createStreamFromString(data: string): ReadableStream<Uint8Array> {
  const bytes = new TextEncoder().encode(data);
  const chunkSize = 1024;
  return new ReadableStream({
    start(controller) {
      for (let i = 0; i < bytes.length; i += chunkSize) {
        controller.enqueue(bytes.slice(i, i + chunkSize));
      }
      controller.close();
    },
  });
}

Deno.bench("parseCsv", () => {
  const rows = parseCsv(SAMPLE_CSV_DATA);
  if (rows.length === 0) throw new Error("No rows parsed");
});

Deno.bench("parseCsvStream", async () => {
  let count = 0;
  for await (
    const _row of parseCsvStream(createStreamFromString(SAMPLE_CSV_DATA))
  ) {
    count++;
  }
  if (count === 0) throw new Error("No rows parsed");
});
