import { Transform } from 'class-transformer';

/**
 * Trims string inputs for human-readable fields before validation runs.
 * Non-string values are left untouched so @IsString() can reject them cleanly.
 */
export function TrimString(): PropertyDecorator {
  return Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  );
}

/**
 * Normalizes email addresses (trimmed and lowercased) for consistent lookup and uniqueness.
 */
export function NormalizeEmail(): PropertyDecorator {
  return Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  );
}

/**
 * Strictly parses integer query/filter strings (rejects fractions, signs, or non-digits).
 */
export function TransformStrictInt(): PropertyDecorator {
  return Transform(({ value }) => {
    if (value === undefined || value === null) {
      return undefined;
    }
    if (typeof value === 'number') {
      return Number.isInteger(value) ? value : NaN;
    }
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (/^-?\d+$/.test(trimmed)) {
        return Number(trimmed);
      }
      return NaN;
    }
    return NaN;
  });
}
