import { createStore } from "./storage";

const list = (raw: unknown): number[] => (Array.isArray(raw) ? (raw as number[]) : []);
const blocked = (): Storage => {
  throw new Error("blocked");
};

beforeEach(() => localStorage.clear());

test("corrupt stored JSON reads as empty", () => {
  localStorage.setItem("k", "{hỏng");
  expect(createStore("k", () => localStorage, list).get()).toEqual([]);
});

test("set persists, notifies and unsubscribe stops notifying", () => {
  const store = createStore("k", () => localStorage, list);
  const listener = vi.fn();
  const unsubscribe = store.subscribe(listener);
  store.set([1]);
  unsubscribe();
  store.set([2]);
  expect(listener).toHaveBeenCalledTimes(1);
  expect(localStorage.getItem("k")).toBe("[2]");
});

test("blocked storage keeps the value in memory without throwing", () => {
  const store = createStore("k", blocked, list);
  const listener = vi.fn();
  store.subscribe(listener);
  expect(() => store.set([1])).not.toThrow();
  expect(store.get()).toEqual([1]);
  expect(listener).toHaveBeenCalled();
});

test("a failed write (quota) still returns the new value", () => {
  localStorage.setItem("k", "[1]");
  const full = () =>
    ({
      getItem: (key: string) => localStorage.getItem(key),
      setItem: () => {
        throw new Error("quota");
      },
    }) as unknown as Storage;
  const store = createStore("k", full, list);
  store.set([2]);
  expect(store.get()).toEqual([2]);
});

test("unchanged data returns the same reference and outside changes are picked up", () => {
  const store = createStore("k", () => localStorage, list);
  localStorage.setItem("k", "[1]");
  const first = store.get();
  expect(store.get()).toBe(first);
  localStorage.setItem("k", "[3]");
  expect(store.get()).toEqual([3]);
});
