// Run with: node --test
const test = require("node:test");
const assert = require("node:assert");
const { GAMES, calculateSession, betToAfford } = require("./calculator.js");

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

// Plays out every way a craps round can end, with its chance, what it pays and
// the money you needed on the table.
// takes(point) is how many times the pass line bet goes behind the line.
function crapsRound(takes) {
  const ends = [
    { chance: 8 / 36, pays: 1, stake: 1 }, // 7 or 11 on the first roll wins
    { chance: 4 / 36, pays: -1, stake: 1 }, // 2, 3 or 12 loses
  ];
  // ways: how many of the 36 rolls make that point. Six of them make a 7.
  const points = { 4: [3, 2 / 1], 5: [4, 3 / 2], 6: [5, 6 / 5], 8: [5, 6 / 5], 9: [4, 3 / 2], 10: [3, 2 / 1] };
  let averageBet = 0;
  for (const [point, [ways, oddsPay]] of Object.entries(points)) {
    const wins = ways / (ways + 6);
    const stake = 1 + takes(point);
    ends.push({ chance: (ways / 36) * wins, pays: 1 + takes(point) * oddsPay, stake });
    ends.push({ chance: (ways / 36) * (1 - wins), pays: -stake, stake });
    averageBet += (ways / 36) * takes(point);
  }
  const average = ends.reduce((sum, { chance, pays }) => sum + chance * pays, 0);
  const variance = ends.reduce((sum, { chance, pays }) => sum + chance * (pays - average) ** 2, 0);
  return { ends, edge: -average, standardDeviation: Math.sqrt(variance), averageBet };
}

const oddsTakenOn = {
  none: () => 0,
  "1x": () => 1,
  "2x": () => 2,
  "3-4-5x": (point) => ({ 4: 3, 5: 4, 6: 5, 8: 5, 9: 4, 10: 3 })[point],
  "10x": () => 10,
};

