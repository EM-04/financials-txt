# Profile: `management`

Any country · reports from a company's own books that are not filed · draft 0.2

This profile extends [the core specification](../SPEC.md) and is declared as:

```markdown
- Profiles: core, management
```

## Scope

This profile applies to a report a company makes about itself, for a month, a quarter, a
half or a year, from its own books: for its board, its owners, its lenders, or whoever
else it chooses. The figures are not filed, and usually nobody has audited them.

It does not apply to results that are filed or announced under a regime's rules, such as
annual accounts or a listed company's interim statement. Those use the core, with the
profile for their market.

## Why it needs a profile

The core relies on a filing. An auditor or a registry stands behind the figures, they
come once a year, and there is one obvious year to compare them with. A monthly report
has none of that, and each gap is a way to mislead:

- nobody outside the company has seen the books;
- December can be set against November or against last December, and one of them
  usually looks better;
- the accounts are often short of entries that are made only at the year end;
- last month's figures change after they have been sent out.

The requirements below deal with those four, and with nothing else.

## Requirements added by this profile

### M1: The file says it is not filed

`## Source` **MUST** carry `- Filed: not filed`. SPEC §5.7 then allows a row of the
headline table to say `not stated`, which a filed report may not.

### M2: Somebody has approved it

`## Basis` **MUST** say who approved the figures for issue and when. With no auditor and
no registry, that is who stands behind them:

```markdown
- Approved: Hannah Norwood, Managing Director, 10 December 2026
```

It may be a body, such as the board.

### M3: Both comparatives

The headline figures **MUST** be compared with the period before **and** with the same
period a year earlier. For a year these are the same, and one is enough. If either is
missing, `## Basis` says why:

```markdown
- Comparative: October 2026; none for November 2025, before the company traded
```

What changed then reports a movement on either of them (SPEC §5.1). A company cannot
pick the kinder one.

### M4: A line of profit

Management accounts often stop before tax is worked out, so profit before tax may be
`not stated`. The headline figures **MUST** then have the lowest line of profit the
source does give, such as operating profit or net profit, under the source's own name
for it. Gross profit is not enough.

### M5: What is not in the figures

`## Basis` **MUST** say what year-end accounts would include that these do not:

```markdown
- Not included: tax, depreciation, and the year-end count of stock
```

If nothing is known to be missing, it says `Not included: nothing known`. Where there is
no named framework, `Framework` says `none` and what the figures follow instead, such as
the accounting policies of the last annual accounts.

### M6: A data file

The file **SHOULD** have a data file (SPEC §4.4). A report that comes every month is read
as one of a run, and a run is what a data file is for.

## Who can see it

These reports are usually private. The file goes where the report goes. It **MUST NOT**
be put at `/.well-known/financials.txt` unless the report is public, and the addresses
in it need only open for the people who were given it.

## Not yet established

- **Budgets and forecasts.** Most boards compare with a budget. That is not a statement
  of past fact, so §5.5 would send it to `## Outlook`, which is the wrong place for a
  column of a table. This needs an answer from people who send these reports.
- **The company's own measures.** Customers, orders and headcount are often what a
  monthly report is about. They may be in the headline table and the data file today, if
  the source states them. Whether a definition should be required is open.
- **Groups.** A month for several companies is often added up without the entries a
  consolidation would make. Whether `Consolidation` is enough to say that is open.
- **Lenders.** A covenant certificate is a statement to one reader under a contract, and
  is probably out of scope.

The requirements above are reasoned from how such reports are made. They have not been
tested by people who prepare them for a living, and that is the help this profile needs.

## Worked example

See [`../examples/norwood-kite-2026-11.txt`](../examples/norwood-kite-2026-11.txt) and
its data file, for a fictional company's month.
