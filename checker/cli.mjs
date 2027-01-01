#!/usr/bin/env node
/**
 * node checker/cli.mjs financials.txt [--csv figures.csv] [--document report.pdf] [--fetch] [--json]
 *
 * Reads what it is given and nothing else. `--fetch` is what lets it open the addresses in the file.
 * Exit code: 0 it conforms, 1 it does not, 2 it could not be checked.
 */

import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { check } from './check.mjs';
import { report } from './report.mjs';

const USAGE = `Checks a financials.txt against the version of the specification it declares.

  node checker/cli.mjs <file or https address> [options]

  --csv <file>       its data file
  --document <file>  the document it summarises, to check the SHA-256
  --fetch            get the two from the addresses in the file instead
  --json             the result as JSON
`;

const MOST = 200e6;

async function get(where) {
  if (!/^https?:\/\//i.test(where)) return readFile(where);
  const res = await fetch(where, { signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`${where} answered ${res.status}`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.length > MOST) throw new Error(`${where} is larger than this checker reads`);
  return bytes;
}

async function main() {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { csv: { type: 'string' }, document: { type: 'string' }, fetch: { type: 'boolean' }, json: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } } });
  if (values.help || positionals.length !== 1) {
    process.stdout.write(USAGE);
    return values.help ? 0 : 2;
  }
  const text = await get(positionals[0]);
  const given = { text, csv: values.csv && (await get(values.csv)), document: values.document && (await get(values.document)) };
  let result = await check(given);
  const missed = [];
  if (values.fetch && result.addresses) {
    const open = async (kind) => {
      const from = given[kind] ? null : result.addresses[kind];
      if (from) given[kind] = await get(from).catch((e) => void missed.push(`${from} could not be opened: ${e.cause?.message ?? e.message}.`));
    };
    await Promise.all([open('document'), open('csv')]);
    // Only what came from the addresses themselves can say that the file at them is the right one.
    result = await check({ ...given, fetched: !values.csv && !values.document });
    result.unchecked.push(...missed);
  }
  process.stdout.write(values.json ? `${JSON.stringify(result, null, 2)}\n` : report(result, positionals[0]));
  return result.conforms ? 0 : 1;
}

main().then(
  (code) => (process.exitCode = code),
  (e) => {
    process.stderr.write(`${e.message}\n`);
    process.exitCode = 2;
  },
);
