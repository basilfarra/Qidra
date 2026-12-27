# Qidra قدرة

**Which line should I read again?**

A kitchen, a store and a row of camps write their numbers on paper. Somebody types them into a file, and then the file does not add up. A number may have been typed wrongly, or food may really be missing. In a spreadsheet both look the same.

A register repeats itself, though. Pots, trays, sacks and camps depend on each other, so a wrong number disturbs the others in a way that points back at it. Qidra reads that trace and names the line to read again. When no typing slip explains the difference, it names the team to ask.

![A typed file, the line to read again, and the paper register beside it](docs/qidra.png)

**Try it.** Download the folder and open `index.html`, the simulator, or `copy.html`, where you copy a page yourself and see whether your own slips are found. There is nothing to install and no internet is needed. The pages speak English and Arabic. Every kitchen, camp and number in them is invented.

## Results

**A number was typed wrongly.** How often is it in the first line that is read again?

| the first line read is the mistyped one | slips it knows | slips counted in a study |
| --- | ---: | ---: |
| from top to bottom | 4% | 4% |
| formula alerts, all rules | 64% | 71% |
| fewest changes (Fellegi, Holt) | 93% | 95% |
| **Qidra** | **98%** | **96%** |

Each page has 33 lines and one slip that changes its number by 5% or more. "Formula alerts" is a good spreadsheet in which broken rules turn red. "Fewest changes" is the usual method of official statistics: change as few numbers as possible until every rule holds.

