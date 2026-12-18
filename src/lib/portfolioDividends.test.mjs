// Guards dividend eligibility, transaction order and manual overrides.
import test from "node:test";
import assert from "node:assert/strict";
import { dividendsFromLots, dividendsFromTransactions, resolveDividendMode, resolveDividendTotal } from "./portfolioDividends.js";

const history = [
  { exDate: "2025-03-10", dividendPerShare: 4 },
  { exDate: "2024-03-11", dividendPerShare: 2 },
];

test("lot estimates include only shares purchased before each ex-date", () => {
  const lots = [{ date: "2024-01-10", shares: 10 }, { date: "2024-03-11", shares: 2 }];
  assert.equal(dividendsFromLots({ lots }, history), 68);
  assert.equal(dividendsFromLots({ shares: 10, acquisitionDate: "2024-01-10" }, history), 60);
  assert.equal(dividendsFromLots({ shares: 10 }, history), null);
  assert.equal(dividendsFromLots({ lots }, []), null);
});

test("sales on the ex-date affect the next payment only", () => {
  const transactions = [
    { type: "sell", date: "2024-03-11", shares: 5 },
    { type: "buy", date: "2024-01-10", shares: 10 },
    { type: "other", date: "2024-01-10", shares: 100 },
  ];
  assert.deepEqual(dividendsFromTransactions(transactions, history), {
    total: 40, counted: 2, firstIncludedExDate: "2024-03-11", lastIncludedExDate: "2025-03-10",
  });
  assert.equal(dividendsFromTransactions([], history), null);
});

test("explicit zero takes precedence over estimates but missing values do not", () => {
  const values = { mode: "manual", manual: "", imported: null, transactions: 40, purchases: 60 };
  assert.equal(resolveDividendTotal(values), 40);
  assert.equal(resolveDividendTotal({ ...values, transactions: null }), 60);
  assert.equal(resolveDividendTotal({ ...values, imported: 0 }), 0);
  assert.equal(resolveDividendTotal({ ...values, manual: "0", imported: 25 }), 0);
  assert.equal(resolveDividendTotal({ ...values, mode: "acquisition", manual: "0", imported: 25 }), 25);
});

test("imported trades use date-based dividends unless a valid manual amount was saved", () => {
  const trades = [{ type: "buy" }];
  assert.equal(resolveDividendMode("manual", "0", trades), "manual");
  assert.equal(resolveDividendMode("manual", "12.5", trades), "manual");
  for (const value of ["", "  ", "oops", "Infinity", null]) {
    assert.equal(resolveDividendMode("manual", value, trades), "acquisition");
  }
  assert.equal(resolveDividendMode("unknown", "5", trades), "acquisition");
  assert.equal(resolveDividendMode("acquisition", "", []), "acquisition");
  assert.equal(resolveDividendMode(null, "", undefined), "manual");
});
