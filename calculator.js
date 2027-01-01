// The math. Nothing in this file knows about the web page,
// which is what lets calculator.test.js check it by itself.

// Each game's facts:
//   houseEdge          the share of every dollar bet that the casino keeps
//   standardDeviation  how far one round swings, measured in bets
//   tables             how many rounds you play per hour, by how full it is
//   zeros              roulette only: the house edge, by how many green zeros there are
//   odds               craps only: the extra bet players can add, see below
//
// Sources:
//   Edges and deviations: https://wizardofodds.com/gambling/house-edge/
//   except where a comment below says otherwise.
//   Pace by number of players: Jim Kilby's "Casino Operations Management",
//   as cited at https://wizardofodds.com/ask-the-wizard/136/
const GAMES = {
  blackjack: {
    name: "Blackjack",
    round: "hand",
    betType: "average play, including some mistakes",
    // A casino's estimate for average players, mistakes included, from the
    // "Hands per Hour and Average House Edge" table on the house edge page.
    // Near-perfect play under generous rules is 0.28%.
    houseEdge: 0.0075,
    standardDeviation: 1.15,
    tables: {
      full: { players: 7, roundsPerHour: 52 },
      typical: { players: 5, roundsPerHour: 70 },
      quiet: { players: 3, roundsPerHour: 105 },
    },
  },
  roulette: {
    name: "Roulette",
    round: "spin",
    betType: "even-money bets such as red or black",
    // A wheel has 36 numbers, 18 red and 18 black, plus the green zeros. Zeros
    // make both colors lose, so each extra one adds to the house edge. Some
    // single-zero tables return half your bet on a zero; we assume they don't.
    zeros: {
      one: { houseEdge: 1 / 37 }, // 2.70%
      two: { houseEdge: 2 / 38 }, // 5.26%
      three: { houseEdge: 3 / 39 }, // 7.69%
    },
    // Our own calculation: 0.997 or more on every wheel, rounded. The source gives
    // none, because it depends on the bet. Single numbers would be about 5.8.
    standardDeviation: 1.0,
    // Zeros matter more here than how busy the table is, so the app asks about
    // those and assumes a typical table of 5 players.
    tables: { typical: { roundsPerHour: 48 } },
  },
  craps: {
    name: "Craps",
    round: "round",
    betType: "the pass line",
    houseEdge: 0.0141, // on the pass line bet
    // "Odds" is an extra bet behind the pass line, made once a point is set. It
    // pays exactly what it should, so it adds nothing to the expected loss. It
    // only makes the swings bigger.
    //   standardDeviation  for the pass line and odds together, in pass line bets
    //   averageBet         the odds bet per round, in pass line bets. It counts
    //                      the 1 round in 3 that ends before you can bet odds.
    // These are our own calculations; calculator.test.js works them out from the
    // dice. 3-4-5x means 3x on a 4 or 10, 4x on a 5 or 9 and 5x on a 6 or 8.
    odds: {
      none: { standardDeviation: 1.0, averageBet: 0 },
      "1x": { standardDeviation: 1.89, averageBet: 24 / 36 },
      "2x": { standardDeviation: 2.86, averageBet: 48 / 36 },
      "3-4-5x": { standardDeviation: 4.92, averageBet: 100 / 36 },
      "10x": { standardDeviation: 10.81, averageBet: 240 / 36 },
    },
    // Odds matter more here than how busy the table is, so the app asks about
    // those and assumes a typical table of 7 players. The source counts 135 rolls
    // an hour there, and 29.6% of rolls start a new round: 135 x 0.296 = 40.
    tables: { typical: { roundsPerHour: 40 } },
  },
  baccarat: {
    name: "Baccarat",
    round: "hand",
    betType: "the Banker bet, with the usual 5% commission",
    houseEdge: 0.0106,
    standardDeviation: 0.93,
    // An average from the house edge page, which got it from an unnamed casino
    // executive. Kilby's figures there don't cover baccarat.
    tables: { typical: { roundsPerHour: 72 } },
  },
};

