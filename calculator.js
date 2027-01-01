// The math. Nothing in this file knows about the web page,
// which is what lets calculator.test.js check it by itself.

// Each game's facts:
//   houseEdge          the share of every dollar bet that the casino keeps
//   standardDeviation  how far one round swings, measured in bets
//   tables             how many rounds you play per hour, by how full it is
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
    betType: "even-money bets such as red or black, on a double-zero wheel",
    houseEdge: 2 / 38, // 5.26%: 18 pockets win, 20 lose, out of 38
    // Our own calculation: 0.9986, rounded. The source gives none, because it
    // depends on the bet. Betting on single numbers would be about 5.76.
    standardDeviation: 1.0,
    tables: {
      full: { players: 6, roundsPerHour: 35 },
      typical: { players: 5, roundsPerHour: 48 },
      quiet: { players: 3, roundsPerHour: 60 },
    },
  },
  craps: {
    name: "Craps",
    round: "round",
    betType: "the pass line only (one round takes about 3.4 rolls)",
    houseEdge: 0.0141,
    standardDeviation: 1.0,
    // The source counts rolls: 102, 135 and 216 an hour. Only 29.6% of rolls
    // start a new round, so these are those numbers times 0.296.
    tables: {
      full: { players: 11, roundsPerHour: 30 },
      typical: { players: 7, roundsPerHour: 40 },
      quiet: { players: 3, roundsPerHour: 64 },
    },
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
const TEN_PERCENT_POINT = 1.2816;

function calculateSession({ game, bet, hours, table }) {
  const { houseEdge, standardDeviation, tables } = GAMES[game];

  const rounds = hours * tables[table].roundsPerHour;
  const totalBet = rounds * bet;
  const expectedLoss = totalBet * houseEdge;

  // Luck partly cancels out, so the swing grows with the SQUARE ROOT of
  // rounds: four times as many gives only twice the swing.
  const swing = bet * standardDeviation * Math.sqrt(rounds);

  return {
    rounds,
    totalBet,
    expectedLoss,
    swing,
    // Results from the player's side: negative means money lost.
    p10: -expectedLoss - TEN_PERCENT_POINT * swing,
    p50: -expectedLoss,
    p90: -expectedLoss + TEN_PERCENT_POINT * swing,
  };
}

// Lets the test file load this code. Browsers skip it.
if (typeof module !== "undefined") module.exports = { GAMES, calculateSession };
