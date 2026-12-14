import {
  GUEST_FAVORITES_KEY,
  getGuestFavorites,
  isGuestFavorite,
  mergeGuestFavorites,
  toggleGuestFavorite,
} from "./guestFavorites";

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

test("toggle adds then removes", () => {
  expect(toggleGuestFavorite("p1")).toEqual(["p1"]);
  expect(isGuestFavorite("p1")).toBe(true);
  expect(toggleGuestFavorite("p1")).toEqual([]);
  expect(isGuestFavorite("p1")).toBe(false);
});

test("corrupted JSON reads as empty", () => {
  localStorage.setItem(GUEST_FAVORITES_KEY, "{oops");
  expect(getGuestFavorites()).toEqual([]);
});

test("non-array JSON reads as empty", () => {
  localStorage.setItem(GUEST_FAVORITES_KEY, '{"a":1}');
  expect(getGuestFavorites()).toEqual([]);
});

test("array entries that are not strings are dropped", () => {
  localStorage.setItem(GUEST_FAVORITES_KEY, '["p1",2,null]');
  expect(getGuestFavorites()).toEqual(["p1"]);
});

test("blocked storage reads as empty", () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("SecurityError");
  });
  expect(getGuestFavorites()).toEqual([]);
});

test("storage write failure does not throw", () => {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("QuotaExceeded");
  });
  expect(toggleGuestFavorite("p1")).toEqual(["p1"]);
});

test("merge sends ids then clears", async () => {
  toggleGuestFavorite("p1");
  toggleGuestFavorite("p2");
  const send = vi.fn().mockResolvedValue(undefined);
  await mergeGuestFavorites(send);
  expect(send).toHaveBeenCalledWith(["p1", "p2"]);
  expect(getGuestFavorites()).toEqual([]);
});

test("merge failure keeps ids", async () => {
  toggleGuestFavorite("p1");
  await expect(mergeGuestFavorites(vi.fn().mockRejectedValue(new Error("x")))).rejects.toThrow();
  expect(getGuestFavorites()).toEqual(["p1"]);
});

test("merge keeps a favorite added while sending", async () => {
  toggleGuestFavorite("p1");
  await mergeGuestFavorites(async () => {
    toggleGuestFavorite("p2");
  });
  expect(getGuestFavorites()).toEqual(["p2"]);
});

test("merge with empty list does not call send", async () => {
  const send = vi.fn();
  await mergeGuestFavorites(send);
  expect(send).not.toHaveBeenCalled();
});
