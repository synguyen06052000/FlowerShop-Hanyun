import { act, renderHook } from "@testing-library/react";
import { getGuestFavorites } from "./guestFavorites";
import { useFavorites } from "./useFavorites";

afterEach(() => vi.restoreAllMocks());

test("toggle saves in the guest favorites format", () => {
  const { result } = renderHook(() => useFavorites());
  act(() => result.current.toggle("a"));
  expect(result.current.ids).toEqual(["a"]);
  expect(getGuestFavorites()).toEqual(["a"]);
  act(() => result.current.toggle("a"));
  expect(getGuestFavorites()).toEqual([]);
});

test("still toggles both ways when storage is blocked", () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("blocked");
  });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("blocked");
  });
  const { result } = renderHook(() => useFavorites());
  act(() => result.current.toggle("b"));
  expect(result.current.ids).toEqual(["b"]);
  act(() => result.current.toggle("b"));
  expect(result.current.ids).toEqual([]);
});
