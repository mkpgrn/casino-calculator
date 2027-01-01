// Run with: node --test
const test = require("node:test");
const assert = require("node:assert");
const { GAMES, calculateSession } = require("./calculator.js");

const night = { game: "blackjack", bet: 100, hours: 4, table: "typical" };

function assertClose(actual, expected, tolerance) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`);
}

test("matches a blackjack night worked out by hand", () => {
  const result = calculateSession(night);
  assert.equal(result.rounds, 280);
  assert.equal(result.totalBet, 28000);
  assertClose(result.expectedLoss, 210, 0.01);
  assertClose(result.p10, -2676, 1);
  assertClose(result.p50, -210, 0.01);
  assertClose(result.p90, 2256, 1);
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

// These odds can be worked out exactly, so check our figures against the math.
// For a bet that wins or loses one unit, the edge is (chance of losing - winning).
test("roulette's edge matches the wheel: 18 of 38 pockets win", () => {
  assertClose(GAMES.roulette.houseEdge, 20 / 38 - 18 / 38, 0.0001);
});

test("roulette's swing matches the wheel", () => {
  // For a bet that wins or loses one unit, deviation = square root of (1 - edge squared).
  const { houseEdge, standardDeviation } = GAMES.roulette;
  assertClose(standardDeviation, Math.sqrt(1 - houseEdge ** 2), 0.005);
});

test("craps' edge matches the dice: the pass line wins 244 times in 495", () => {
  assertClose(GAMES.craps.houseEdge, 251 / 495 - 244 / 495, 0.0001);
});

test("baccarat's edge matches the cards: Banker wins pay 0.95", () => {
  // Chances for eight decks. The rest are ties, where no money moves.
  assertClose(GAMES.baccarat.houseEdge, 0.446247 - 0.458597 * 0.95, 0.0001);
});

test("every game gives a sensible result at every table", () => {
  for (const [game, { tables }] of Object.entries(GAMES)) {
    for (const table of Object.keys(tables)) {
      const { p10, p50, p90 } = calculateSession({ ...night, game, table });
      assert.ok(p10 < p50 && p50 < p90, `${game}, ${table}`);
    }
  }
});
