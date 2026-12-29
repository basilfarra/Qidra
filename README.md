# Qidra قدرة

[![tests](https://github.com/basilfarra/Qidra/actions/workflows/tests.yml/badge.svg)](https://github.com/basilfarra/Qidra/actions/workflows/tests.yml)

**Which line should I read again?**

Qidra simulates the daily data work that I did in a relief kitchen: paper records are typed into a file, compared with the plan, and checked before the report goes out. The kitchen, its numbers and its losses are invented. Nothing here is a report about the place where I worked.

The checker in it names the number that was probably typed wrongly, and it asks about a difference that no typing mistake explains. It never sees the paper, and it also works on other registers that were copied by hand.

- **[Open the simulator](https://basilfarra.github.io/Qidra/)**: a month in the invented kitchen
- **[Check your own register](https://basilfarra.github.io/Qidra/own.html)**: copy a table from Excel and paste it

There is nothing to install, and what you paste stays on your computer. The pages speak English and Arabic. To use them without internet, download the folder and open `own.html` or `index.html`.

## The work behind it

From October 2025 to August 2026 I was a MEAL & Data Management Assistant in a large relief kitchen in Gaza. MEAL stands for monitoring, evaluation, accountability and learning. It is the part of aid work that checks whether what was planned is what really happened.

My part was the numbers. Every day I

- typed the paper records into Excel: what was cooked, what was sent out and what was left in the store
- compared them with the weekly meal plan, and worked out what the next day needed
- checked the file before the report went out, and told the supervisors and the teams what did not agree

When two numbers do not agree, there can be two very different reasons. One of them was typed wrongly, or food is really missing. In a spreadsheet both look the same, and in any register it does harm to take one for the other:

- **A typing mistake taken for a loss** makes an honest team explain food that was never missing.
- **A loss taken for a typing mistake** disappears. Somebody changes a number until the sheet agrees, and nobody looks for the food. Missing trays are meals that did not arrive.

A typing mistake needs one more look at the paper. A loss needs a question to the right team. I built Qidra to tell the two apart.

The problem is wider than aid work. When the stock records of 37 shops of one company were compared with the shelves, 65% of nearly 370,000 records were wrong ([DeHoratius and Raman, 2008](https://doi.org/10.1287/mnsc.1070.0789)).

## Check your own register

[![A stock card of 14 days. Issued on 5/11 is marked: 84 was typed, 48 would fit, two digits changed places. On 8/11 the stock that is left is 35 less than it should be, and no typing slip explains it. Beside the table are the two rules that were found in the numbers.](docs/own.png)](https://basilfarra.github.io/Qidra/own.html)

1. Copy a table from Excel with its headings and paste it into [the page](https://basilfarra.github.io/Qidra/own.html).
2. The page finds in the numbers which columns must agree: a total, a balance that is carried on, or two numbers that grow together.
3. It names the number to read again, or the difference to ask about. You look at the paper and decide.

One habit makes this work: **type the totals as they stand on the paper.** A total that Excel works out always agrees, and then it catches nothing.

## One day, two differences

This is how the two are told apart. The kitchen, the camps, the numbers and the losses are invented.

A page of the paper register was typed into a file. The file says that 14,809 trays were filled, and 952 of them are in nobody's line. Two camps have only about half of their share:

| | tents | share of the trays | in the file |
| --- | ---: | ---: | ---: |
| Camp 7 | 320 | about 945 | 494 |
| Camp 10 | 380 | about 1,120 | 612 |

One of these two numbers was typed wrongly. The other one is right, and the trays are really gone. Which line would you read again?

**Camp 7.** 494 is 944 with two digits changed places, and 944 is its share. No common slip turns a number near 1,120 into 612. So Camp 10 is not a line to correct. It is a question for the distribution team.

[The simulator](https://basilfarra.github.io/Qidra/) starts on this day and does this for all 33 lines of a page. It follows the work described above: the page of the day, the trays for each camp, and the store against the weekly plan. Change any number and see whether it is caught.

![The page of this day. Qidra marks Camp 7 and suggests 944. Once it is corrected, one question is left, for the distribution team. Then Camp 3 is typed as 357 instead of 537, and that line is marked at once.](docs/qidra.gif)

## How a page can check itself

A register says most things more than once. The pots tell how many trays to expect and how much rice was used. The rice that was used tells what is left in the store. The trays that were filled are the trays that the camps received, and the tents tell how much each camp should get.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/rules-dark.png">
  <img src="docs/rules-light.png" alt="The numbers of this day and the four rules between them. 595 pots make about 14,875 trays, and 14,809 were filled: this holds. They need about 2,380 kg of rice, and 2,300 kg were used: this holds. 11,458 kg less 2,300 kg leave 9,157 kg: this holds. The camps and the trays kept add up to 13,857: 952 trays are missing.">
</picture>

On this day three of the four rules hold, so the pots, the trays filled and the rice are most likely right. The fourth is broken, and the search is down to the camps.

- **One number that breaks several rules is wrong.** A loss breaks one.
- **When a slip and a loss break the same rule, the digits decide**, as they did for Camp 7 and Camp 10.
- **Digits are confused as they look on the paper.** A register in ٠١٢٣٤٥٦٧٨٩ is typed as 0123456789, and there ٥ looks like 0 and ٦ looks like 7.

[How the checker decides](docs/method.md) has the formulas and the numbers that were chosen by hand.

## Does it work?

On invented registers, yes. The largest test has 100 months with mistakes and 450 real losses. A simulated person reads every line that Qidra names, corrects it from the paper, and looks again until no line is left to read:

| 2,800 pages of 33 lines | typed by a person | read by a machine |
| --- | ---: | ---: |
| pages with a number off by 5% or more | 22% | 46% |
| the same after the review | 1% | 1% |
| lines read again on a page | 0.8 | 1.4 |
| real losses left as a question | 448 of 450 | 448 of 450 |
| questions without a loss behind them | 0 of 448 | 2 of 450 |

Both columns are simulated. The typist on the left makes the kinds of slip that [a study](https://www-users.york.ac.uk/~pc530/pubs/Wiseman_HCI2011.pdf) counted, in about 1 of 100 numbers. The machine on the right makes the mistakes of a small network that learned to read handwritten ٠١٢٣ and reads 99 of 100 digits correctly.

- **It saves reading.** A good spreadsheet turns broken rules red. Reading every line behind a red formula ends with an equally good file, but takes 2.6 and 3.6 lines on a page.
- **It finds the wrong line, and it knows when no line is wrong.** On a page with one slip of the study, the first line it names is the mistyped one 96 times in 100. The usual method of official statistics reaches 95. But that method blames a number every time, also when food is really missing.
- **A machine needs the check more than a person.** 99 of 100 digits sounds safe, but a page has more than 100 digits, and 70 of 100 pages came out with a wrong number.
- **A tidy form catches less.** Five lines of the page could be worked out from the others. When the form leaves them out, the losses that are noticed in the store fall from 83 of 100 to none.
- **It is not tied to a kitchen.** Nobody told it the rules of stock cards, stock lists, water points and cash books. It found them in at least 99 of 100 tables, and with one mistyped number in the table it pointed at the right place in at least 98 of 100.

[The results](docs/results.md) have all the tables, and what each test leaves open.

## What it keeps to

- It never changes a number by itself. The person reads the paper and decides.
- A number that can only be estimated is not offered as a correction.
- An empty line is unknown. It is not counted as zero.
- A difference is a question for a team. It is not proof of a loss, and it names no person.

## Limits

- No real register was used, and no organisation has used the checker. The months, the losses and the tolerances of the rules are invented, and the person in the review never misreads the paper.
- No measurement was found of how people mistype a register written in ٠١٢٣. [The copying page](https://basilfarra.github.io/Qidra/copy.html) is made to measure it, and [the plan](docs/study.md) says how. It has not been carried out. It is the next step.
- The machine in the test reads single, clean digits. A photographed page is harder.
- Very small slips stay hidden. A camp typed as 296 trays instead of 295 breaks no rule.
- A table must repeat itself somewhere. A list in which no number follows from the others cannot be checked.

## What is old here, and what seems to be new

Finding a wrong number is an old problem, and Qidra stands on older work:

- The usual method of official statistics, which checks numbers against rules, goes back to Fellegi and Holt (1976).
- Banks look at the shape of a possible slip when the amounts of a transaction do not balance ([a patent of 2000](https://uspto.report/patent/grant/6125196)).
- Rules can be found in the numbers of a spreadsheet ([Kolb and others, 2017](https://doi.org/10.1007/s10994-017-5640-x)), and tools such as [footcheck](https://github.com/hassaanop-commits/footcheck) check tables from PDF files against their own totals.

Qidra starts from another question: is a number wrong, or is something missing? A search in December 2026 did not find these elsewhere, which does not mean that nobody has done them:

- a test of how well the two can be told apart, and a question for a team when no slip fits
- the slips between a paper in ٠١٢٣ and a file in 0123
- a test of which numbers a paper form has to keep because they catch mistakes

[Related work](docs/related.md) says what each of them did and where Qidra differs.

## Where it comes from

The question is older than the kitchen. In 2016, as an intern at the Municipality of Khan Younis, I validated and synchronised data between MySQL and Oracle: two records of the same thing that had to agree. Two other projects of mine ask it of other records: a [complaints register](https://github.com/basilfarra/CFM-Data-Quality-Tracker) that is checked against its own dates and rules, and [ScholarForge](https://github.com/basilfarra/Scholar-Forge), which checks that the evidence for an application can be found in the CV.

Qidra was built after both jobs and was never used in either place. It contains none of their files, forms, records or names. Only the way of working and the size of the kitchen follow my experience.

Qidra is a Palestinian rice dish, named after the pot it is cooked in. With other vowels the same letters mean "ability".

## Questions, mistakes and ideas

Qidra is made and looked after by [Basil Al-Farra](https://github.com/basilfarra). The code was written with the help of Claude (Anthropic).

Did it name the wrong number, or miss one? [Open an issue](https://github.com/basilfarra/Qidra/issues) and say what kind of table it was. Please leave out real names and numbers: an invented table with the same problem is the best help. To cite the project, use "Cite this repository" on its GitHub page.

## Files

| file | what it does |
| --- | --- |
| `own.html` | check your own table |
| `index.html` | the simulator: the day, the camps, the store |
| `copy.html` | copy a page yourself, and see whether your slips are found |
| `src/check.js` | finds the number to read again, in any register |
| `src/find.js`, `src/table.js` | read a pasted table and find its rules |
| `src/rules.js`, `src/world.js` | what must agree in a kitchen, and an invented month of it |
| `src/slips.js` | the typing slips, and how to undo them |
| `experiments/` | `npm run compare`, `review`, `form` and `tables` print the four reports, about two minutes at most for each |
| `tests/` | `npm test` needs Node 20 or newer and no packages |

MIT licence. The fonts keep their own licence (`fonts/OFL.txt`).
