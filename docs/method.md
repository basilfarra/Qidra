# How the checker decides

A page is a list of numbers $x_1, \dots, x_n$. The rules of the work tie them together. The page can be seen as a code: a wrong number breaks some of the rules, and the set of broken rules says where to look, as a check digit does for an account number. The difference is that these rules were never designed as a code, and most of them hold only roughly.

The usual method of official statistics changes the fewest numbers that make every rule hold (Fellegi and Holt, 1976). Qidra keeps this idea and adds two things. A slip has a shape (section 2), and a broken rule may be telling the truth (section 4).

Every mistake and every loss breaks its own set of rules. In the kitchen:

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

One number that breaks several rules is wrong, because a loss breaks one. When a slip and a loss leave the same trace, the digits have to decide.

## 1. The rules speak against the file

Rule $k$ has a gap $g_k(x)$ and a tolerance $t_k(x)$. For example, 600 pots of rice and lentils need 2,400 kg of rice, give or take 1.5% and 4 kg. What the rule says against the file is

$$c_k(x) = w_k \cdot \min\left(\tfrac{1}{2}\left(\frac{g_k(x)}{t_k(x)}\right)^2,\ 12\right)$$

Up to the limit this is the logarithm of a normal density. The limit keeps one broken rule from proving more than odds of $e^{12}$, because a rule can also be broken by a real loss.

## 2. A slip has a shape

For a typed number $x_i$ the checker lists every number $v$ from which a common slip leads to $x_i$: two digits exchanged, a digit that looks like another, a neighbouring key, a digit left out or typed twice, sacks instead of kilograms, or the number of the line above. The chance $p(x_i \mid v)$ is the share of that kind of slip, divided by the number of ways in which it can change $v$.

## 3. Belief

The belief that $v$ was meant is the logarithm of the odds between "this slip happened" and "nothing happened":

$$B(v) = \sum_k \left[c_k(x) - c_k(x_{i \to v})\right] + \ln\frac{0.01 \cdot p(x_i \mid v)}{0.99}$$

A slip is reported when $B(v) > 1$. The page then shows the line, the number that would fit, and the kind of slip.

## 4. When no slip fits

The checker also tries the values that would satisfy one of the rules exactly, with the small chance $10^{-4}$. Such a number is reported as wrong only when a loss cannot explain the difference:

- more left a place than could have been there, or
- the new value mends at least two rules that were broken.

Otherwise the difference is not blamed on the typing. It becomes a question.

Sometimes a common slip and a real loss explain the same difference. Then the checker names the line first. To look at one line on the paper takes a moment, and to ask a team about missing food by mistake costs more. If the line was right, the person says so, and the question comes next.

Some differences belong to no line, such as 60 trays that are in nobody's line although no camp is clearly short. A small mistake in any camp can cause this. The page then marks up to three lines in which the difference would fit best, and when they have been read, the next ones.

## 5. One loss, two signs

Trays lost on the road appear twice: in nobody's line, and in a camp that is below its share. This is one event. The trays that a short camp explains are therefore not counted against the page a second time.

## 6. Order

The checker works on a copy of the file. It sets the most doubtful number right, looks again at that day and its neighbours, and goes on until no belief is above the limit. Empty lines stay empty, and the rules that need them stay silent. Their values are estimated at the end and shown as estimates.

A rule that is still broken by more than four tolerances is a question for its team. The page names the line that the rule is about and marks the other lines behind it.

## 7. When nobody tells the rules

For a pasted table, `src/find.js` looks for the rules in the numbers. For every column it tries the neighbouring columns that could add up to it, and every way to add and subtract up to five near columns and the column's own value in the row above. It also looks for a last row that adds up the others, and for columns that grow with another one.

A rule is taken when

- it holds in at least 70% of the rows in which something happened (85% when it only says that two columns are equal), so a few mistakes do not hide it
- the chance that any of the rules that were tried holds so often by accident is below 1 in 100
- every column in it is needed, and it does not follow from the rules that were taken before

The same rule can be written in several ways. The page shows a plain sum, or the result that stands after its parts. The person sees the rules and can switch off a wrong one.

In a plain table a zero mostly says that nothing happened, so it is not read as a slip.

## Numbers that were chosen by hand

They were set while looking at invented months and were not learned from data. The months of the final reports were not used for this.

| | |
| --- | --- |
| how often a typed number is wrong | 1% |
| the most that one broken rule can say | 12 |
| belief from which a slip is reported | 1 |
| tolerances from which a rule is broken | 4 |
| shares of the kinds of slip | `KINDS` in `src/slips.js` |
| tolerances of the rules | `src/rules.js` |
| when a rule is taken in a pasted table | the first lines of `src/find.js` |

## What it cannot do

- Two slips that cancel each other leave no trace.
- A slip inside the tolerance leaves no trace. Between the kitchen and the camps that is up to about 12 trays in a day.
- It weighs one number at a time. Two lines typed in each other's place are often missed. When their numbers are far apart, they appear as two slips or as two questions.
