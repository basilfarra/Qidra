# Results

All of this was measured on invented months and tables, not on a real register. The slips come from two typists. One makes the slips that Qidra has on its list. The other makes the slips that [Wiseman, Cairns and Cox (2011)](https://www-users.york.ac.uk/~pc530/pubs/Wiseman_HCI2011.pdf) counted when people typed numbers, and Qidra does not know most of those kinds. That is the harder test.

The months and tables of these runs were not used while Qidra was being built.

## After the review, what is left is real

100 months with mistakes and 450 real losses. A simulated person reads every line that Qidra names, corrects it from the paper, and looks again until no line is left to read. This person never misreads the paper.

| 2,800 pages of 33 lines | typed by a person | read by a machine |
| --- | ---: | ---: |
| pages with a number off by 5% or more | 22% | 46% |
| the same after the review | 1% | 1% |
| lines read again on a page | 0.8 | 1.4 |
| lines read again with formula alerts | 2.6 | 3.6 |
| real losses left as a question | 448 of 450 | 448 of 450 |
| questions without a loss behind them | 0 of 448 | 2 of 450 |

"Formula alerts" is a good spreadsheet in which broken rules turn red. Reading every line behind a red formula ends with an equally good file, and it takes about three times the reading.

The left column has the slips of the study, in about 1 of 100 numbers. The right column has the mistakes of a small network that reads the page digit by digit ([`experiments/handwriting`](../experiments/handwriting)). It learned from 60,000 handwritten digits and read 99 of 100 others correctly. That sounds safe, but a page has more than 100 digits, and 70 of 100 pages came out with a wrong number. Large AI models read whole pages, and their mistakes are harder to see: in a test of 18 models, 63% to 91% of a model's mistakes came from what it expected to read ([WildHandBench, 2026](https://arxiv.org/abs/2608.22959)). Such a number looks right. A broken rule does not care how it looks.

Small mistakes stay. After the review, 5 of 100 typed pages and 33 of 100 pages read by the machine still had a number that was a little off ([full report](../experiments/review.txt)).

## It finds the wrong line as often as the usual method does

How often is the mistyped number in the first line that is read again?

| the first line read is the mistyped one | slips it knows | slips counted in a study |
| --- | ---: | ---: |
| from top to bottom | 3% | 3% |
| formula alerts, all rules | 65% | 71% |
| fewest changes (Fellegi, Holt) | 92% | 95% |
| **Qidra** | **98%** | **96%** |

Each page has 33 lines and one slip that changes its number by 5% or more. "Fewest changes" is the usual method of official statistics: change as few numbers as possible until every rule holds.

In the harder test on the right, Qidra is hardly better than the usual method.

## It also knows when no line is wrong

Now food was lost, and every number was typed correctly. The usual method has one answer for every page: a number is wrong. Qidra asked the right team at once about 81 of 100 losses from the store and 96 of 100 on the road. For most of the others it wanted to see one line first, and after that look it asked about 97 and 100 of 100 ([full report](../experiments/compare.txt)).

## The numbers a tidy form would drop are the ones that catch mistakes

Five of the 33 lines could be worked out from the others: the trays filled, and what is left of each item in the store. Somebody who tidies up the form would remove them.

| what the paper asks for | whole page | without the five lines |
| --- | ---: | ---: |
| slips it knows | 98% | 79% |
| slips counted in a study | 94% | 88% |
| losses in the store | 83% | 0% |
| losses on the road | 93% | 81% |

The first two rows are again the share of slips found in the first line. The last two are the real losses that were noticed at all. The usual method needs these five lines too, so this does not depend on Qidra ([full report](../experiments/form.txt)). A database avoids storing a number that can be calculated. On paper, that number is the check.

## It works for other registers, and finds their rules by itself

Two kinds of stock card, a stock list with a row for each item, water points with totals on both sides, and a cash book: 1,000 invented tables of each kind and each test, with 10 to 60 rows. Nobody told Qidra their rules, and it found them in at least 99 of 100 tables. It marked almost nothing in a table without a mistake.

**One mistyped number.** It pointed at the right row, or at the row after it to which the balance is carried, in at least 98 of 100 tables. Which number of that row is wrong is harder to say. In a balance any of them could be, and only the digits tell them apart. With the slips of the study it named the mistyped number first in 43 to 78 of 100 tables. Where two totals cross, it always did.

**One real loss.** It asked about the right row at once in at least 94 of 100 tables. In the others it wanted to see a number first, and asked after that ([full report](../experiments/tables.txt)).
