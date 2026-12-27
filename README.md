# Qidra قدرة

**Which line should I read again?**

## The work behind it

From October 2025 to August 2026 I was a MEAL & Data Management Assistant in a large relief kitchen in Gaza. MEAL stands for monitoring, evaluation, accountability and learning. It is the part of aid work that checks whether what was planned is what really happened.

My part was the numbers. Every day I

- typed the paper records into Excel: what was cooked, what was sent out and what was left in the store
- compared them with the weekly meal plan, and worked out what the next day needed
- checked the file before the report went out, and told the supervisors and the teams what did not agree

When two numbers do not agree, there can be two very different reasons. One of them was typed wrongly, or food is really missing. In a spreadsheet both look the same. The first needs one more look at the paper. The second is a question for a team, because missing trays are meals that did not arrive.

I built Qidra to tell the two apart.

## One day, two differences

Everything from here on is invented: the kitchen, the camps, the numbers and the losses.

A page of the paper register was typed into a file. The file says that 14,809 trays were filled, and 952 of them are in nobody's line. Two camps have only about half of their share:

| | tents | share of the trays | in the file |
| --- | ---: | ---: | ---: |
| Camp 7 | 320 | about 945 | 494 |
| Camp 10 | 380 | about 1,120 | 612 |

One of these two numbers was typed wrongly. The other one is right, and the trays are really gone. Which line would you read again?

**Camp 7.** 494 is 944 with two digits changed places, and 944 is its share. No common slip turns a number near 1,120 into 612. So Camp 10 is not a line to correct. It is a question for the distribution team.

