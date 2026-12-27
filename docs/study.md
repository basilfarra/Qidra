# A plan to measure real slips

**Nothing in this plan has been carried out yet.**

## The question

A register is written in ٠١٢٣ and typed as 0123. Do people make other slips, or more of them, than when the paper is already in 0123? And does Qidra find the slips of real people as well as the invented ones?

A short search in December 2026 found one study near this question, [a pilot in rural India](https://www.infona.pl/resource/bwmeta1.element.ieee-art-000006887812) that compared typing numbers in English and in Marathi or Assamese digits. It found none for ٠١٢٣. That does not mean that none exists.

## What is expected

1. More slips between digits that look alike (٥ typed as 0, ٦ typed as 7) when the paper is in ٠١٢٣.
2. Of the slips that change a number by 5% or more, Qidra points at nine of ten or more in the first line. A clearly lower share means that the invented slips were too easy.

## What people do

- Each person opens `copy.html` and copies four pages, 132 numbers. Two pages are in ٠١٢٣ and two in 0123, in a random order.
- They type at their usual speed. They may correct a slip when they notice it, but they do not go back to check.
- The page keeps, for every number: what the paper says, what was typed, when, and how often something was deleted. It also keeps two answers: which digits the person writes by hand, and how often they copy numbers.
- Nothing is sent anywhere. The person saves the file and hands it over.

## Who

Adults who read both kinds of digits. The first round is a pilot with 10 to 20 people. With 20 people there are 2,640 numbers, and at one slip in a hundred that is about 26 slips. This is enough to see how often slips happen and to plan a larger study. It is too few to compare rare kinds of slip.

## Rules for taking part

- Everybody is told what is kept and why, takes part freely, and can stop at any moment.
- No name, no place and no contact is kept.
- Nobody is asked whose marks, work or aid depends on me.
- Before people other than me take part, I ask the university whether the study needs its approval.

## How it is counted

`node experiments/copies.js` reads the files in `data/copies` and prints, for each kind of digits: the share of wrong numbers with its 95% interval, the kinds of slip, the seconds for one number, and what Qidra pointed at, asked about or missed. The script was written before any page was copied.

## What it will not show

- The pages use fonts that imitate handwriting. Real handwriting is harder to read. A second round should use photographs of pages written by hand, with invented numbers.
- People who know that they are watched may type more carefully than at the end of a working day.
