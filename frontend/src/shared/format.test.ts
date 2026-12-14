import { formatVnd, normalizeSearch } from "./format";

test.each([
  [480000, "480.000đ"],
  [1250000, "1.250.000đ"],
  [0, "0đ"],
])("formatVnd(%d) -> %s", (amount, text) => {
  expect(formatVnd(amount)).toBe(text);
});

test("normalizeSearch ignores case, Vietnamese accents and đ", () => {
  expect(normalizeSearch("  Bó Hồng Đỏ ")).toBe("bo hong do");
});
