export type Store<T> = {
  get(): T;
  set(value: T): void;
  subscribe(listener: () => void): () => void;
};

/**
 * Kho nhỏ bọc Web Storage, dùng được với useSyncExternalStore. Storage hỏng hoặc bị chặn
 * thì giá trị vẫn sống trong bộ nhớ của tab, không ném lỗi ra ngoài.
 */
export function createStore<T>(key: string, area: () => Storage, parse: (raw: unknown) => T): Store<T> {
  const listeners = new Set<() => void>();
  // Chuỗi trong Storage mà `value` ứng với; khác đi nghĩa là có người khác vừa ghi.
  let seen: string | null | undefined;
  let value: T;

  function read(): string | null {
    try {
      return area().getItem(key);
    } catch {
      return null;
    }
  }

  function decode(raw: string | null): T {
    try {
      return parse(raw === null ? undefined : JSON.parse(raw));
    } catch {
      return parse(undefined);
    }
  }

  const notify = () => listeners.forEach((listener) => listener());

  return {
    get() {
      const raw = read();
      if (raw !== seen) {
        seen = raw;
        value = decode(raw);
      }
      return value;
    },
    set(next) {
      value = next;
      try {
        const raw = JSON.stringify(next);
        area().setItem(key, raw);
        seen = raw;
      } catch {
        seen = read();
      }
      notify();
    },
    subscribe(listener) {
      listeners.add(listener);
      window.addEventListener("storage", listener);
      return () => {
        listeners.delete(listener);
        window.removeEventListener("storage", listener);
      };
    },
  };
}
