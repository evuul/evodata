// Adapts the local Redis client to the commands used by casino-score storage.

export function createLocalRedisAdapter(client) {
  return {
    async get(key) { return client.get(key); },
    async set(key, value, options = {}) {
      if (options && typeof options === "object" && Number.isFinite(Number(options.ex))) {
        return client.set(key, value, { EX: Math.max(1, Math.round(Number(options.ex))) });
      }
      return client.set(key, value);
    },
    async del(key) { return client.del(key); },
    async lpush(key, value) { return client.lPush(key, value); },
    async ltrim(key, start, stop) { return client.lTrim(key, start, stop); },
    async lrange(key, start, stop) { return client.lRange(key, start, stop); },
    async lindex(key, index) { return client.lIndex(key, index); },
    async hgetall(key) { return client.hGetAll(key); },
    async hset(key, value) {
      return value && typeof value === "object" && !Array.isArray(value)
        ? client.hSet(key, value)
        : 0;
    },
    async hincrby(key, field, increment) { return client.hIncrBy(key, field, increment); },
    createScript(script) {
      return { async eval(keys, args) { return client.eval(script, { keys, arguments: args }); } };
    },
    pipeline() {
      const multi = client.multi();
      return {
        lrange(key, start, stop) { multi.lRange(key, start, stop); return this; },
        hgetall(key) { multi.hGetAll(key); return this; },
        hincrby(key, field, increment) { multi.hIncrBy(key, field, increment); return this; },
        hset(key, value) {
          if (value && typeof value === "object" && !Array.isArray(value)) multi.hSet(key, value);
          return this;
        },
        del(key) { multi.del(key); return this; },
        async exec() { return multi.exec(); },
      };
    },
  };
}
