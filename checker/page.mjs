/** The page: reads the files it is given, on the machine it is open on, and shows what check.mjs says. */

import { check } from './check.mjs';
import { report, verdict } from './report.mjs';

const $ = (id) => document.getElementById(id);
const el = (tag, text, name) => Object.assign(document.createElement(tag), { textContent: text ?? '', className: name ?? '' });
const bytesOf = async (input) => (input.files[0] ? new Uint8Array(await input.files[0].arrayBuffer()) : undefined);

let last = null;

function findings(title, rows, note) {
  if (!rows.length) return [];
  const list = el('ul');
  for (const { rule, line, says } of rows) {
    const item = el('li');
    if (rule) item.append(el('b', /^[A-Z]/.test(rule) ? rule : `§${rule}`));
    item.append(el('span', says));
    if (line) item.append(el('small', `line ${line}`));
    list.append(item);
  }
  return [el('h3', `${title} (${rows.length})`), ...(note ? [el('p', note)] : []), list];
}

async function run() {
  const text = (await bytesOf($('text'))) ?? $('pasted').value;
  const out = $('result');
  if (!text.length) {
    out.replaceChildren(el('p', 'Choose a financials.txt, or paste one.'));
    return;
  }
  const r = await check({ text, csv: await bytesOf($('csv')), document: await bytesOf($('document')) });
  last = report(r, $('text').files[0]?.name ?? 'financials.txt');
  const copy = el('button', 'Copy as text');
  copy.type = 'button';
  copy.addEventListener('click', async () => {
    await navigator.clipboard.writeText(last);
    copy.textContent = 'Copied';
  });
  out.replaceChildren(
    el('h2', verdict(r), r.conforms ? 'good' : 'bad'),
    el('p', r.version ? `Written to financials.txt ${r.version}. Profiles: ${r.profiles.join(', ')}.` : 'Its version could not be read.'),
    ...findings('Failed', r.failed),
    ...findings('For a person to decide', r.look, 'A program cannot settle these. They need the source document beside the file.'),
    ...findings('Under the threshold, and not reported', r.under),
    ...findings('Not checked', r.unchecked.map((says) => ({ says }))),
    copy,
  );
}

$('form').addEventListener('submit', (e) => {
  e.preventDefault();
  run().catch((err) => $('result').replaceChildren(el('p', `It could not be checked: ${err.message}`)));
});
// A file chosen takes the place of what was pasted, and the page should not show one and check the other.
$('text').addEventListener('change', () => ($('pasted').value = ''));
$('pasted').addEventListener('input', () => ($('text').value = ''));