test("craps odds match the dice: bigger swings, same expected loss", () => {
  assert.deepEqual(Object.keys(GAMES.craps.odds), Object.keys(oddsTakenOn));
  for (const [odds, ours] of Object.entries(GAMES.craps.odds)) {
    const exact = crapsRound(oddsTakenOn[odds]);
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

// Chances for eight decks.
const baccaratEnds = [
  { chance: 0.458597, pays: 0.95, stake: 1 }, // Banker wins, less the 5% commission
  { chance: 0.446247, pays: -1, stake: 1 },
  { chance: 0.095156, pays: 0, stake: 1 }, // a tie, where no money moves
];

test("baccarat's edge matches the cards: Banker wins pay 0.95", () => {
  const average = baccaratEnds.reduce((sum, { chance, pays }) => sum + chance * pays, 0);
  assertClose(GAMES.baccarat.houseEdge, -average, 0.0001);
});

// The app uses a smooth bell curve, but real results move in steps. This works out
// the exact chance of every possible total, by adding one round at a time.
// Totals are counted in twentieths of a bet, so that every payout is a whole number.
function exactTotals(ends, rounds) {
  const steps = ends.map(({ chance, pays }) => ({ chance, step: Math.round(pays * 20) }));
  const biggest = Math.max(...steps.map(({ step }) => Math.abs(step)));
  const middle = biggest * rounds; // the slot that means "broke even"
  let chances = new Float64Array(2 * middle + 1);
  chances[middle] = 1;
  for (let round = 0; round < rounds; round++) {
    const next = new Float64Array(chances.length);
    for (let slot = 0; slot < chances.length; slot++) {
      if (chances[slot] === 0) continue;
      for (const { chance, step } of steps) next[slot + step] += chances[slot] * chance;
    }
    chances = next;
  }
  return [...chances].map((chance, slot) => ({ chance, total: (slot - middle) / 20 }));
}

// Every way to play the games whose chances can be worked out exactly.
// Blackjack is missing because its many payouts would need a published table.
function exactSessions() {
  const sessions = [{ game: "baccarat", ends: baccaratEnds }];
  for (const [zeros, green] of Object.entries(greenPockets)) {
    const win = 18 / (36 + green);
    sessions.push({ game: "roulette", zeros, ends: [{ chance: win, pays: 1, stake: 1 }, { chance: 1 - win, pays: -1, stake: 1 }] });
  }
  for (const [odds, takes] of Object.entries(oddsTakenOn)) {
    sessions.push({ game: "craps", odds, ends: crapsRound(takes).ends });
  }
  return sessions;
}

test("the bell curve stays close to the exact chances, even for one hour", () => {
  for (const { ends, ...choices } of exactSessions()) {
    for (const hours of [1, 2]) {
      const { rounds, p10, p50, p90 } = calculateSession({ ...choices, hours, bet: 1, table: "typical" });
      const totals = exactTotals(ends, rounds);
      const chanceOf = (matches) =>
        totals.reduce((sum, { chance, total }) => (matches(total) ? sum + chance : sum), 0);

      assertClose(chanceOf(() => true), 1, 0.000001);
      assertClose(chanceOf((total) => total < p10), 0.1, 0.02);
      assertClose(chanceOf((total) => total < p50), 0.5, 0.05);
      assertClose(chanceOf((total) => total > p90), 0.1, 0.02);
    }
  }
});

// The exact chance that this much money, in bets, covers every bet all night.
// Like exactTotals, but a night stops counting once the next bet can't be covered.
function exactChanceOfLasting(ends, rounds, money) {
  const inSteps = (bets) => Math.round(bets * 20);
  const start = Math.floor(money * 20);
  let chances = new Float64Array(start + rounds * Math.max(...ends.map(({ pays }) => inSteps(pays))) + 1);
  chances[start] = 1;
  for (let round = 0; round < rounds; round++) {
    const next = new Float64Array(chances.length);
    for (let cash = 0; cash < chances.length; cash++) {
      if (chances[cash] === 0) continue;
      for (const { chance, pays, stake } of ends) {
        if (cash >= inSteps(stake)) next[cash + inSteps(pays)] += chances[cash] * chance;
      }
    }
    chances = next;
  }
  return chances.reduce((sum, chance) => sum + chance, 0);
}

test("the money to bring lasts about 9 nights in 10", () => {
  for (const { ends, ...choices } of exactSessions()) {
    for (const hours of [1, 2, 6]) {
      const { rounds, bring } = calculateSession({ ...choices, hours, bet: 1, table: "typical" });
      assertClose(exactChanceOfLasting(ends, rounds, bring), 0.9, 0.03);
    }
  }
});

test("you need to bring more than the bad night's loss, and more for longer nights", () => {
  for (const game of Object.keys(GAMES)) {
    const at = (hours) => calculateSession({ game, bet: 25, hours, table: "typical", zeros: "two", odds: "none" });
    assert.ok(at(2).bring > -at(2).p10, game);
    assert.ok(at(24).bring > at(2).bring, game);
  }
});

test("the bet a budget affords is the bring math backwards", () => {
  const twoHours = { game: "blackjack", hours: 2, table: "typical" };
  const { bring } = calculateSession({ ...twoHours, bet: 25 }); // about $580
  assert.equal(betToAfford({ ...twoHours, budget: bring }), 25);
  assert.equal(betToAfford({ ...twoHours, budget: 580 }), 25); // $24.97 isn't cut to $20
  assert.equal(betToAfford({ ...twoHours, budget: 500 }), 20); // $21.53 is cut to $20
});

test("suggested bets are ones you can make with $5 chips, unless they're under $5", () => {
  for (const game of Object.keys(GAMES)) {
    for (let budget = 20; budget <= 100000; budget = Math.round(budget * 1.1)) {
      const bet = betToAfford({ game, budget, hours: 2, table: "typical", zeros: "two", odds: "none" });
      assert.ok(bet > 0 && (bet < 5 || bet % 5 === 0), `${game}, $${budget}: $${bet}`);
    }
  }
});

test("a budget lasts about 9 nights in 10, or more, at the bet it affords", () => {
  for (const { ends, ...choices } of exactSessions()) {
    for (const hours of [1, 2, 6]) {
      for (const budget of [20, 200, 1000, 100000]) {
        const session = { ...choices, hours, table: "typical" };
        const bet = betToAfford({ ...session, budget });
        const { rounds, bring } = calculateSession({ ...session, bet });
        assert.ok(bet > 0 && bring <= budget * 1.01);
        assert.ok(exactChanceOfLasting(ends, rounds, budget / bet) > 0.87);
      }
    }
  }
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
