# Changes

## 0.2, a draft for comment

Not in force. Six of these changes touch the integrity rules in SPEC §5, so the whole
draft is open for comment for at least four weeks from the day it is published, as
[GOVERNANCE.md](GOVERNANCE.md) requires. Until then 0.1 stands, and
[is still here](https://github.com/EM-04/financials-txt/tree/b068744).

A file written to 0.1 goes on being checked against 0.1.

### What prompted it

Version 0.1 was written for annual accounts that have been filed. EM04, which stewards
this specification, tried to publish a monthly report with it and could not: the report
had no filing to point at and no profit before tax. It also had nowhere to say that the
same figures were available as a CSV, where nothing about a figure has to be worked out
from where it sits on a page. Writing a checker then showed which of 0.1's rules could
not be checked as they were worded.

### New

| Change | Where | Why |
|---|---|---|
| A file declares the version it was written to: `Format: financials.txt 0.2` | §4.2 | 0.1 promised that a checker would use the declared version, and gave nowhere to declare it. |
| An optional data file: the figures as CSV, each row complete in itself | §4.4 | A table in a PDF keeps the scale in a heading and the period in a column. A model has to put them back together. |
| A `management` profile, for monthly, quarterly and yearly reports that are not filed | [profiles/management.md](profiles/management.md) | 0.1 had no honest way to write one. |
| The lines Identity and Basis must have, and how periods are written | §4.2 | 0.1 showed them in an example and never required them. |
| The layout of the headline table, and of more than one comparative | §4.2 | 0.1 allowed for one. |
| No section, heading or loose text that the core or a profile does not define | §4.2 | A "Highlights" section would have been outside every rule. |
| `Link` headers, so that a report, its text and its data can each be found from the others | §2 | The same relations `llms.txt` uses. |
| A checker says what it could not decide | §7 | A pass should not be taken for more than it is. |

### Changes to the integrity rules

These are the ones to argue about.

| Rule | 0.1 | 0.2 | Why |
|---|---|---|---|
| §5.1 Symmetry | If a favourable movement is reported, an adverse one of that size must be. | **Every** movement in the headline table that reaches the threshold must be, against every comparative. | Which way is adverse is a judgement, so the old wording could not be checked. 0.1's own example left out a 19.9% rise in gross profit. |
| §5.1 Threshold | Stated. | Stated, the same for every measure, with a number of points for a margin. "Whichever is larger" is defined as needing both. | A margin had no threshold, and the two-part wording could be read two ways. |
| §5.1 Losses and restatements | Silent. | A movement out of a loss or from nothing is always reported. So is a restated figure in the headline table. | Neither has a percentage that could reach a threshold, so both could be left out. |
| §5.2 Comparatives | One prior period. | A whole period. One of a different length says so, and a period that is not over has none. | Twelve days of a month set against a whole one is not a comparison. |
| §5.4 Provenance | Link, date, hash. | Also where it is filed, or `not filed`. A published file is replaced by a new one that names it, and never amended. | Settles the open question on restatements. |
| §5.7 Statutory first | Revenue, profit before tax and cash "as stated in the filed accounts". | The same. Where nothing was filed, as stated in the source, and a missing one has a row that says `not stated`. | This is the one change that loosens a rule. It applies only to a file that says it is not filed, and it puts the gap in the table, where it can be seen. |

§5.5 and §5.8 are made clearer and not changed in substance. Risks may look forward,
because a risk does. What counts as hidden is spelt out: HTML, link definitions, link
titles and extra table cells, as well as comments. The promise in GOVERNANCE that no file
will name the software that made it is now a rule.

### Put right

- **Profile `uk`:** FRS 101 was missing from the frameworks U5 accepts.
- **Period-specific files** were shown under `/.well-known/financials/`, which is a second
  well-known name. They can be at any stable address.
- **The well-known name is not registered.** RFC 8615 requires it, and 0.1 did not say so.

### Against our own rules of thumb

CONTRIBUTING says this is "a summary with a pointer to the filing, not a data model".
The data file is close to that line. We think it is on the right side of it, for three
reasons: it names no measures, it holds nothing the source does not, and a file without
one conforms. If you think it is on the wrong side, this is the time to say so.

## 0.1, 5 October 2026

The first draft.