The right column is the harder test. Its slips follow the shares that [Wiseman, Cairns and Cox (2011)](https://www-users.york.ac.uk/~pc530/pubs/Wiseman_HCI2011.pdf) counted when people typed numbers, and Qidra does not know most of those kinds. There it is hardly better than the usual method at finding the line.

**Food was lost, and every number was typed correctly.** What is said first?

| what is said first | food lost from the store | trays lost on the road |
| --- | ---: | ---: |
| fewest changes: a number is wrong | 100% | 100% |
| Qidra: read a line again | 15% | 4% |
| Qidra: ask the team | 83% | 95% |

Here they differ. The usual method has one answer for every page: a number is wrong. Qidra can also say that the numbers are right and something is missing. When it sends the reader to a line first, one look is nearly always enough, and then it asks the team. One or two losses in a hundred are not noticed ([full report](experiments/compare.txt)).

**The numbers that could be calculated are the ones that catch mistakes.** Five of the 33 lines could be worked out from the others: the trays filled, and what is left of each item in the store. Somebody who tidies up the form would remove them.

| what the paper asks for | whole page | without the five lines |
| --- | ---: | ---: |
| slips it knows | 97% | 79% |
| slips counted in a study | 94% | 86% |
| losses in the store | 85% | 0% |
| losses on the road | 92% | 76% |

The first two rows are again the share of slips found in the first line. The last two are the real losses that were noticed at all. The usual method needs these five lines too, so this does not depend on Qidra ([full report](experiments/form.txt)). A database avoids storing a number that can be calculated. On paper, that number is the check.

## How it finds the line

Every mistake and every loss breaks its own set of rules.

| what went wrong | pots and trays | pots and food | store balance | trays and camps |
| --- | :---: | :---: | :---: | :---: |
| a cooking round typed wrongly | ● | ● | | |
| the trays filled typed wrongly | ● | | | ● |
| the food used typed wrongly | | ● | ● | |
| what is left typed wrongly | | | ● today and tomorrow | |
| the food received typed wrongly | | | ● | |
| **food lost from the store** | | | ● | |
| a camp typed wrongly | | | | ● |
| **trays lost on the road** | | | | ● |

- **One number that breaks several rules is wrong.** A loss breaks one.
- **When a slip and a loss leave the same trace, the digits decide.** 494 in the file where 944 would fit is two digits changed places. A camp that is 502 trays short, with no slip that explains it, is a question for the distribution team.
- **Digits are confused as they look on the paper.** A register in ٠١٢٣٤٥٦٧٨٩ is typed as 0123456789, and there ٥ looks like 0 and ٦ looks like 7.

The rules of the kitchen are in `src/rules.js`. The checker in `src/check.js` knows nothing about kitchens, and one of the tests uses it on a water point. [How the checker decides](docs/method.md) has the formulas and the numbers that were chosen by hand.

Four things it keeps to:

- It never sees the paper, and it never changes a number by itself.
- A number that can only be estimated is not offered as a correction. The person types what the paper says.
- An empty line is unknown. It is not counted as zero.
- A difference is a question for a team. It is not proof of a loss, and it names no person.

## The simulator

1. **Before you send the report.** The typed file, the line to read again with the reason, and the paper beside it.
2. **Where did the trays go?** How many families each camp could serve, and how many trays are in nobody's line.
3. **Will the store carry the plan?** The shelf against the fixed weekly plan, the day on which each item runs out, and how much to order.

Change any number and everything follows: a typed line, the tents in a camp, the trays for a family, the dish or the pots of a day.

## Limits

- No real register was used, and no organisation has used the checker. The months and their losses are invented, and so are the tolerances of the rules.
- I found no measurement of how people mistype a register written in ٠١٢٣. The study behind the right column used numbers that people remembered or heard. `copy.html` is made to measure this, and [the plan](docs/study.md) says how. It has not been carried out.
- Very small slips stay hidden. A camp typed as 296 trays instead of 295 breaks no rule.
- In whole months with the slips of the study, 18% of its questions about a loss had a slip behind them. The page therefore says to read the marked lines first.

## Related work

- "Fewest changes" is the method of I. P. Fellegi and D. Holt, *A systematic approach to automatic edit and imputation*, Journal of the American Statistical Association 71 (1976), pages 17 to 35. It is still the basis of most automatic editing in official statistics ([Scholtus, 2016](https://www150.statcan.gc.ca/n1/pub/12-001-x/2016001/article/14538-eng.htm)). Here it is written from its description, with the settings that suited it best.
- Two later papers come closest to what Qidra does. In [Scholtus (2013)](https://www150.statcan.gc.ca/n1/pub/12-001-x/2013001/article/11825-eng.htm) a correct number may break a rule. In Scholtus (2016) the method counts operations, such as two numbers that were exchanged, instead of changed numbers. Qidra's operations are the slips of a person who reads ٠١٢٣ and types 0123, and a rule that stays broken becomes a question for a team.
- Undoing a simple typing error so that a balance holds again: [Scholtus (2009)](https://www.cbs.nl/nl-nl/achtergrond/2009/48/automatic-correction-of-simple-typing-errors-in-numerical-data-with-balance-edits), now `correct_typos` in the R package [`deductive`](https://search.r-project.org/CRAN/refmans/deductive/html/correct_typos.html). It needs balances that hold exactly, up to rounding, and most rules of a kitchen hold only roughly. The full report has it too.
- Asking again only the answers that are probably wrong: [Usher (Chen and others, 2010)](https://tap2k.org/papers/ICDE10_conf_full_646.pdf), tested on a survey and on the intake forms of a clinic in Tanzania. It learns from earlier forms and takes a wrong value to be random. Here there are no earlier forms, only the rules of the work, and a slip has a shape.
- A number that can be calculated from two others works as a check. In an experiment of Wiseman and others (2013), told again in [their paper of 2015](https://research.gold.ac.uk/17451/1/VisualChecks.pdf), people who were asked to double-check their typing caught 36% of their errors. With such a number in the task, all errors were caught.
- Weighing a slip as a probability comes from spelling correction: [Kernighan, Church and Gale (1990)](https://aclanthology.org/C90-2036/).

## Where it comes from

Twice in my work, two records of the same thing had to agree. In 2016, as an intern at the Municipality of Khan Younis, I validated and synchronised data between MySQL and Oracle. In 2025 and 2026 I typed the daily paper records of a large relief kitchen in Gaza into Excel and reviewed the file before the report went out. This project was built afterwards. It contains no file, form, figure or name from either place, and it was never used there.

Two other projects of mine ask the same question of other records: a [complaints register](https://github.com/basilfarra/CFM-Data-Quality-Tracker) that is checked against its own dates and rules, and [ScholarForge](https://github.com/basilfarra/Scholar-Forge), which checks that the evidence for an application can be found in the CV.

The code was written with the help of Claude (Anthropic).

Qidra is a Palestinian rice dish, named after the pot it is cooked in. With other vowels the same letters mean "ability".

## Files

| | |
| --- | --- |
| `src/world.js` | invents a month: the plan, the store, the pots, the trays, the camps, the losses |
| `src/slips.js` | types the paper into a file, with slips, and knows how to undo them |
| `src/rules.js` | what must agree in a kitchen |
| `src/check.js` | finds the line to read again |
| `src/copies.js`, `src/copy.js`, `copy.html` | a page that a person copies, and what came of it |
| `src/app.js`, `src/desk.js`, `src/board.js`, `src/chart.js`, `src/summary.js`, `src/text.js`, `src/dom.js` | the simulator |
| `experiments/` | `npm run compare` and `npm run form` print the two reports, about a minute each |
| `tests/` | `npm test` needs Node 20 or newer and no packages |

MIT licence. The fonts keep their own licence (`fonts/OFL.txt`).
