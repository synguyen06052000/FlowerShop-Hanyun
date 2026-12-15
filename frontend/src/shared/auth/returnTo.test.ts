import { safeReturnTo } from "./returnTo";

test.each([
  ["/tai-khoan", "/tai-khoan"],
  ["/mau-hoa?x=1", "/mau-hoa?x=1"],
  ["//evil.com", "/tai-khoan"],
  ["https://evil.com", "/tai-khoan"],
  ["/\\evil.com", "/tai-khoan"],
  ["javascript:alert(1)", "/tai-khoan"],
  ["", "/tai-khoan"],
  [null, "/tai-khoan"],
  [undefined, "/tai-khoan"],
])("safeReturnTo(%j) -> %s", (raw, expected) => expect(safeReturnTo(raw)).toBe(expected));

test("uses the given fallback", () => expect(safeReturnTo("//x", "/")).toBe("/"));
