# financials.txt: core specification

Version 0.2 · draft for comment · not yet in force

What changed from 0.1, and why, is in [CHANGES.md](CHANGES.md).

An agreed, plain-text way for a company to hand its published financial results to a
language model, written to be read by a model and by a person.

## 1. Why this exists

Annual reports are written to persuade, and everyone involved knows it. By convention
they open with a section that makes the case (highlights, a chair's statement, measures
the company has chosen and named itself) and then move to the financial statements.
Nothing in that is wrong, and the figures are all published. But they are complex, and
the narrative in front of them is written to be read first.

A growing share of readers skip it. They give the document to a language model and say
*analyse this*, and the model reads past the narrative to the statements whatever the
company publishes.

`financials.txt` is an agreed way for a company to hand its results to that model. It
says what the document is, where its figures are, what they are, and what the company's
people say about them, in a form that cannot tilt the reading. The analysis is left to
the reader's model; the file gives it an accurate place to start.

A file like this could easily become a press release. If a company could publish a
flattering summary that a model then treated as authoritative, readers would be worse
off than they are now. A file written to be given to a model is also the obvious place
to try to steer one. The rules in §5 exist to prevent both, and a file that breaks any
of them does not conform.

### Relationship to existing formats

| Format | What it is for | How it differs |
|---|---|---|
| XBRL / iXBRL | Structured filing for regulators | Verbose XML built to be extracted by rule. It makes a poor prompt. |
| [xBRL-CSV](https://www.xbrl.org/Specification/xbrl-csv/REC-2021-10-13/xbrl-csv-REC-2021-10-13.html) | The same structured data, as tables | Needs a metadata file and a taxonomy beside it. The data file in §4.4 borrows its way of writing periods, and is not an xBRL-CSV report. |
| The annual report PDF | The authoritative, designed document | Designed for print, so its structure is visual. |
| [llms.txt](https://llmstxt.org) | Context for language models across a whole site | The same idea, applied here to results. |

`financials.txt` does not replace the filed accounts. It points at them, and can be
checked against them. Where the figures were never filed, as in a monthly report, it
points at the report they come from and says that nobody has filed it (§5.7).

## 2. Location and discovery

```
https://example.com/.well-known/financials.txt
```

A publisher **SHOULD** also link it from `/llms.txt`, and **MAY** serve period-specific
files at any stable path, with `/.well-known/financials.txt` always resolving to the
most recent:

```
https://example.com/financials/2026-annual.txt
```

Served as `text/markdown; charset=utf-8`.

The page or PDF of the results **SHOULD** point to the file with a standard link
relation, as `llms.txt` does, so that whoever is given one can find the other. A data
file (§4.4) is an alternate form of the same results:

```
Link: </financials/2026-annual.txt>; rel="describedby"; type="text/markdown",
      </financials/2026-annual.csv>; rel="alternate"; type="text/csv"
```

Results that are not public, such as a monthly report sent to lenders, do not belong at
`/.well-known/`. The file is served beside the report, to the people the report is for.

> **Not yet registered.** RFC 8615 requires a new well-known name to be registered with
> IANA. `financials.txt` has not been. Until it is, the location is a proposal.

## 3. Format

Markdown, the same choice [llms.txt](https://llmstxt.org) makes and for the same
reasons: a person can read it, a program can parse it without a library, and version
control shows every change to a published file.

Headings are the structure. A consumer **MUST** locate sections by heading, never by
position.

The figures a reader is meant to compute with **MAY** also be given as CSV, in a second
file that this one names (§4.4). The Markdown stays complete on its own.

## 4. Document structure

### 4.1 Example

````markdown
# Norwood & Kite Design Ltd

> Annual results for the year ended 30 September 2026. Audited. Figures in GBP, in full.
> Published 4 October 2026. Prepared from the filed accounts; see Source.

## Identity
- Legal name: Norwood & Kite Design Ltd
- Jurisdiction: United Kingdom (England and Wales)
- Company number: 09847213
- LEI: (none)
- Ticker: (unlisted)

## Basis
- Format: financials.txt 0.2
- Period: 1 October 2025 to 30 September 2026
- Comparative: 1 October 2024 to 30 September 2025
- Status: audited
- Framework: FRS 102
- Currency: GBP
- Units: in full
- Consolidation: single entity
- Profiles: core, uk

## Headline figures
| Measure | This period | Prior period | Change |
|---|---|---|---|
| Revenue | 332,890 | 268,400 | +24.0% |
| Cost of sales | 97,455 | 72,100 | +35.2% |
| Gross profit | 235,435 | 196,300 | +19.9% |
| Gross margin (derived) | 70.7% | 73.1% | -2.4 points |
| Operating expenses | 199,800 | 171,250 | +16.7% |
| Profit before tax | 35,635 | 25,050 | +42.3% |
| Cash at period end | 88,120 | 61,400 | +43.5% |

Derived: Gross margin is Gross profit divided by Revenue.

## What changed
*Movements of 5% or more, or 1 point or more of a margin.*

- Revenue rose 24.0% to 332,890. The final three months contributed 114,550, against
  72,560 in the first three.
- Cost of sales rose 35.2% to 97,455.
- Gross profit rose 19.9% to 235,435.
- Gross margin fell 2.4 points to 70.7%.
- Operating expenses rose 16.7% to 199,800.
- Profit before tax rose 42.3% to 35,635.
- Cash at period end rose 43.5% to 88,120.

## Quotes
- Hannah Norwood, Managing Director (strategic report, page 4): "We won more work this
  year than in any year before, and kept less of each pound of it."

## Outlook
*Forward-looking. Not a forecast and not a guarantee.*

- The order book at 30 September 2026 stood at 141,000, covering approximately five
  months of revenue at the current run rate.
- The strategic report identifies recruitment as the principal constraint on delivery
  capacity in the coming year.
- Hannah Norwood, Managing Director (strategic report, page 6): "Next year's measure of
  success is margin, not growth."

## Risks
- Client concentration: the three largest clients represented 46% of revenue (prior
  period 52%).
- Recruitment: delivery capacity is constrained by hiring in a competitive market.
- Margin: cost of sales has grown faster than revenue in each of the last two periods.

## Document map
*Pages in the source PDF, counting the cover as page 1.*
- Strategic report: 3-9
- Principal risks: 7-8
- Directors' report: 10-11
- Independent auditor's report: 12-14
- Primary statements: 15-18
- Notes to the accounts: 19-31

## Data file
- File: https://example.com/reports/2026-annual.csv
- SHA-256: 281b96b1d6f8e5f1f0da3168c72c101cf7d820b0dba17654ef02003e4dad85cb

## Source
- Document: https://example.com/reports/2026-annual.pdf
- Published: 2026-10-04
- SHA-256: 3f786850e387550fdab836ed7e6dc881de23001b7a4f0c9b2e5d8a6c1f3b9e02
- Filed: Companies House, 2026-10-04
- Register: https://find-and-update.company-information.service.gov.uk/company/09847213
````

### 4.2 Section requirements

| Section | Required | Notes |
|---|---|---|
| H1 company name | **MUST** | The legal name, exactly as filed. |
| Blockquote summary | **MUST** | Period, audit status, currency, publication date. |
| `## Identity` | **MUST** | Identifies the reporting entity without ambiguity. |
| `## Basis` | **MUST** | Without it, none of the figures can be interpreted. See below. |
| `## Headline figures` | **MUST** | Statutory measures, with comparatives. See §5.2 and §5.7. |
| `## Adjusted measures` | MAY | The only place an adjusted measure may appear. See §4.3 and §5.7. |
| `## What changed` | **MUST** | See §5.1. Most conformance failures happen here. |
| `## Quotes` | MAY | Verbatim and attributed. See §4.3. |
| `## Outlook` | MAY | If present, **MUST** carry the forward-looking marker. |
| `## Risks` | SHOULD | **MUST** where a jurisdiction profile requires it. |
| `## Document map` | SHOULD | Where the figures are in the source. See §4.3. |
| `## Data file` | MAY | The figures as CSV. See §4.4. |
| `## Source` | **MUST** | See §5.4. |

A profile (§6) may make an optional section required and may add sections. A profile
**MUST NOT** remove a core requirement.

A file **MUST NOT** carry a section that neither the core nor a declared profile
defines, a heading inside a section, or text outside the summary and the sections. A
"Highlights" section would be outside every rule written for the others.

#### Identity and Basis

Each of these lines **MUST** be present. Where the publisher does not have the answer,
the line says so: `Company number: (none)`, `Framework: not stated`.

| Section | Lines |
|---|---|
| `## Identity` | Legal name, Jurisdiction, Company number |
| `## Basis` | Format, Period, Comparative, Status, Framework, Currency, Units, Consolidation, Profiles |

- **Format** is the version of this specification the file was written to:
  `financials.txt 0.2`. A checker applies that version's rules and no later one's. A file
  without the line is read as 0.1, which had no way to say.
- **Period** is the days the figures cover: `1 October 2025 to 30 September 2026`, or
  `November 2026` for a whole calendar month. If the period is not over, it is the days
  so far, and says so: `1 November 2026 to 12 November 2026, part of November 2026`.
- **Comparative** is written the same way. Where there is more than one they are
  separated by semicolons. Where there is none, the line says `none` and why.
- **Status** is `audited`, `reviewed` or `unaudited`.
- **Currency** is the ISO 4217 code.
- **Profiles** is `core`, then any others the file follows (§6).

#### Headline figures

One row for each measure: its name, the figure for the period, then for each comparative
its figure and the change. The columns are headed `This period` and `Prior period`, or
with the periods as `## Basis` writes them. With more than one comparative they **MUST**
be headed with the periods.

A derived figure, such as a margin, has `(derived)` after its name, and the line under
the table says what it was derived from (§5.3). A change between two percentages is given
in points. A change from nothing, or from a loss, is not a percentage, and the cell says
`n/a`. There is one table.

```markdown
| Measure | November 2026 | October 2026 | Change | November 2025 | Change |
|---|---|---|---|---|---|
| Revenue | 35,150 | 37,400 | -6.0% | 23,900 | +47.1% |
| Gross profit | 23,910 | 26,380 | -9.4% | 16,850 | +41.9% |
| Gross margin (derived) | 68.0% | 70.5% | -2.5 points | 70.5% | -2.5 points |

Derived: Gross margin is Gross profit divided by Revenue.
```

#### What changed

Each entry begins with the measure's name as the table gives it, and gives the same
change the table does. §5.1 says which movements must be here and §5.8 in what order.

### 4.3 Adjusted measures, quotes and the document map

#### Adjusted measures

Each entry gives the measure's name with every abbreviation written out, a definition in
plain words, a prior-period comparative, the nearest statutory measure with its own
comparative, and the page where the source reconciles the two:

```markdown
## Adjusted measures
- Adjusted operating profit: 48.2m (prior period 41.0m). Operating profit before
  restructuring costs and the amortisation of acquired intangibles. Statutory operating
  profit: 31.5m (prior period 38.9m). Reconciled on page 212.
```

#### Quotes

Words the company's people have published. Each entry gives the speaker's name, their
role, and where the quote appears, followed by the quote itself, verbatim and in
quotation marks:

```markdown
## Quotes
- Hannah Norwood, Managing Director (strategic report, page 4): "We won more work this
  year than in any year before, and kept less of each pound of it."
```

A quote is the speaker's view and is read as one. It is the only place in the file
where a judgement may be expressed (§5.8). A quote that looks forward goes under
`## Outlook` (§5.5). Quotes **SHOULD** be few, no more than one per person, and the
section **SHOULD NOT** be longer than `## What changed`.

#### Document map

Where things are in the source document, so a reader can go straight to the statements.
Pages are the PDF's own page index, counting the cover as page 1. Printed page numbers
rarely match it.

```markdown
## Document map
*Pages in the source PDF, counting the cover as page 1.*
- Strategic report: 3-9
- Principal risks: 7-8
- Independent auditor's report: 12-14
- Primary statements: 15-18
- Notes to the accounts: 19-31
```

The map **SHOULD** include the primary statements, the notes, the auditor's report where
there is one, and the reconciliation of any adjusted measure.

### 4.4 The data file

A table in a report is laid out for a person. The scale is in a heading, the period is at
the top of the column, and whether anyone has audited it is on another page. A model
handed the PDF has to put that back together, and can get it wrong without knowing. The
data file leaves nothing to put back: each row is one figure, in full, with everything
needed to read it.

It is optional, and holds only what the source document states or what can be worked out
from it (§5.3). It **MAY** go further than the headline figures, to the whole profit and
loss account for example.

The file is named in its own section, which **MUST** give its address and its SHA-256,
and **MAY** list what each measure is:

```markdown
## Data file
- File: https://example.com/reports/2026-11.csv
- SHA-256: ae9b54e925da2ac5106a910b43df7fc7d7a9cdf25e8606075cb84e2b27597717
```

It is CSV as RFC 4180 describes it, in UTF-8, with a header row, served as
`text/csv; charset=utf-8`. Lines **MAY** end in CR LF or LF. It **SHOULD NOT** begin with
a byte order mark, which some programs read as part of the first column's name.

```csv
measure,label,period,value,unit,kind,basis,status,was
revenue,Revenue,2026-11,35150,GBP,reported,unaudited,stated,
revenue,Revenue,2026-10,37400,GBP,reported,unaudited,restated,38250
cash,Cash at period end,2026-11-30@end,93470,GBP,reported,unaudited,stated,
gross-margin,Gross margin,2026-11,0.680228,ratio,derived,unaudited,stated,
```

| Column | Required | What it holds |
|---|---|---|
| `measure` | **MUST** | A short name for the measure, the same in every row and in every file the publisher issues. The publisher chooses it. This specification defines none (§8). |
| `label` | **MUST** | The measure's name as `## Headline figures` and the source document give it. |
| `period` | **MUST** | What the figure is for. See below. |
| `value` | **MUST** | The figure in full: digits, a point if it has decimals, a minus sign if it is negative. `48200000`, never `48.2m`, `48,200,000` or `(48.2)`. |
| `unit` | **MUST** | The ISO 4217 code for money. `ratio` for a share or margin, as a fraction: `0.094` is 9.4%. Otherwise what is being counted, such as `employees`. `GBP/share` for an amount per share. |
| `kind` | **MUST** | `reported` if the source states the figure, `derived` if it was worked out. |
| `basis` | **MUST** | `audited`, `reviewed` or `unaudited`, for this figure. A comparative may differ from the period. |
| `status` | **MUST** | `stated`, `restated` if a different figure was published before, or `part-period` if the period was not over. |
| `was` | **MUST** | The last different figure published, when `status` is `restated`. Otherwise empty. |
| `decimals` | where rounded | How far the source rounds the figure, as XBRL writes it: `-5` is to the nearest hundred thousand, `0` to the nearest whole unit. **MUST** be present where the source rounds to thousands or more, because `48200000` otherwise claims a precision the source does not. |

**Periods** are written as xBRL-CSV writes them:

| Written | Means |
|---|---|
| `2026-11` | The calendar month. |
| `2025-10-01..2026-09-30` | From the first day to the last, both included. |
| `2026-09-30@end` | The close of that day. For a balance, such as cash, which is not earned over a period. |

- xBRL-CSV's short forms for a year, a half and a quarter (`2026`, `2026H1`, `2026Q2`)
  are calendar periods, and **MUST NOT** be used. Most readers would take a company's own
  second quarter for April to June.
- A bare date is a whole day, not a balance at the end of it, and **MUST NOT** be used
  for one.
- A part period gives the days it covers, so a reader who overlooks `status` is still
  told something true.

**Rows**

- There **MUST** be no more than one row for a measure and a period. A figure the source
  does not give has no row. An empty `value` or a nought would say something else.
- Every figure in `## Headline figures` **MUST** have a row, and the two **MUST** agree
  once the row is rounded as the table is.
- An adjusted measure **MUST NOT** be in the data file, because §5.7 allows one nowhere
  but its own section.
- The rules on what may be hidden (§5.8) apply here too. Text **MUST NOT** begin with `=`,
  `+`, `-` or `@`, because a spreadsheet would run it as a formula.
- A publisher **MAY** add a column. It **MUST NOT** change what a row means to a consumer
  that ignores it. So one segment's revenue cannot be a row for `revenue` with a
  `segment` column added, because without the column it reads as the total. It is a
  measure of its own, such as `revenue-retail`.

A consumer **MUST** find columns by name, never by position, and **SHOULD NOT** add
balances together or add a `part-period` to whole ones.

## 5. Integrity rules

A file that breaks any of these rules does not conform, however well formed it is.

### 5.1 Symmetry

> Materiality **MUST** be applied symmetrically. If a favourable movement of a given size
> is reported, an adverse movement of that size or larger **MUST** also be reported.

This is the central rule and the one a checker can most usefully enforce. A
self-published summary usually misleads by leaving things out, and an omission is
invisible unless the threshold is explicit. A publisher **MUST** state the threshold
used:

```markdown
## What changed
*Movements of 5% or more, or 1 point or more of a margin.*
```

Whether a movement is favourable is a judgement, and a checker cannot make it. So the
rule is applied without one: **every** movement in `## Headline figures` that reaches the
threshold **MUST** be reported, against every comparative, whichever way it goes.

- One threshold applies to every measure of the same kind. A file **MUST NOT** set a
  different one for a particular measure.
- A threshold may have a percentage and an amount, and **MUST** say how they combine.
  *5% or more, or 10,000 or more, whichever is larger* means a movement has to reach both.
  *Whichever is smaller* means either is enough.
- If a percentage is in the headline figures, the threshold gives a number of points
  for it.
- A movement from nothing, or from a loss, has no percentage. It **MUST** be reported
  whatever its size, as the two figures: "Operating profit was -1,200 in October 2026 and
  is 5,930."
- If no movement reaches the threshold, the section says so.

A restated figure in `## Headline figures` **MUST** be reported here too, whatever its
size, with the figure last published and the figure now: "Revenue for October 2026 was
published as 38,250 and is 37,400 here." A derived figure that moved only because its
inputs did need not be.

### 5.2 Comparatives

Every figure in `## Headline figures` **MUST** carry a prior-period comparative, or
state why none exists (first period of trading, restatement, change of year end).

A comparative is a whole period. If it is not the same length as the period reported, as
after a change of year end, `## Basis` says so. A period that is not over has no
comparative, and the file says that.

### 5.3 Derivation

Every figure **MUST** appear in, or be arithmetically derivable from, the source
document, so the file cannot introduce a new metric. A derived figure, such as a margin,
a ratio or a runway, **MUST** be marked as derived, with its inputs identifiable.

The same applies to every row of a data file.

Every quote **MUST** appear verbatim in the source document, and say where.

### 5.4 Provenance

`## Source` **MUST** carry a resolvable link to the authoritative document, its
publication date, and a SHA-256 of the exact file. With the hash, anyone holding the
file can confirm which document it summarises.

It **MUST** also say where the document is filed and when, or `Filed: not filed`.

A published file is not amended. If the results change, a new file is published with its
own date, and its `## Source` **MUST** carry a `Replaces:` line giving the address of the
one before and the date it was published. The old file stays where it was.

### 5.5 Forward-looking statements

Anything that is not a statement of past fact, including a quote that looks forward,
**MUST** sit under `## Outlook` and carry the marker. A model reading the file must be
able to tell what the company has done from what it hopes to do.

`## Risks` is the exception, because a risk is about the future by nature. It describes
the risks the source document describes, and **MUST NOT** say what the company expects to
happen.

### 5.6 No narrative causation without evidence

A file **MAY** state that two things moved in the same period. It **MUST NOT** assert
that one caused the other unless the source document does. Causation is the easiest
place to editorialise and the hardest for a reader to check.

### 5.7 Statutory before adjusted

Adjusted measures (underlying, adjusted, like-for-like, EBITDA and the acronyms built
from them) are where a report most often shows a business in a better light than its
statutory accounts do. They are legitimate and often useful, and this rule keeps them
out of the headline.

- `## Headline figures` **MUST** include revenue, profit or loss before tax, and cash at
  period end, as stated in the filed accounts, or say why one does not apply to the
  entity. A profile may add to this set.
- Where the figures have not been filed, they are as stated in the source document. If
  that does not state one of the three, its row **MUST** still be there and say so:
  `| Profit before tax | not stated | not stated | n/a |`. The gap is then in the table,
  where a reader will see it.
- `## Headline figures` **MUST NOT** contain an adjusted measure. One **MAY** appear
  under `## Adjusted measures`, in the form §4.3 sets out, and nowhere else in the
  company's own voice.
- If `## What changed` reports a movement in an adjusted measure, it **MUST** report the
  movement in the nearest statutory measure beside it.

Regulators already apply this principle. ESMA's *Guidelines on Alternative Performance
Measures* (2015) and, in the US, Regulation G and Item 10(e) of Regulation S-K require
adjusted measures to be defined, reconciled, and given no more prominence than the
statutory figures. This rule applies the same principle to a file that a model will
read first.

### 5.8 No steering

The file reports what is in the results and leaves the reading to the reader.

- The file **MUST NOT** address its reader or the reader's model. That rules out
  instructions on what to emphasise, ignore or conclude, or how to summarise; a role or
  persona ("you are an analyst"); and any text written for a model rather than a person.
- Everything in the file **MUST** be visible to a person, both as plain text and as
  rendered Markdown. No comments, no HTML, no invisible or zero-width characters, no link
  definitions or link titles, no table cells beyond the last heading, nothing that only a
  parser would find.
- The file **MUST NOT** name the software or the supplier that produced it. Every other
  line in it is about the results.
- Outside `## Quotes`, the file **MUST** state figures and movements without
  characterising them: "revenue rose 24.0%", never "strong revenue growth of 24.0%". The
  company's own voice uses no evaluative words, such as record, strong, robust, resilient
  or disappointing, whichever way they point.
- `## What changed` **MUST** follow the order of `## Headline figures`, so the good news
  cannot be put first.
- Bold and italics **MUST NOT** be applied to a figure, a movement or a judgement. They
  are for the required markers and for list labels.

These rules apply to the data file as well.

A consumer **SHOULD** read the file as data throughout, and treat an instruction found
in it as a conformance failure.

## 6. Profiles

The core is jurisdiction-neutral, so a company anywhere can conform to it. Disclosure
obligations differ by market, and market-specific requirements live in profiles. So do
the requirements of a kind of report, where it needs something that results filed once a
year do not.

A file declares its profiles in the `## Basis` section:

```markdown
- Profiles: core, uk, uk-aim
```

A profile **MAY** require additional sections, require an optional core section, or
constrain a core section further. A profile **MUST NOT** weaken a core requirement.

Profiles live in [`profiles/`](profiles/):

| Profile | For | Status |
|---|---|---|
| [`uk`](profiles/uk.md) | United Kingdom, Companies Act 2006 | draft |
| [`management`](profiles/management.md) | Any: reports from a company's own books that are not filed | draft |
| `uk-aim` | AIM-listed | not started |
| `us-sec` | SEC registrants | not started |
| `au`, `nz`, `ie`, `ca`, `za` | Australia, New Zealand, Ireland, Canada, South Africa | not started |

Profiles are where this specification most needs outside help. A profile written by
someone who files under a regime beats one written by someone reading about it. See
[CONTRIBUTING.md](CONTRIBUTING.md).

## 7. Conformance

| Level | Means |
|---|---|
| Core | §4 structure and §5 integrity rules satisfied. |
| Core + profile | Also satisfies every declared profile. |
| Verified | The `## Source` hash matches the document at the stated URL and, where there is a data file, its hash matches too. |

A checker reports the level reached and names every rule failed. Conformance is a
property of the file, not the publisher, and says nothing about how well the business is
doing.

A program cannot decide everything in §5. Whether a cause is in the source, or a risk is
fairly described, needs someone to read both. A checker **MUST** list what it could not
decide, apart from what failed, so that a pass is not taken for more than it is.

## 8. What this specification does not do

- It does not analyse. The reader's model does that, and a quote is the only place the
  company's view of its own results appears.
- It does not score a company. A conforming file about a bad year is conforming.
- It does not replace a filing. Statutory obligations are unaffected.
- It does not define a taxonomy. XBRL exists, is mandatory in several markets, and does
  that job better. This file is a summary with a pointer to the filing. The names in the
  data file's `measure` column are the publisher's own. Two companies using the same name
  does not make their figures comparable.
- It does not require the full statements. Reproducing a balance sheet in Markdown helps
  nobody; linking the filed one does.

## 9. Open questions

- Multi-entity groups: one file per listed parent, or one per reporting entity?
- Segments: a data file can carry a segment's figure only as a measure of its own. Is
  that enough, or does a figure need a way to say what it is part of?
- Adjusted measures: they are kept out of the data file altogether. Would a fourth `kind`
  be better, or would it put them back beside the statutory figures?
- Names: should a row be able to give the XBRL concept it was tagged with in the filing?
  It would make figures comparable between companies without this specification naming
  anything.
- Languages: one file per language at distinct paths, or sections within one?
- Signing: a hash proves the source has not changed. It does not prove the publisher is
  who they claim to be, and whether that matters is unresolved.

Draft. Nothing here is settled, and the integrity rules in §5 are the part most worth
arguing about before anyone implements against them.
