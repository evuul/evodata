// Stores expiring client data in localStorage without blocking rendering on storage errors.

const browserStorage = () => typeof window === "undefined" ? null : window.localStorage;

export class PersistentCache {
  constructor(prefix = "cache_v1_", { storage = browserStorage, now = Date.now } = {}) {
    this.prefix = prefix;
    this.storage = storage;
    this.now = now;
  }

  key(key) { return `${this.prefix}${key}`; }

  get(key) {
    try {
      const storage = this.storage();
      const raw = storage?.getItem(this.key(key));
      if (!raw) return null;
      const { value, exp } = JSON.parse(raw);
      if (exp && this.now() > exp) {
        storage.removeItem(this.key(key));
        return null;
      }
      return value;
    } catch {
      return null;
    }
  }

  set(key, value, ttlMs) {
    try {
      const storage = this.storage();
      if (!storage) return;
      const exp = ttlMs ? this.now() + ttlMs : undefined;
      storage.setItem(this.key(key), JSON.stringify({ value, exp }));
    } catch {
      // Storage may be disabled or full.
    }
  }

  cleanup() {
    try {
      const storage = this.storage();
      if (!storage) return;
      const keys = [];
      for (let index = 0; index < storage.length; index += 1) {
        const key = storage.key(index);
        if (key?.startsWith(this.prefix)) keys.push(key);
      }
      for (const key of keys) {
        const raw = storage.getItem(key);
        try {
          const { exp } = JSON.parse(raw);
          if (exp && this.now() > exp) storage.removeItem(key);
        } catch {
          storage.removeItem(key);
        }
      }
    } catch {
      // Cache cleanup is best effort.
    }
  }
}
