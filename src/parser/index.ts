/**
 * CSV parsers for OHLCV data.
 *
 * Provides four parsing strategies: simple string splitting, a state machine
 * over a full string, a streaming state machine, and an optimized streaming
 * parser for maximum throughput.
 *
 * @example
 * ```typescript
 * import { parseWithSimpleSplit } from "@mso/ohlcv/parser";
 *
 * const rows = parseWithSimpleSplit(csvData);
 * ```
 *
 * @module
 */
export { parseWithSimpleSplit } from "./simple_split.ts";
export { parseFullStringWithStateMachine } from "./state_machine_full_string.ts";
export { parseStreamWithStateMachine } from "./stream_state_machine.ts";
export { parseStreamOptimizedOhlcv } from "./stream_optimized_ohlcv.ts";

export type { RowCallback, SkipErrorCallback } from "./common.ts";
