// Connects the page to the math: read the inputs, calculate, show the results.

const byId = (id) => document.getElementById(id);
const all = (selector) => [...document.querySelectorAll(selector)];

// What the player has chosen. Every tap or slide changes this, then calls update().
const choices = { game: "blackjack", table: "typical", zeros: "two", odds: "none", bet: 25, budget: 500, hours: 2 };

// Which page is open: "cost" starts from a bet, "budget" starts from a budget. It's
// in the address (#budget), so each page has its own link and the back button works.
const currentPage = () => (location.hash === "#budget" ? "budget" : "cost");

// Rounds to two leading digits ($2,606 becomes $2,600), because these are
// estimates and exact-looking dollars would promise too much.
function about(amount) {
  const rounded = Number(Math.abs(amount).toPrecision(2));
  if (rounded >= 1000000) return `$${rounded / 1000000}M`;
  if (rounded < 10) return "$" + rounded.toFixed(2); // small amounts show cents
  return "$" + rounded.toLocaleString("en-US");
}

const winOrLose = (amount) => (amount < 0 ? "Lose " : "Win ") + about(amount);
const wholeNumber = (number) => Math.round(number).toLocaleString("en-US");

// How many chips to draw for the biggest of the three results. More money means
// a taller stack, but amounts run from $20 to millions, so the height can't grow
// dollar for dollar. Instead, each time the money doubles, the stack gains about
// one and a half chips.
function tallestStack(amount) {
  const chips = Math.round(5 * Math.log10(amount) - 7);
  return Math.min(18, Math.max(2, chips));
}

function drawStacks(results) {
  const biggest = Math.max(...results.map(Math.abs));
  const tallest = tallestStack(biggest);
  // The other two are drawn in proportion to the biggest, with at least one chip.
  const chips = (amount) =>
    amount > 0 ? Math.max(1, Math.round((amount / biggest) * tallest)) : 0;

  all(".won").forEach((stack, i) => (stack.innerHTML = "<i></i>".repeat(chips(results[i]))));
  all(".lost").forEach((stack, i) => (stack.innerHTML = "<i></i>".repeat(chips(-results[i]))));
}

// Shows the parts of the page that belong to this tab, and hides the other tab's.
function showPage(page) {
  for (const part of all("[data-page]")) part.hidden = part.dataset.page !== page;
  for (const tab of all("nav a")) {
    if (tab.hash === "#" + page) tab.setAttribute("aria-current", "page");
    else tab.removeAttribute("aria-current");
  }
}

// Makes the inputs match the choices: which chip is ringed, slider position, etc.
function showChoices(game) {
  byId("game").value = choices.game;
  byId("game-name").textContent = game.name.toLowerCase();
  byId("bet-label").textContent = game.odds ? "Pass line bet" : `Bet per ${game.round}`;

  for (const chip of all("[data-bet]")) {
    chip.setAttribute("aria-pressed", Number(chip.dataset.bet) === choices.bet);
  }

  for (const bill of all("[data-budget]")) {
    bill.setAttribute("aria-pressed", Number(bill.dataset.budget) === choices.budget);
  }

  byId("hours").value = choices.hours;
  byId("hours").style.setProperty("--filled", (choices.hours - 1) / 23);
  byId("hours-text").textContent = choices.hours + (choices.hours === 1 ? " hour" : " hours");

  byId("zeros-question").hidden = !game.zeros; // only roulette has zeros
  for (const button of all("[data-zeros]")) {
    button.setAttribute("aria-pressed", button.dataset.zeros === choices.zeros);
  }

  byId("odds-question").hidden = !game.odds; // only craps has odds
  for (const button of all("[data-odds]")) {
    button.setAttribute("aria-pressed", button.dataset.odds === choices.odds);
  }
  byId("odds-345").hidden = choices.odds !== "3-4-5x"; // the one that needs explaining

  // Only blackjack has a choice of tables.
  byId("table-question").hidden = Object.keys(game.tables).length === 1;
  for (const button of all("[data-table]")) {
    const table = game.tables[button.dataset.table];
    button.setAttribute("aria-pressed", button.dataset.table === choices.table);
    if (table) button.querySelector("small").textContent = `${table.players} players`;
  }
}

