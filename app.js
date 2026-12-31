// Connects the page to the math: read the inputs, calculate, show the results.

const byId = (id) => document.getElementById(id);
const form = byId("inputs");
const fields = ["game", "table", "bet", "hours"];

// Rounds to two leading digits ($2,606 becomes $2,600), because these are
// estimates and exact-looking dollars would promise too much.
function about(amount) {
  const rounded = Number(Math.abs(amount).toPrecision(2));
  return "$" + rounded.toLocaleString("en-US");
}

const winOrLose = (amount) => (amount < 0 ? "Lose " : "Win ") + about(amount);

// The chart spans 2.6 swings either side of the typical night.
const CHART_REACH = 2.6;

function drawCurve() {
  const points = [];
  for (let x = 0; x <= 100; x++) {
    const swings = (x / 50 - 1) * CHART_REACH;
    points.push(`${x},${100 - 86 * Math.exp(-(swings ** 2) / 2)}`);
  }
  byId("curve").setAttribute("d", `M0,100 L${points.join(" L")} L100,100 Z`);
}

const TABLE_NAMES = { full: "Full", typical: "Typical", quiet: "Quiet" };

// Fills the "Your table" menu with the chosen game's options.
function showTables(wanted) {
  const { tables } = GAMES[byId("game").value];
  const options = Object.entries(tables).map(
    ([key, { players }]) => new Option(`${TABLE_NAMES[key]} (${players} players)`, key)
  );
  byId("table").replaceChildren(...options);
  byId("table").value = wanted in tables ? wanted : "typical";
  byId("table-label").hidden = options.length === 1; // nothing to choose
}

function update() {
  const game = GAMES[byId("game").value];
  byId("game-name").textContent = game.name.toLowerCase();
  byId("bet-label").textContent = `Bet per ${game.round} ($)`;

  const valid = form.checkValidity();
  byId("results").classList.toggle("waiting", !valid);
  if (!valid) {
    byId("summary").textContent = "Enter a bet of $1 to $100,000 and between 0.5 and 24 hours.";
    return;
  }

  const result = calculateSession({
    game: byId("game").value,
    bet: Number(byId("bet").value),
    hours: Number(byId("hours").value),
    table: byId("table").value,
  });

  const totalBet = "$" + Math.round(result.totalBet).toLocaleString("en-US");
  byId("summary").textContent =
    `Over about ${Math.round(result.rounds).toLocaleString("en-US")} ${game.round}s you bet ${totalBet} in total. ` +
    `The expected loss is about ${about(result.expectedLoss)}.`;

  const pace = game.tables[byId("table").value].roundsPerHour;
  byId("assumptions").textContent =
    `A rough estimate. Assumes the same bet every ${game.round} and ${game.betType}. ` +
    `Uses a ${Number((game.houseEdge * 100).toFixed(2))}% house edge, a standard deviation of ` +
    `${game.standardDeviation.toFixed(2)} bets and ${pace} ${game.round}s an hour.`;

  byId("p10").textContent = winOrLose(result.p10);
  byId("p50").textContent = winOrLose(result.p50);
  byId("p90").textContent = winOrLose(result.p90);
  byId("break-even").style.left =
    50 + (result.expectedLoss / result.swing / CHART_REACH) * 50 + "%";

  // Remember the inputs in this browser. Some browsers block this; that's fine.
  try {
    for (const id of fields) localStorage.setItem(id, byId(id).value);
  } catch {}
}

// Set up the page, starting from the inputs used last time, if any.
let saved = {};
try {
  for (const id of fields) saved[id] = localStorage.getItem(id);
} catch {}

const games = Object.entries(GAMES).map(([key, { name }]) => new Option(name, key));
byId("game").replaceChildren(...games);
if (saved.game in GAMES) byId("game").value = saved.game;
showTables(saved.table);
if (saved.bet) byId("bet").value = saved.bet;
if (saved.hours) byId("hours").value = saved.hours;

byId("game").addEventListener("input", () => showTables(byId("table").value));
form.addEventListener("input", update);
form.addEventListener("submit", (event) => event.preventDefault());
drawCurve();
update();
