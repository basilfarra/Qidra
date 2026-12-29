# Related work

Notes from a search in December 2026, made with the help of Claude, and where Qidra differs. Other work may have been missed.

## Checking numbers against rules

- "Fewest changes" is the method of I. P. Fellegi and D. Holt, *A systematic approach to automatic edit and imputation*, Journal of the American Statistical Association 71 (1976), pages 17 to 35. It is still the basis of most automatic editing in official statistics ([Scholtus, 2016](https://www150.statcan.gc.ca/n1/pub/12-001-x/2016001/article/14538-eng.htm)). Here it is written from its description, with the settings that suited it best (`experiments/fewest.js`).
- Two later papers come closest to what Qidra does. In [Scholtus (2013)](https://www150.statcan.gc.ca/n1/pub/12-001-x/2013001/article/11825-eng.htm) a correct number may break a rule. In Scholtus (2016) the method counts operations, such as two numbers that were exchanged, instead of changed numbers. Qidra's operations are the slips of a person who reads ٠١٢٣ and types 0123, and a rule that stays broken becomes a question for a team.
- Undoing a simple typing error so that a balance holds again: [Scholtus (2009)](https://www.cbs.nl/nl-nl/achtergrond/2009/48/automatic-correction-of-simple-typing-errors-in-numerical-data-with-balance-edits), now `correct_typos` in the R package [`deductive`](https://search.r-project.org/CRAN/refmans/deductive/html/correct_typos.html). It needs balances that hold exactly, up to rounding, and most rules of a kitchen hold only roughly. The [full report](../experiments/compare.txt) has it too.
- Banks met the same problem with cheques: the amounts of a transaction do not balance, so one of them was keyed or read wrongly. US patents [5,987,437](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/5987437) and [6,125,196](https://uspto.report/patent/grant/6125196) try exchanged digits, an extra digit and digits that are often taken for one another. The second one, granted in 2000, ranks the amounts by how likely each of them is the wrong one. Nothing else that was found comes closer to the way in which Qidra weighs a slip. But a bank takes for granted that some amount is wrong. In a store the balance may be telling the truth.
- [footcheck](https://github.com/hassaanop-commits/footcheck) checks tables that were taken from PDF files or read by a machine against their own totals. It finds the totals, points at the cell that does not fit, and names slips such as exchanged digits or digits that a machine confuses. It is a command-line tool for printed reports.
- [CheckCell (Barowy, Gochev and Berger, 2014)](https://people.cs.umass.edu/~emery/pubs/oopsla045-barowy.pdf) is an add-in for Excel that colours the numbers with an unusual effect on the formulas. It needs formulas, and it does not say which number would fit.
- Asking again only the answers that are probably wrong: [Usher (Chen and others, 2010)](https://tap2k.org/papers/ICDE10_conf_full_646.pdf), tested on a survey and on the intake forms of a clinic in Tanzania. It learns from earlier forms and takes a wrong value to be random. Here there are no earlier forms, only the rules of the work, and a slip has a shape.

## Finding the rules in the numbers

- [Kolb, Paramonov, Guns and De Raedt (2017)](https://doi.org/10.1007/s10994-017-5640-x) find the formulas of a spreadsheet in its values, for many kinds of formula. Qidra looks for four kinds only: a total, a balance, a balance carried to the next row, and two numbers that grow together. But it must find them in a table that already has mistakes in it, so a rule only has to hold in most rows.

## How people mistype numbers

- [Wiseman, Cairns and Cox (2011)](https://www-users.york.ac.uk/~pc530/pubs/Wiseman_HCI2011.pdf) collected 350 errors of 20 people and counted their kinds. The harder tests of Qidra use these counts (`experiments/measured.js`).
- A number that can be calculated from two others works as a check. In an experiment of Wiseman and others (2013), told again in [their paper of 2015](https://research.gold.ac.uk/17451/1/VisualChecks.pdf), people who were asked to double-check their typing caught 36% of their errors. With such a number in the task, all errors were caught.
- Weighing a slip as a probability comes from spelling correction: [Kernighan, Church and Gale (1990)](https://aclanthology.org/C90-2036/).

## Machines that read handwriting

- [WildHandBench (2026)](https://arxiv.org/abs/2608.22959) tests 18 AI models on difficult handwriting. The best one reached 72%, and people reached 77%. Most mistakes of the models came from what they expected to read, not from what was written.
- The network in `experiments/handwriting` learned from MADBase, 70,000 digits written by 700 people in Egypt, in the [copy of M. Loey](https://github.com/mloey/Arabic-Handwritten-Digits-Dataset). They are single, clean digits, so it reads far better than any model reads a real page.

## Records that do not match the shelf

- [DeHoratius and Raman (2008)](https://doi.org/10.1287/mnsc.1070.0789) compared nearly 370,000 stock records of 37 shops with what was in the shop, and 65% were wrong. Such studies ask how often records are wrong and what it costs. Qidra asks a smaller question: this record is wrong, so is it the typing or the stock?
