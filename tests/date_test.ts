import { assertEquals, assertThrows } from "@std/assert";
import { yyyymmddToUnix } from "../src/utils/date.ts";
import {
  DateBeforeEpochError,
  InvalidDateFormatError,
} from "../src/core/errors.ts";

Deno.test("yyyymmddToUnix converts valid dates to UTC timestamps", () => {
  assertEquals(yyyymmddToUnix("1970-01-01"), 0);
  assertEquals(yyyymmddToUnix("2023-01-01"), 1672531200);
  assertEquals(yyyymmddToUnix("2024-02-29"), 1709164800); // leap day
});

Deno.test("yyyymmddToUnix rejects malformed strings", () => {
  assertThrows(() => yyyymmddToUnix("2023/01/01"), InvalidDateFormatError);
  assertThrows(() => yyyymmddToUnix("23-01-01"), InvalidDateFormatError);
  assertThrows(() => yyyymmddToUnix("not-a-date"), InvalidDateFormatError);
  assertThrows(() => yyyymmddToUnix(""), InvalidDateFormatError);
});

Deno.test("yyyymmddToUnix rejects invalid calendar dates", () => {
  assertThrows(() => yyyymmddToUnix("2023-13-01"), InvalidDateFormatError);
  assertThrows(() => yyyymmddToUnix("2023-02-30"), InvalidDateFormatError);
  assertThrows(() => yyyymmddToUnix("2023-00-10"), InvalidDateFormatError);
});

Deno.test("yyyymmddToUnix rejects dates before the Unix epoch", () => {
  assertThrows(() => yyyymmddToUnix("1969-12-31"), DateBeforeEpochError);
});
