// Connects the page to the math: read the inputs, calculate, show the results.

const byId = (id) => document.getElementById(id);
const form = byId("inputs");
const fields = ["bet", "hours", "speed"];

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

function update() {
  const valid = form.checkValidity();
  byId("results").classList.toggle("waiting", !valid);
  if (!valid) {
    byId("summary").textContent = "Enter a bet of $1 to $100,000 and between 0.5 and 24 hours.";
    return;
  }

  const result = calculateSession({
    game: "blackjack",
    bet: Number(byId("bet").value),
    hours: Number(byId("hours").value),
    speed: byId("speed").value,
  });

  const totalBet = "$" + Math.round(result.totalBet).toLocaleString("en-US");
  byId("summary").textContent =
    `Over about ${Math.round(result.hands)} hands you bet ${totalBet} in total. ` +
    `The expected loss is about ${about(result.expectedLoss)}.`;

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

try {
  for (const id of fields) byId(id).value = localStorage.getItem(id) ?? byId(id).value;
} catch {}

form.addEventListener("input", update);
form.addEventListener("submit", (event) => event.preventDefault());
drawCurve();
update();