function update() {
  const game = GAMES[choices.game];
  const onBudget = currentPage() === "budget";
  showPage(currentPage());
  showChoices(game);

  const valid = byId(onBudget ? "budget-amount" : "bet").checkValidity();
  byId("results").classList.toggle("waiting", !valid);
  if (!valid) {
    byId("bring").hidden = byId("afford").hidden = true;
    byId("summary").textContent = onBudget ? "Enter a budget of $20 to $100,000." : "Enter a bet of $1 to $100,000.";
    return;
  }

  const table = choices.table in game.tables ? choices.table : "typical";
  const bet = onBudget ? betToAfford({ ...choices, table }) : choices.bet;
  const result = calculateSession({ ...choices, table, bet });
  byId("p10").textContent = winOrLose(result.p10);
  byId("p50").textContent = winOrLose(result.p50);
  byId("p90").textContent = winOrLose(result.p90);
  drawStacks([result.p10, result.p50, result.p90]);

  const facts = factsFor(choices);
  const withOdds = result.totalOdds > 0;
  let note = "";
  if (game.zeros) note = ` on a wheel with ${choices.zeros} green ${choices.zeros === "one" ? "zero" : "zeros"}`;
  if (game.odds) note = withOdds ? ` with ${choices.odds} odds whenever there’s a point` : " without odds";

  byId("summary").textContent = withOdds
    ? `You’d bet $${wholeNumber(result.totalBet)} on the pass line, plus about ${about(result.totalOdds)} in odds, over ${wholeNumber(result.rounds)} ${game.round}s.`
    : `You’d bet $${wholeNumber(result.totalBet)} in total over ${wholeNumber(result.rounds)} ${game.round}s.`;

  const wholeNight = `the full ${choices.hours === 1 ? "hour" : `${choices.hours} hours`}`;
  byId("bring-text").textContent =
    `Bring about ${about(result.bring)} for a 9 in 10 chance of lasting ${wholeNight}.`;

  const betText = "$" + (bet < 1 ? bet.toFixed(2) : wholeNumber(bet));
  byId("afford-bet").textContent =
    `Bet up to ${betText} ` +
    (game.odds ? `on the pass line${withOdds ? `, plus ${choices.odds} odds` : ""}` : `a ${game.round}`);
  let advice =
    `That gives your $${wholeNumber(choices.budget)} at least a 9 in 10 chance of lasting ${wholeNight}. ` +
    "If it doesn’t last, you’ll have lost all of it.";
  if (bet < 5) {
    advice += " Few casino tables take bets that small.";
    if (choices.hours > 1) advice += " If you play for less time, you can bet more.";
  }
  byId("afford-text").textContent = advice;

  byId("assumptions").textContent =
    `Assumes the same bet every ${game.round} and ${game.betType}${note}. ` +
    `Uses a ${Number((facts.houseEdge * 100).toFixed(2))}% house edge${withOdds ? " on the pass line and none on odds" : ""}, ` +
    `a standard deviation of ${facts.standardDeviation.toFixed(2)} bets ` +
    `and ${game.tables[table].roundsPerHour} ${game.round}s an hour.`;

  // Remember the choices in this browser. Some browsers block this; that's fine.
  try {
    for (const key in choices) localStorage.setItem(key, choices[key]);
  } catch {}
}

// Start from the choices made last time, if there are any.
try {
  const { game, table, zeros, odds, bet, budget, hours } = localStorage;
  if (game in GAMES) choices.game = game;
  if (table) choices.table = table;
  if (zeros in GAMES.roulette.zeros) choices.zeros = zeros;
  if (odds in GAMES.craps.odds) choices.odds = odds;
  if (bet >= 1 && bet <= 100000) choices.bet = Number(bet);
  if (budget >= 20 && budget <= 100000) choices.budget = Number(budget);
  if (hours) choices.hours = Math.min(24, Math.max(1, Math.round(hours) || choices.hours));
} catch {}

byId("game").replaceChildren(
  ...Object.entries(GAMES).map(([key, { name }]) => new Option(name, key))
);
byId("bet").value = choices.bet;
byId("budget-amount").value = choices.budget;

// When something is tapped, typed or moved, record it and update the page.
byId("game").addEventListener("input", (event) => {
  choices.game = event.target.value;
  update();
});
byId("bet").addEventListener("input", (event) => {
  choices.bet = Number(event.target.value);
  update();
});
byId("budget-amount").addEventListener("input", (event) => {
  choices.budget = Number(event.target.value);
  update();
});
byId("hours").addEventListener("input", (event) => {
  choices.hours = Number(event.target.value);
  update();
});
for (const chip of all("[data-bet]")) {
  chip.addEventListener("click", () => {
    choices.bet = Number(chip.dataset.bet);
    byId("bet").value = choices.bet;
    update();
  });
}
for (const bill of all("[data-budget]")) {
  bill.addEventListener("click", () => {
    choices.budget = Number(bill.dataset.budget);
    byId("budget-amount").value = choices.budget;
    update();
  });
}
for (const button of all("[data-table]")) {
  button.addEventListener("click", () => {
    choices.table = button.dataset.table;
    update();
  });
}
for (const button of all("[data-zeros]")) {
  button.addEventListener("click", () => {
    choices.zeros = button.dataset.zeros;
    update();
  });
}
for (const button of all("[data-odds]")) {
  button.addEventListener("click", () => {
    choices.odds = button.dataset.odds;
    update();
  });
}
byId("inputs").addEventListener("submit", (event) => event.preventDefault());
window.addEventListener("hashchange", update); // a tab was tapped, or the back button

// Notes when the header scrolls out of view, so style.css can change the color that
// iPhones show behind the clock.
new IntersectionObserver(([header]) => {
  document.body.classList.toggle("scrolled", !header.isIntersecting);
}).observe(document.querySelector("header"));

update();
