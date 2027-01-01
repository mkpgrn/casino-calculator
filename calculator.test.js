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
const greenPockets = { one: 1, two: 2, three: 3 };

test("roulette's edge matches the wheel: 18 pockets win, 18 and the zeros lose", () => {
  for (const [zeros, { houseEdge }] of Object.entries(GAMES.roulette.zeros)) {
    const green = greenPockets[zeros];
    assertClose(houseEdge, (18 + green) / (36 + green) - 18 / (36 + green), 0.0001);
  }
});

test("every extra zero makes a roulette night cost more", () => {
  const lossWith = (zeros) => calculateSession({ ...night, game: "roulette", zeros }).expectedLoss;
  assert.ok(lossWith("one") < lossWith("two") && lossWith("two") < lossWith("three"));
  assertClose(lossWith("two"), 1010.53, 0.01); // 192 spins x $100 x 2/38
});

test("roulette's swing matches the wheel", () => {
  // For a bet that wins or loses one unit, deviation = square root of (1 - edge squared).
  for (const { houseEdge } of Object.values(GAMES.roulette.zeros)) {
    assertClose(GAMES.roulette.standardDeviation, Math.sqrt(1 - houseEdge ** 2), 0.005);
  }
});

test("craps' edge matches the dice: the pass line wins 244 times in 495", () => {
  assertClose(GAMES.craps.houseEdge, 251 / 495 - 244 / 495, 0.0001);
});

// Plays out every way a craps round can end, with its chance and what it pays.
// takes(point) is how many times the pass line bet goes behind the line.
function crapsRound(takes) {
  const ends = [
    { chance: 8 / 36, pays: 1 }, // 7 or 11 on the first roll wins
    { chance: 4 / 36, pays: -1 }, // 2, 3 or 12 loses
  ];
  // ways: how many of the 36 rolls make that point. Six of them make a 7.
  const points = { 4: [3, 2 / 1], 5: [4, 3 / 2], 6: [5, 6 / 5], 8: [5, 6 / 5], 9: [4, 3 / 2], 10: [3, 2 / 1] };
  let averageBet = 0;
  for (const [point, [ways, oddsPay]] of Object.entries(points)) {
    const wins = ways / (ways + 6);
    ends.push({ chance: (ways / 36) * wins, pays: 1 + takes(point) * oddsPay });
    ends.push({ chance: (ways / 36) * (1 - wins), pays: -1 - takes(point) });
    averageBet += (ways / 36) * takes(point);
  }
  const average = ends.reduce((sum, { chance, pays }) => sum + chance * pays, 0);
  const variance = ends.reduce((sum, { chance, pays }) => sum + chance * (pays - average) ** 2, 0);
  return { edge: -average, standardDeviation: Math.sqrt(variance), averageBet };
}

test("craps odds match the dice: bigger swings, same expected loss", () => {
  const takes = {
    none: () => 0,
    "1x": () => 1,
    "2x": () => 2,
    "3-4-5x": (point) => ({ 4: 3, 5: 4, 6: 5, 8: 5, 9: 4, 10: 3 })[point],
    "10x": () => 10,
  };
  assert.deepEqual(Object.keys(GAMES.craps.odds), Object.keys(takes));
  for (const [odds, ours] of Object.entries(GAMES.craps.odds)) {
    const exact = crapsRound(takes[odds]);
    assertClose(GAMES.craps.houseEdge, exact.edge, 0.0001);
    assertClose(ours.standardDeviation, exact.standardDeviation, 0.005);
    assertClose(ours.averageBet, exact.averageBet, 0.0001);
  }
});

test("taking odds widens a craps night without changing the typical one", () => {
  const craps = (odds) => calculateSession({ ...night, game: "craps", odds });
  assert.equal(craps("10x").p50, craps("none").p50);
  assert.ok(craps("10x").p10 < craps("2x").p10 && craps("2x").p10 < craps("none").p10);
  assert.ok(craps("10x").p90 > craps("2x").p90 && craps("2x").p90 > craps("none").p90);
});

test("baccarat's edge matches the cards: Banker wins pay 0.95", () => {
  // Chances for eight decks. The rest are ties, where no money moves.
  assertClose(GAMES.baccarat.houseEdge, 0.446247 - 0.458597 * 0.95, 0.0001);
});

test("every game gives a sensible result at every table", () => {
  for (const [game, { tables, zeros = { two: {} }, odds = { none: {} } }] of Object.entries(GAMES)) {
    for (const table of Object.keys(tables)) {
      for (const green of Object.keys(zeros)) {
        for (const taken of Object.keys(odds)) {
          const { p10, p50, p90 } = calculateSession({ ...night, game, table, zeros: green, odds: taken });
          assert.ok(p10 < p50 && p50 < p90, `${game}, ${table}, ${green}, ${taken}`);
        }
      }
    }
  }
});