Qidra does this for all 33 lines of a page, and it never sees the paper. **[Open the simulator](https://basilfarra.github.io/Qidra/)**, which starts on this day.

![The page of this day. Qidra marks Camp 7 and suggests 944. Once it is corrected, one question is left, for the distribution team. Then Camp 3 is typed as 357 instead of 537, and that line is marked at once.](docs/qidra.gif)

The simulator follows the work described above: the page of the day, the trays for each camp, and the store against the weekly plan. Change any number and see whether it is caught. You can also **[copy a page yourself](https://basilfarra.github.io/Qidra/copy.html)** and see whether your own slips are found. The pages speak English and Arabic. They also work without internet: download the folder and open `index.html`.

## What it is good for

- **Less reading.** A page has 33 lines. When a number was off by 5% or more, the first line that Qidra named was the right one on 96 of 100 pages.
- **The right question.** When food was really missing, it asked the right team at once in 83 of 100 losses from the store and 95 of 100 on the road. The usual method of official statistics blames a number every time.
- **A better paper form.** It shows which numbers a form has to keep, because they are the ones that catch mistakes.
- **Other registers.** The checker takes the rules of a register and knows nothing about kitchens. One of the tests gives it a water point.

The pages behind these numbers are invented, not real. The [results](#results) have the tests, and the [limits](#limits) say what is still unknown.

## How a page can check itself

A register says most things more than once. The pots tell how many trays to expect and how much rice was used. The rice that was used tells what is left in the store. The trays that were filled are the trays that the camps received, and the tents tell how much each camp should get.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/rules-dark.png">
  <img src="docs/rules-light.png" alt="The numbers of this day and the four rules between them. 595 pots make about 14,875 trays, and 14,809 were filled: this holds. They need about 2,380 kg of rice, and 2,300 kg were used: this holds. 11,458 kg less 2,300 kg leave 9,157 kg: this holds. The camps and the trays kept add up to 13,857: 952 trays are missing.">
</picture>

On this day three of the four rules hold, so the pots, the trays filled and the rice are most likely right. The fourth is broken, and the search is down to the camps. Every mistake and every loss breaks its own set of rules:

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
- **When a slip and a loss leave the same trace, the digits decide**, as they did for Camp 7 and Camp 10.
- **Digits are confused as they look on the paper.** A register in ٠١٢٣٤٥٦٧٨٩ is typed as 0123456789, and there ٥ looks like 0 and ٦ looks like 7.

[How the checker decides](docs/method.md) has the formulas and the numbers that were chosen by hand. The rules of the kitchen are in [`src/rules.js`](src/rules.js), apart from the checker in [`src/check.js`](src/check.js).

## Results

All of this was measured on invented months, not on a real register.

### It finds the wrong line as often as the usual method does

How often is the mistyped number in the first line that is read again?

| the first line read is the mistyped one | slips it knows | slips counted in a study |
| --- | ---: | ---: |
| from top to bottom | 4% | 4% |
| formula alerts, all rules | 64% | 71% |
| fewest changes (Fellegi, Holt) | 93% | 95% |
| **Qidra** | **98%** | **96%** |

Each page has 33 lines and one slip that changes its number by 5% or more. "Formula alerts" is a good spreadsheet in which broken rules turn red. "Fewest changes" is the usual method of official statistics: change as few numbers as possible until every rule holds.

The right column is the harder test. Its slips follow the shares that [Wiseman, Cairns and Cox (2011)](https://www-users.york.ac.uk/~pc530/pubs/Wiseman_HCI2011.pdf) counted when people typed numbers, and Qidra does not know most of those kinds. There it is hardly better than the usual method.

### It also knows when no line is wrong

Food was lost, and every number was typed correctly. What is said first?

| what is said first | food lost from the store | trays lost on the road |
| --- | ---: | ---: |
| fewest changes: a number is wrong | 100% | 100% |
| Qidra: read a line again | 15% | 4% |
| Qidra: ask the team | 83% | 95% |

Here they differ. The usual method has one answer for every page: a number is wrong. Qidra can also say that the numbers are right and something is missing. When it sends the reader to a line first, one look is nearly always enough, and then it asks the team. One or two losses in a hundred are not noticed ([full report](experiments/compare.txt)).

### The numbers a tidy form would drop are the ones that catch mistakes

Five of the 33 lines could be worked out from the others: the trays filled, and what is left of each item in the store. Somebody who tidies up the form would remove them.

| what the paper asks for | whole page | without the five lines |
| --- | ---: | ---: |
| slips it knows | 97% | 79% |
| slips counted in a study | 94% | 86% |
| losses in the store | 85% | 0% |
| losses on the road | 92% | 76% |

The first two rows are again the share of slips found in the first line. The last two are the real losses that were noticed at all. The usual method needs these five lines too, so this does not depend on Qidra ([full report](experiments/form.txt)). A database avoids storing a number that can be calculated. On paper, that number is the check.

## What it keeps to

- It never changes a number by itself. The person reads the paper and decides.
- A number that can only be estimated is not offered as a correction.
- An empty line is unknown. It is not counted as zero.
- A difference is a question for a team. It is not proof of a loss, and it names no person.

## Limits

- No real register was used, and no organisation has used the checker. The months and their losses are invented, and so are the tolerances of the rules.
- I found no measurement of how people mistype a register written in ٠١٢٣. The study behind the harder test used numbers that people remembered or heard. [The copying page](https://basilfarra.github.io/Qidra/copy.html) is made to measure this, and [the plan](docs/study.md) says how. It has not been carried out.
- Very small slips stay hidden. A camp typed as 296 trays instead of 295 breaks no rule.
- In whole months with the slips of the study, 18% of its questions about a loss had a slip behind them. The page therefore says to read the marked lines first.

## Where it comes from

The question is older than the kitchen. In 2016, as an intern at the Municipality of Khan Younis, I validated and synchronised data between MySQL and Oracle: two records of the same thing that had to agree.

Qidra was built after both jobs and was never used in either place. It contains none of their files, forms, records or names. Only the size of the kitchen follows my experience, and nothing here is a report about that kitchen.

Two other projects of mine ask the same question of other records: a [complaints register](https://github.com/basilfarra/CFM-Data-Quality-Tracker) that is checked against its own dates and rules, and [ScholarForge](https://github.com/basilfarra/Scholar-Forge), which checks that the evidence for an application can be found in the CV.

The code was written with the help of Claude (Anthropic).

Qidra is a Palestinian rice dish, named after the pot it is cooked in. With other vowels the same letters mean "ability".

## Related work

- "Fewest changes" is the method of I. P. Fellegi and D. Holt, *A systematic approach to automatic edit and imputation*, Journal of the American Statistical Association 71 (1976), pages 17 to 35. It is still the basis of most automatic editing in official statistics ([Scholtus, 2016](https://www150.statcan.gc.ca/n1/pub/12-001-x/2016001/article/14538-eng.htm)). Here it is written from its description, with the settings that suited it best.
- Two later papers come closest to what Qidra does. In [Scholtus (2013)](https://www150.statcan.gc.ca/n1/pub/12-001-x/2013001/article/11825-eng.htm) a correct number may break a rule. In Scholtus (2016) the method counts operations, such as two numbers that were exchanged, instead of changed numbers. Qidra's operations are the slips of a person who reads ٠١٢٣ and types 0123, and a rule that stays broken becomes a question for a team.
- Undoing a simple typing error so that a balance holds again: [Scholtus (2009)](https://www.cbs.nl/nl-nl/achtergrond/2009/48/automatic-correction-of-simple-typing-errors-in-numerical-data-with-balance-edits), now `correct_typos` in the R package [`deductive`](https://search.r-project.org/CRAN/refmans/deductive/html/correct_typos.html). It needs balances that hold exactly, up to rounding, and most rules of a kitchen hold only roughly. The full report has it too.
- Asking again only the answers that are probably wrong: [Usher (Chen and others, 2010)](https://tap2k.org/papers/ICDE10_conf_full_646.pdf), tested on a survey and on the intake forms of a clinic in Tanzania. It learns from earlier forms and takes a wrong value to be random. Here there are no earlier forms, only the rules of the work, and a slip has a shape.
- A number that can be calculated from two others works as a check. In an experiment of Wiseman and others (2013), told again in [their paper of 2015](https://research.gold.ac.uk/17451/1/VisualChecks.pdf), people who were asked to double-check their typing caught 36% of their errors. With such a number in the task, all errors were caught.
- Weighing a slip as a probability comes from spelling correction: [Kernighan, Church and Gale (1990)](https://aclanthology.org/C90-2036/).

## Files

| file | what it does |
| --- | --- |
| `index.html` | the simulator: the day, the camps, the store. Change any number and everything follows |
| `copy.html` | copy a page yourself |
| `src/world.js` | invents a month: the plan, the store, the pots, the trays, the camps, the losses |
| `src/slips.js` | types the paper into a file, with slips, and knows how to undo them |
| `src/rules.js` | what must agree in a kitchen |
| `src/check.js` | finds the line to read again |
| `experiments/` | `npm run compare` and `npm run form` print the two reports, about a minute each |
| `tests/` | `npm test` needs Node 20 or newer and no packages |

MIT licence. The fonts keep their own licence (`fonts/OFL.txt`).
