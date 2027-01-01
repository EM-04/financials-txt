# Examples

## [norwood-kite.txt](norwood-kite.txt)

A year's filed accounts, with the `uk` profile. Its data file is
[norwood-kite.csv](norwood-kite.csv).

Norwood & Kite Design Ltd is fictional. The company number, the hash of the report, the
managing director and her quotes are invented, and the links will not resolve. The hashes
of the data files are real.

The example includes the parts a real publisher will be tempted to leave out.

Three of the seven entries under *What changed* are adverse: cost of sales grew faster
than revenue, the margin fell, and overheads rose. The margin decline appears again
under *Risks* because it has now happened two years running. A summary that led on
revenue up 24% and profit up 42% would be true and would not conform, because the stated
threshold also admits the adverse movements and SPEC §5.1 requires them.

The entries follow the order of the headline table (§5.8). Revenue comes first because
it is the first row.

The managing director's quote says the company won "more work this year than in any
year before". The file could not say that in its own voice (§5.8). As an attributed
quote with a page reference, it is her view and is read as one. Her forward-looking
quote sits under *Outlook* (§5.5).

The file contains no comments, so these notes live here. A published file may not carry
anything a person reading it would not see (§5.8).

## [norwood-kite-2026-11.txt](norwood-kite-2026-11.txt)

The same company's report for one month, with the `management` profile. Nothing in it is
filed or audited. Its data file is [norwood-kite-2026-11.csv](norwood-kite-2026-11.csv).

Revenue is up 47.1% on a year before and down 6.0% on the month before. Either alone would
tell a different story, and the profile requires both (M3).

Profit before tax is `not stated`, because the company does not work out tax each month.
The row is there so that the gap can be seen (§5.7).

October's revenue was first published as 38,250 and is now 37,400. The data file marks it
`restated` and keeps the old figure, and *What changed* says so in words (§5.1).

Cash has the period `2026-11-30@end`, the close of the day. `2026-11-30` alone would be
the whole of that day (§4.4).

## Checking them

```
node checker/cli.mjs examples/norwood-kite-2026-11.txt --csv examples/norwood-kite-2026-11.csv
```
