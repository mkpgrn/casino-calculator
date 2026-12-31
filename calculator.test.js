// Run with: node --test
const test = require("node:test");
const assert = require("node:assert");
const { calculateSession } = require("./calculator.js");

const night = { game: "blackjack", bet: 100, hours: 4, table: "typical" };

function assertClose(actual, expected, tolerance) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`);
}

test("matches the example in the project plan", () => {
  const result = calculateSession(night);
  assert.equal(result.hands, 280);
  assert.equal(result.totalBet, 28000);
  assertClose(result.expectedLoss, 140, 0.01);
  assertClose(result.p10, -2600, 50);
  assertClose(result.p50, -140, 0.01);
  assertClose(result.p90, 2300, 50);
});

test("four times the hours costs four times as much but swings only twice as far", () => {
  const short = calculateSession({ ...night, hours: 2 });
  const long = calculateSession({ ...night, hours: 8 });
  assertClose(long.expectedLoss, short.expectedLoss * 4, 0.01);
  assertClose(long.swing, short.swing * 2, 0.01);
});

test("the emptier the table, the more you play and the more it costs", () => {
  const lossAt = (table) => calculateSession({ ...night, table }).expectedLoss;
  assert.ok(lossAt("full") < lossAt("typical"));
  assert.ok(lossAt("typical") < lossAt("quiet"));
});
