export const FILTER_CONFLICT_MESSAGE =
  "Same values can't be accepted in Include and Exclude.";

export function getIncludeExcludeDuplicates(
  includeValue: unknown,
  excludeValue: unknown
): string[] {
  const includedValues = String(includeValue ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  const excluded = new Set(
    String(excludeValue ?? "")
      .split(",")
      .map((value) => value.trim().toLocaleLowerCase())
      .filter(Boolean)
  );

  return includedValues.filter((value) =>
    excluded.has(value.toLocaleLowerCase())
  );
}
