/**
 * Error types thrown by the library: parsing errors, date conversion errors,
 * and network fetch errors, all extending {@linkcode BaseError}.
 *
 * @module
 */

/**
 * Base error class for all library-specific errors.
 *
 * Provides consistent error handling with proper prototype chain setup
 * for instanceof checks to work correctly across different environments.
 */
export class BaseError extends Error {
  /**
   * Creates a new BaseError.
   *
   * @param message - Human-readable description of the error
   */
  constructor(message: string) {
    super(message);
    this.name = this.constructor.name;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Error describing a CSV line that could not be parsed as OHLCV data.
 *
 * Passed to the `onSkipError` callback of the parsing functions along with
 * the line number and raw line content.
 */
export class ParseError extends BaseError {}

/**
 * Base error class for all date-related operations.
 *
 * Used for errors in date parsing, validation, and conversion functions.
 */
export class DateError extends BaseError {}

/**
 * Error thrown when a date string is not in the expected YYYY-MM-DD format.
 *
 * @example
 * ```typescript
 * // These would throw InvalidDateFormatError:
 * yyyymmddToUnix("2023/01/01");  // Wrong separator
 * yyyymmddToUnix("23-01-01");    // Wrong year format
 * yyyymmddToUnix("2023-13-01");  // Invalid month
 * ```
 */
export class InvalidDateFormatError extends DateError {}

/**
 * Error thrown when attempting to parse a date before the Unix epoch (1970-01-01).
 *
 * Since Unix timestamps start at January 1, 1970, earlier dates cannot be represented.
 *
 * @example
 * ```typescript
 * // This would throw DateBeforeEpochError:
 * yyyymmddToUnix("1969-12-31");
 * ```
 */
export class DateBeforeEpochError extends DateError {}

/**
 * Base error class for all network fetch operations.
 *
 * Used when fetching CSV data from remote sources fails.
 */
export class FetchError extends BaseError {
  /** The underlying error that caused the fetch to fail */
  public override cause?: Error;
  /**
   * Creates a new FetchError.
   *
   * @param message - Human-readable description of the error
   * @param cause - The underlying error that caused the fetch to fail
   */
  constructor(message: string, cause?: Error) {
    super(message);
    if (cause) {
      this.cause = cause;
    }
  }
}

/**
 * Error thrown when an HTTP request fails with a specific status code.
 *
 * This provides detailed information about HTTP failures, including
 * status codes and status text for debugging network issues.
 *
 * @example
 * ```typescript
 * // Thrown when fetching returns 404:
 * new HttpError("Failed to fetch", 404, "Not Found")
 * ```
 */
export class HttpError extends FetchError {
  /** HTTP status code (e.g., 404, 500, 403) */
  public statusCode?: number;
  /** HTTP status text (e.g., "Not Found", "Internal Server Error") */
  public statusText?: string;
  /**
   * Creates a new HttpError.
   *
   * @param messagePrefix - Description prefix; status code and text are appended
   * @param statusCode - HTTP status code (e.g., 404, 500)
   * @param statusText - HTTP status text (e.g., "Not Found")
   */
  constructor(messagePrefix: string, statusCode?: number, statusText?: string) {
    const fullMessage = `${messagePrefix}${
      statusCode ? `: ${statusCode}` : ""
    }${statusText ? ` ${statusText}` : ""}`;
    super(fullMessage);
    this.statusCode = statusCode;
    this.statusText = statusText;
  }
}