// On a bell curve, 10% of results fall more than 1.2816 standard deviations
// below the middle, and 10% fall more than 1.2816 above it.
// Real results move in steps, so a smooth curve is only close. For roulette,
// craps and baccarat, calculator.test.js checks it against the exact chances:
// even for one hour, each "1 night in 10" is really between 8% and 12%.
const TEN_PERCENT_POINT = 1.2816;

// The chance that a result on a bell curve lands below a point, which is given in
// standard deviations from the middle. JavaScript has no built-in for this, so it
// uses a well-known approximation (Abramowitz and Stegun, formula 26.2.17).
function chanceBelow(point) {
  const t = 1 / (1 + 0.2316419 * Math.abs(point));
  const tail =
    (Math.exp((-point * point) / 2) / Math.sqrt(2 * Math.PI)) *
    t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return point < 0 ? tail : 1 - tail;
}

// The chance of being down by this much at ANY moment of the night, not just at
// the end. This is the standard formula for a random walk with a steady drift.
function chanceOfRunningOut(money, expectedLoss, swing) {
  return (
    chanceBelow((expectedLoss - money) / swing) +
    Math.exp((2 * expectedLoss * money) / swing ** 2) * chanceBelow((-expectedLoss - money) / swing)
  );
}

// How much to bring so that it lasts the whole night 9 times in 10. It's more than
// the bad night's loss, because some nights dip lower and then recover.
// There's no formula for the answer, so it closes in on it: try the middle of a
// range, keep the half the answer is in, and repeat.
function moneyToLast(expectedLoss, swing) {
  let tooLittle = 0;
  let enough = expectedLoss + 5 * swing;
  for (let i = 0; i < 40; i++) {
    const middle = (tooLittle + enough) / 2;
    if (chanceOfRunningOut(middle, expectedLoss, swing) > 0.1) tooLittle = middle;
    else enough = middle;
  }
  return enough;
}

// A game's facts, with the zeros (roulette) or odds (craps) the player chose.
function factsFor({ game, zeros, odds }) {
  const facts = GAMES[game];
  return { averageBet: 0, ...facts, ...facts.zeros?.[zeros], ...facts.odds?.[odds] };
}

function calculateSession({ game, bet, hours, table, zeros, odds }) {
  const { houseEdge, standardDeviation, averageBet, tables } = factsFor({ game, zeros, odds });

  const rounds = hours * tables[table].roundsPerHour;
  const totalBet = rounds * bet;
  const totalOdds = totalBet * averageBet;
  const expectedLoss = totalBet * houseEdge; // nothing to add for odds

  // Luck partly cancels out, so the swing grows with the SQUARE ROOT of
  // rounds: four times as many gives only twice the swing.
  const swing = bet * standardDeviation * Math.sqrt(rounds);

  return {
    rounds,
    totalBet,
    totalOdds,
    expectedLoss,
    swing,
    // Results from the player's side: negative means money lost.
    p10: -expectedLoss - TEN_PERCENT_POINT * swing,
    // The typical night is the average, which is close to the exact middle. The
    // exact middle jumps a whole bet or two at a time, so an hour of craps would
    // look free.
    p50: -expectedLoss,
    p90: -expectedLoss + TEN_PERCENT_POINT * swing,
    bring: moneyToLast(expectedLoss, swing),
  };
}

// The same math backwards: the biggest bet that gives a budget a 9 in 10 chance of
// lasting. Doubling the bet doubles the money to bring, so finding what a $1 bet
// needs tells us how many of those the budget covers.
function betToAfford({ budget, ...choices }) {
  const bet = budget / calculateSession({ ...choices, bet: 1 }).bring;

  // Round down, so the answer never promises too much. Chips make $5 steps the
  // realistic ones. Bets above $100 keep two leading digits, and bets too small for
  // a $5 chip use whole dollars or cents. The extra 1% stops a bet that comes out
  // at $24.97 from being shown as $20.
  const roomy = bet * 1.01;
  let step = Math.max(5, 10 ** (Math.floor(Math.log10(roomy)) - 1));
  if (roomy < 5) step = roomy < 1 ? 0.01 : 1;
  return Math.floor(roomy / step) * step;
}

// Lets the test file load this code. Browsers skip it.
if (typeof module !== "undefined") module.exports = { GAMES, factsFor, calculateSession, betToAfford };
