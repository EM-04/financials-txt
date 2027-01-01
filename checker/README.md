# The checker

Checks a `financials.txt` against the version of the specification it declares, names
every rule it breaks, and lists what only a person can decide.

It has no dependencies, keeps nothing and sends nothing. It is one implementation and not
the definition: where it and the specification disagree, the specification is right and
the checker has a bug.

## In a browser

Open [`index.html`](index.html) from any web server and give it the files. They are read
on your own machine and are not uploaded.

```
npx http-server .        # or: python3 -m http.server
```

## At the command line

Node 20 or later.

```
node checker/cli.mjs financials.txt --csv figures.csv --document report.pdf
node checker/cli.mjs https://example.com/.well-known/financials.txt --fetch
```

Without `--fetch` it opens nothing but what you name. With it, it gets the document and
the data file from the addresses in the file, which is what *Verified* means. `--json`
gives the result as JSON. It exits with 0 if the file conforms to everything it declares,
1 if it does not, and 2 if it could not be checked.

## In a program

```js
import { check } from './checker/check.mjs';
const { conforms, failed, look } = await check({ text, csv, document });
```

`check.mjs` opens no files and uses no network, and runs in Node or a browser.

## What it says

| | |
|---|---|
| **Failed** | A rule the file breaks. Any one of these and it does not conform. |
| **For a person to decide** | Something a program cannot settle: whether a cause is in the source, whether a word is a judgement, whether a quote is word for word. Not a failure. |
| **Under the threshold** | Movements the file was allowed to leave out. Listed because where a threshold was set is worth seeing. |
| **Not checked** | What it was not given. |

It works from words, and words can be got round. It will find "strong" and not a judgement
phrased more carefully. A file that passes is well formed and adds up. It is not proof
that the results are fair, and no checker can give that.

## Tests

```
node --test
```
