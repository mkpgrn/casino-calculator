// The math. Nothing in this file knows about the web page,
// which is what lets calculator.test.js check it by itself.

const GAMES = {
  blackjack: {
    name: "Blackjack",
    // The casino keeps about 0.5% of every dollar bet. Varies with table rules.
    houseEdge: 0.005,
    // How far one hand swings, measured in bets.
    // Source: https://wizardofodds.com/gambling/house-edge/
    standardDeviation: 1.15,
    // More players means a longer wait between your hands.
    // Typical (5 players) and quiet (3) are Jim Kilby's figures, as cited by
    // Wizard of Odds. Full (7) is rounded from sources that say 52 to 56.
    handsPerHour: { full: 55, typical: 70, quiet: 105 },
  },
};

// On a bell curve, 10% of results fall more than 1.2816 standard deviations
// below the middle, and 10% fall more than 1.2816 above it.
const TEN_PERCENT_POINT = 1.2816;

function calculateSession({ game, bet, hours, table }) {
  const { houseEdge, standardDeviation, handsPerHour } = GAMES[game];

  const hands = hours * handsPerHour[table];
  const totalBet = hands * bet;
  const expectedLoss = totalBet * houseEdge;

  // Luck partly cancels out, so the swing grows with the SQUARE ROOT of hands:
  // four times as many hands gives only twice the swing.
  const swing = bet * standardDeviation * Math.sqrt(hands);

  return {
    hands,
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
