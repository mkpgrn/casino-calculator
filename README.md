# Good Night Bad Night

This casino session calculator helps visitors understand their expected wins and losses -- and the outlier scenarios -- based on the game they choose, how much they bet, how long they play and how busy the table is. It also works backwards: start from a budget, and it suggests how much to bet. Instead of the last one, craps asks how much odds they take and roulette asks how many green zeros are on the wheel.

**[Try it](https://goodnightbadnight.com/)**

<img src="screenshot.png" alt="The calculator showing a two-hour blackjack session at $25 a hand: lose $460 on a bad night, lose $26 on a typical night, win $410 on a good night. Below, it suggests bringing about $580 for a 9 in 10 chance of lasting the full 2 hours" width="375">

## Why I built it

Early in my career, I spent a couple of years in finance covering the casino industry. I've noticed that a lot of people, even regular players, don't know what to expect when they bet a certain amount. I wanted to make that math really simple.

I believe gambling can be really fun when it's done appropriately and with full information. You are paying for entertainment, and over enough bets the house always wins. So a healthy way to walk in is: "I'm going to play for a couple of hours, and it will probably cost me about this much. It might cost me a fair amount more, and I'm okay with that. I might also win."

This calculator fills in those numbers.

## How it works

The app has two pages, with tabs at the top to switch between them.

### What will it cost?

Pick a game, a bet, how long you'll play and how busy the table is. The app shows three results:

- **Typical night:** the middle result. About half of nights are worse and half are better.
- **Bad night:** about 1 night in 10 is worse than this.
- **Good night:** about 1 night in 10 is better than this.

For craps, the app asks how much odds you take instead of how busy the table is. Odds have no house edge, so they don't change the typical night. They only make the bad nights worse and the good nights better.

For roulette, it asks how many green zeros are on the wheel. Every extra zero costs you more: going from one to three nearly triples the typical loss.

It also suggests **how much to bring** for a 9 in 10 chance of lasting the whole time. That's more than the bad night's loss, because the bad night only counts where you end up. Many nights dip lower along the way and then recover, but only if you still have money to play with.

### What can I afford?

This page starts from the other end. Instead of a bet, you enter how much you're happy to lose, and it gives you **the biggest bet** with a 9 in 10 chance of lasting the whole time. It's the "how much to bring" math run backwards, rounded down so it doesn't promise too much.

The three results look the same, with one difference. Here the bad night means losing your whole budget, because that's what happens on about 1 night in 10.

<img src="screenshot-budget.png" alt="The budget page for two hours of blackjack with $500 to lose: bet up to $21 a hand. A bad night loses all $500, a typical night loses $22 and a good night wins $340" width="375">

### Where the numbers come from

Two forces set those numbers. The **house edge** is the casino's average cut of every bet, so the expected loss grows in step with how much you play. **Luck** spreads the results out, but more slowly: four times as many bets gives only twice the swing. The longer you play, the more the house edge matters.

| Game | Bet covered | House edge | Standard deviation, in bets |
|---|---|---|---|
| Blackjack | Average play, including some mistakes | 0.75%, a casino's estimate | 1.15 |
| Craps | Pass line, with or without odds | 1.41% on the pass line, none on odds | 1.00 with no odds, up to 10.81 with 10x |
| Baccarat | Banker | 1.06% | 0.93 |
| Roulette | Even-money bets | 2.70% with one zero, 5.26% with two, 7.69% with three | 1.00 |

## How it was built

I'm a marketer, not an engineer. This is a project about learning to code and learning to build with AI. I believe roles are blending, and that people need to understand what's behind the work they do and be able to flex into different roles.

I came up with the idea and made the product and design decisions. Claude, Anthropic's AI, wrote most of the code and explained it to me along the way. Claude also wrote this README, based on an interview with me. The commit history shows who did what.

It's plain HTML, CSS and JavaScript, with nothing to install. To run it, download the files and open `index.html`. To check the math, install [Node.js](https://nodejs.org) and run `node --test`.

| File | What it does |
|---|---|
| `calculator.js` | The math, and each game's odds with their sources |
| `calculator.test.js` | Automatic checks on the math |
| `index.html` | What's on the page |
| `style.css` | How it looks |
| `app.js` | Connects the page to the math |
| `fonts/` | The Gabarito font and its license |

## About the numbers

These are estimates, not predictions. They assume you make the same bet every time. I had the figures checked against these pages:

- **Odds:** [Wizard of Odds](https://wizardofodds.com/gambling/house-edge/), except the roulette figures, which are calculated from the wheel, and the craps figures with odds, which are calculated from the dice. Blackjack uses 0.75%, a casino's estimate for average players, mistakes included. Near-perfect play under generous rules is 0.28%.
- **Table speeds:** Jim Kilby's *Casino Operations Management*, [as cited by Wizard of Odds](https://wizardofodds.com/ask-the-wizard/136/). Roulette assumes a typical table of 5 players. Craps assumes 7, converted from rolls to pass line bets. Baccarat is a single average from the odds page.

## Keep it fun

If gambling stops being fun, for you or someone you know, free and confidential help is available 24/7 in the US. Call or text **1-800-MY-RESET (1-800-697-3738)** (standard text rates may apply), or [read about the helpline](https://www.ncpgambling.org/help-treatment/about-the-national-problem-gambling-helpline/) from the National Council on Problem Gambling.
