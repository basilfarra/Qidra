# Qidra قدرة

**Which line should I read again?**

The numbers of a relief kitchen are written on paper and typed into a file. When the file does not add up, somebody reads the whole page again. Qidra points at the one line to read. When no typing slip explains the difference, it says so, because the loss may be real.

![A typed file, the line to read again, and the paper register beside it](docs/qidra.png)

It is a simulator. Every kitchen, camp and number in it is invented.

**To try it**, download the folder and open `index.html`. It needs no installation and no internet, and it speaks English and Arabic.

## What it does

1. **Before you send the report.** It reads the typed file and shows the line that is probably mistyped, with the number that would fit and the reason: "Typed 494. 944 would fit. Two digits changed places."
2. **Where did the trays go?** It follows the trays from the pots to the camps and shows how many families each camp could serve, and how many trays are in nobody's line.
3. **Will the store carry the plan?** It sets what is on the shelf against the fixed weekly plan and says on which day each item runs out.

Change any number and everything follows: a typed line, the tents in a camp, the trays for a family, the dish or the pots of a day.

## How it finds the line

The numbers of a kitchen depend on each other.

| Rule | Who is asked when it breaks |
| --- | --- |
| Pots × trays from one pot = trays filled | kitchen |
| Pots × recipe = food used | kitchen |
| Left yesterday + received − used = left today | store |
| Trays filled = trays delivered + trays kept | distribution |
| A camp's trays match its share of the tents | distribution |

A real kitchen is never exact, so every rule has a tolerance.

For each number, the checker undoes every common typing slip and looks at the rules again. The slips are: two digits swapped, a digit that looks like another, the neighbouring key, a digit left out or typed twice, sacks instead of kilograms, the number of the line above, and an empty line. If the rules agree once a slip is undone, that is the line to read. If nothing helps, the difference becomes a question for a team.

The digits that look alike depend on how the paper was written. A register in ٠١٢٣٤٥٦٧٨٩ is typed as 0123456789, and there ٥ looks like 0 and ٦ looks like 7.

Three rules it keeps:

- It never sees the paper, and it never changes a number by itself.
- When a number can only be estimated, it is not offered as a correction. The person types what the paper says.
- An empty line is unknown. It is not counted as zero.

## Does it help?

`node experiments/compare.js` prints this in about half a minute:

```
1. ONE SLIP ON A PAGE OF 33 LINES (3000 pages)
lines read until found         median    average    at once      exact
top to bottom                      19       17.8         3%          -
formula alerts                      2        6.3        49%          -
Qidra                               1        5.1        78%        71%

Only slips of 5% or more (2032 pages)
formula alerts                      1        2.6        66%          -
Qidra                               1        1.5        98%        89%

A kitchen twice as irregular as the checker expects
formula alerts                      2        6.8        46%          -
Qidra                               1        5.4        76%        69%

2. WHOLE MONTHS WITH SLIPS AND REAL LOSSES (300 months, 8400 pages)
slips made                2730, of which 1911 change the number by 5% or more
slips pointed at          2023 (74%), of the larger ones 1814 (95%)
pointed at for nothing    165 of 2188 (8%), 141 of them beside a real loss
real losses               1502, told as a question for the team 1346 (90%)
questions with no loss    23 of 1369 (2%)

3. MONTHS WITHOUT A SLIP OR A LOSS (300 months, 8400 pages)
lines pointed at          0
questions asked           1
```

"At once" means that the first line read was the wrong one. "Formula alerts" is what a good spreadsheet does with the same rules: the broken ones turn red, and the person reads the lines behind them.

- When a slip changes the number by 5% or more, Qidra shows the right line at once on 98 of 100 pages. The alerts manage 66.
- Very small slips are missed. A camp typed as 296 trays instead of 295 breaks no rule.
- 8 of every 100 lines it points at had been typed correctly. Most of them stood beside a real loss that happened to look like a slip. The paper settles it.

## What this does not show

- The slips come from the same list that the checker knows, and how often each kind happens is an assumption (`src/slips.js`). The result says that the method works under these conditions. It does not say how many errors it would find in a real kitchen.
- No organisation has used it, and nobody has tested the page with users.
- The next step is to measure the slips: volunteers copy invented pages, half of them written in ٠–٩, and the measured shares replace the assumed ones.

## What is not new

Undoing simple typing errors with the help of balance rules is a known method in official statistics. [Scholtus (2009)](https://www.cbs.nl/nl-nl/achtergrond/2009/48/automatic-correction-of-simple-typing-errors-in-numerical-data-with-balance-edits) described it at Statistics Netherlands, and the R package [`deductive`](https://search.r-project.org/CRAN/refmans/deductive/html/correct_typos.html) offers it as `correct_typos`. Weighing a slip as a probability comes from spelling correction ([Kernighan, Church and Gale, 1990](https://aclanthology.org/C90-2036/)). Rearranged, missing and added digits, neighbouring keys and empty entries are in the taxonomy of [Wiseman, Cairns and Cox (2011)](https://www-users.york.ac.uk/~pc530/pubs/Wiseman_HCI2011.pdf). Look-alike digits, sacks for kilograms and the line above were added for a paper register in a store.

Reading everything twice is a weak check. In one experiment, people who were asked to double-check the numbers they had entered caught 36% of their errors (Wiseman and others, 2013, reported in [Wiseman and others, 2015](https://research.gold.ac.uk/17451/1/VisualChecks.pdf)).

Here the method is fitted to a paper register in a kitchen: rules with a tolerance, digits that are confused between two scripts, a slip kept apart from a loss, and an answer that sends a person back to the paper.

## Where it comes from

I worked with the daily production, stock and distribution records of a large relief kitchen in Gaza. The numbers arrived on paper, I typed them into Excel, and I reviewed the file before the report went out. This project was built afterwards. It contains no file, form, figure or name from that work, and it was never used there.

The code was written with the help of Claude (Anthropic).

Qidra is a Palestinian rice dish, named after the pot it is cooked in. With other vowels the same letters mean "ability".

## Files

| | |
| --- | --- |
| `src/world.js` | invents a month: the plan, the store, the pots, the trays, the camps, the losses |
| `src/slips.js` | types the paper into a file, with slips, and knows how to undo them |
| `src/check.js` | the rules, the line to read again, the question for a team |
| `src/summary.js` | the totals of the dashboard |
| `src/text.js` | every word of the page, in two languages |
| `src/desk.js` | the typed file, the review and the paper |
| `src/board.js`, `src/chart.js` | the dashboard and its lines |
| `src/app.js`, `src/dom.js` | what was chosen and changed, and small helpers |
| `experiments/` | the comparison above and its printed result |
| `tests/` | `npm test`, no packages needed, Node 20 or newer |

MIT licence. The fonts keep their own licence (`fonts/OFL.txt`).
