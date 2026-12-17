// Confirms that series writes and daily aggregates share the configured local Redis store.

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { createClient } from "redis";
import { spawnSync } from "node:child_process";
import { stockholmYMDFromTs } from "./csMeasurements.js";

const url = process.env.LOBBY_DAILY_TEST_REDIS_URL;

test("stored readings survive a fresh process and retain their daily aggregate", { skip: !url }, async t => {
  assert.ok(["localhost", "127.0.0.1"].includes(new URL(url).hostname));
  const client = createClient({ url });
  await client.connect();
  const slug = "test-" + randomUUID();
  const now = Date.now();
  const day = stockholmYMDFromTs(now);
  const seriesKey = "cs:" + slug + ":samples";
  const dailyKey = "cs:daily:" + slug + ":" + day;
  t.after(async () => {
    await client.del([seriesKey, dailyKey]);
    await client.quit();
  });

  // Use independent processes so the second read cannot be served by the writer's memory cache.
  function runInStore(code) {
    const moduleUrl = new URL("./csStore.js", import.meta.url).href;
    const script = `
      import assert from "node:assert/strict";
      import * as store from ${JSON.stringify(moduleUrl)};
      const { TEST_SLUG: slug, TEST_DAY: day, TEST_TIME: timestamp } = process.env;
      ${code}
      process.exit(0);
    `;
    const result = spawnSync(process.execPath, ["--input-type=module", "--eval", script], {
      env: {
        ...process.env, LOCAL_REDIS_URL: url, KV_REST_API_URL: "", KV_REST_API_TOKEN: "",
        TEST_SLUG: slug, TEST_DAY: day, TEST_TIME: new Date(now).toISOString(),
      },
      timeout: 10000, encoding: "utf8",
    });
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stderr);
  }

  runInStore(`
    const [a, b] = await Promise.all([store.getKv(), store.getKv()]);
    assert.ok(a && a === b);
    await assert.rejects(store.saveSample(slug, timestamp, -1), /Bad value/);
    await store.saveSample(slug, timestamp, 25);
    await store.saveSample(slug, timestamp, 30);
  `);
  assert.equal(await client.lLen(seriesKey), 2);
  assert.equal(await client.hGet(dailyKey, "sum"), "55");
  runInStore(`
    const rows = await store.getSeries(slug, 1);
    assert.equal(rows.length, 2);
    assert.equal((await store.getLatestSample(slug)).value, 30);
    const aggregate = (await store.getDailyAggregates([slug], 1)).get(slug).get(day);
    assert.equal(aggregate.max, 30);
    assert.equal(aggregate.count, 2);
  `);
});
