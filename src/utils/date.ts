/**
 * Utility functions, such as date conversion helpers.
 *
 * @example
 * ```typescript
 * import { yyyymmddToUnix } from "@mso/ohlcv/utils";
 *
 * const ts = yyyymmddToUnix("2023-01-01"); // 1672531200
 * ```
 *
 * @module
 */
import {
  DateBeforeEpochError,
  InvalidDateFormatError,
} from "../core/errors.ts";

const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/**
 * Days since 1970-01-01 for a civil date, using pure integer arithmetic
 * (Howard Hinnant's "days from civil" algorithm). Avoids allocating a Date
 * object, which matters in the CSV parsing hot path.
 */
function daysFromCivil(year: number, month: number, day: number): number {
  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const doy = Math.floor((153 * (month + (month > 2 ? -3 : 9)) + 2) / 5) +
    day - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

/** Parses digits at [start, end) of str, or returns NaN on any non-digit. */
function parseDigits(str: string, start: number, end: number): number {
  let value = 0;
  for (let i = start; i < end; i++) {
    const digit = str.charCodeAt(i) - 48;
    if (digit < 0 || digit > 9) return NaN;
    value = value * 10 + digit;
  }
  return value;
}

/**
 * Parses a date string in `YYYY-MM-DD` format (UTC) to seconds since Unix epoch.
 *
 * Converts a date string in ISO date format to a Unix timestamp (seconds since
 * January 1, 1970, 00:00:00 UTC). The input date is treated as UTC midnight.
 *
 * @param dateStr - Date string in YYYY-MM-DD format (e.g., "2023-01-01")
 * @returns Unix timestamp in seconds (not milliseconds)
 *
 * @throws {InvalidDateFormatError} When the date string format is invalid
 * @throws {DateBeforeEpochError} When the date is before 1970-01-01
 *
 * @example
 * ```typescript
 * import { yyyymmddToUnix } from "@mso/ohlcv/utils";
 *
 * const timestamp = yyyymmddToUnix("2023-01-01");
 * console.log(timestamp); // 1672531200
 *
 * const date = new Date(timestamp * 1000);
 * console.log(date.toISOString()); // "2023-01-01T00:00:00.000Z"
 * ```
 */
export function yyyymmddToUnix(dateStr: string): number {
  if (
    dateStr.length !== 10 ||
    dateStr.charCodeAt(4) !== 45 /* "-" */ ||
    dateStr.charCodeAt(7) !== 45
  ) {
    throw new InvalidDateFormatError(
      `Invalid date format: "${dateStr}". Expected YYYY-MM-DD.`,
    );
  }

  const year = parseDigits(dateStr, 0, 4);
  const month = parseDigits(dateStr, 5, 7);
  const day = parseDigits(dateStr, 8, 10);

  if (isNaN(year) || isNaN(month) || isNaN(day)) {
    throw new InvalidDateFormatError(
      `Non-numeric components in date: "${dateStr}".`,
    );
  }

  if (year < 1970) {
    throw new DateBeforeEpochError(
      `Date ${dateStr} is before Unix epoch (1970-01-01).`,
    );
  }

  const maxDay = month === 2 && isLeapYear(year)
    ? 29
    : DAYS_IN_MONTH[month - 1];
  if (month < 1 || month > 12 || day < 1 || day > maxDay) {
    throw new InvalidDateFormatError(
      `Invalid date components in "${dateStr}".`,
    );
  }

  return daysFromCivil(year, month, day) * 86400;
}
