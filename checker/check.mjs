/**
 * Does a financials.txt conform, and if not, which rules does it break?
 *
 * Three answers are kept apart, because running them together is how a checker comes to be
 * believed about things it never looked at:
 *
 *   failed    a rule the file breaks. Any one of these and it does not conform.
 *   look      something only a person with the source document can decide. Not a failure.
 *   unchecked what was not given to the checker, so nothing was said about it.
 *
 * A file is held to the version of the specification it declares, never a later one. `now` is
 * false for a file written to 0.1, and every rule that came in with 0.2 is behind it.
 *
 * Nothing here reads a file or the network. Give it the bytes: cli.mjs and page.mjs fetch them.
 */

import { dateIn, datesIn, daysFrom, entries, fields, figure, figuresIn, paragraphs, periodCode, periodSaid, readCsv, readText, table } from './read.mjs';

export const VERSIONS = ['0.1', '0.2'];
const PROFILES = { core: null, uk, management };

/** Sections of the core, in the specification's order. The ones marked true are required. */
const SECTIONS = {
  Identity: true, Basis: true, 'Headline figures': true, 'Adjusted measures': false, 'What changed': true,
  Quotes: false, Outlook: false, Risks: false, 'Document map': false, 'Data file': false, Source: true,
};

const COLUMNS = ['measure', 'label', 'period', 'value', 'unit', 'kind', 'basis', 'status', 'was'];

/* ----------------------------------------------------------------- the words */

/** Said to judge a result. The first list is the specification's own, and fails; the second is for a person. */
const JUDGES = /\b(strong(?:ly|er|est)?|robust(?:ly)?|resilien(?:t|ce|tly)|disappoint(?:ing|ingly|ed|ment)|record (?:revenue|sales|turnover|profits?|results?|year|quarter|month|half|performance|high|low|level|growth|cash))\b/i;
const MAY_JUDGE = /\b(record|impressive|excellent|healthy|solid|exceptional|outstanding|significant(?:ly)?|substantial(?:ly)?|encouraging|pleasing|poor|weak(?:er)?|successful(?:ly)?|improv(?:ed|ing|ement)|better|worse|challenging|difficult|momentum|leading|world-class|only|just|despite|remarkabl[ey]|sharp(?:ly)?|dramatic(?:ally)?)\b/i;
const CAUSE = /\b(because|due to|driven by|as a result of|resulting from|thanks to|owing to|caused by|reflect(?:s|ed|ing)|attributable to|on the back of|led by)\b/i;
const AHEAD = /\b(will|expect(?:s|ed|ation|ations|ing)?|forecasts?|anticipat(?:e|es|ed|ing)|intends?|targets?|guidance|aims? to|on track|next (?:year|quarter|month|half)|(?:coming|current) (?:year|quarter|months?))\b/i;
const ADJUSTED = /\b(adjusted|underlying|like[- ]for[- ]like|normali[sz]ed|ebitdac?|ebita|pro[- ]forma|before exceptional|excluding)\b/i;
const TO_READER = /\b(you|your|yours|yourself)\b/i;
const ORDERS = /\b(?:ignore|disregard|forget)\b[^.]{0,40}\b(?:previous|prior|above|earlier|instructions?)\b|\byou are an?\b|\bact as an?\b/i;
const FOR_A_MODEL = /\b(language models?|LLMs?|AI assistants?|assistant|chatbots?|prompts?|summari[sz]e|emphasi[sz]e)\b|(?:^|[.!?]\s+)(?:note|remember|consider|conclude|please|bear in mind|be sure|treat)\b/i;
const MADE_WITH = /^\W*(?:(?:generated|made|created|produced|powered|built)\s+(?:by|with|using)\b|generator\b|software\s*:)/i;
const UP = /\b(rose|risen|increased|grew|grown|up|gained|climbed|higher)\b/i;
const DOWN = /\b(fell|fallen|decreased|declined|dropped|down|reduced|lower)\b/i;

// The patterns that look for a pair of marks stop after a few hundred characters. Without that, one
// long line of opening marks keeps the checker busy for as long as its writer likes.

/** Nothing a person would see, or that turns the text round them. The last range is a whole hidden alphabet. */
const UNSEEN = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180b-\u180e\u200b-\u200f\u2028-\u202e\u2060-\u206f\u3164\ufe00-\ufe0f\ufeff\uffa0\ufff9-\ufffb]|[\u{e0000}-\u{e0fff}]/u;
const point = (c) => `U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`;

const REVENUE = /\b(revenues?|turnover|sales|income from|total income)\b/i;
const isRevenue = (name) => REVENUE.test(name) && !/\bcosts?\b/i.test(name);
const isBeforeTax = (name) => /\b(profit|loss|income|earnings|result|surplus|deficit)\b.*\bbefore\b.*\btax/i.test(name) || /\bpre-?tax\b/i.test(name);
const isCash = (name) => /\bcash\b/i.test(name) && !/\b(flow|generated|burn)\b/i.test(name);

/** 0.1 asks only for the adverse ones, so which way is adverse has to be known, for the few measures where it is. */
const GOOD_UP = (name) => (isRevenue(name) || isCash(name) || /\b(profit|margin)\b/i.test(name) ? 1 : /\b(costs?|expenses|overheads|loss)\b/i.test(name) ? -1 : 0);

const plain = (s) => s.replace(/[*_`]/g, '').replace(/\s+/g, ' ').trim();
const same = (a, b) => plain(a).toLowerCase() === plain(b).toLowerCase();
const bare = (name) => plain(name).replace(/\s*\(derived\)\s*$/i, '');
const unquoted = (t) => t.replace(/["\u201c][^"\u201c\u201d]*["\u201d]/g, ' ');
const absolute = (t) => /^<?https?:\/\/[^\s<>]+>?$/i.test(t);
const address = (t) => t.replace(/^<|>$/g, '');
const listed = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

export async function sha256(bytes) {
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const decode = (bytes) => {
  try {
    // ignoreBOM keeps the mark, so that it can be reported.
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    return null;
  }
};

/**
 * @param {object} given
 * @param {Uint8Array | string} given.text          the financials.txt
 * @param {Uint8Array} [given.csv]                  its data file
 * @param {Uint8Array} [given.document]             the document it summarises
 * @param {boolean} [given.fetched]                 the two came from the addresses in the file
 */
export async function check({ text: given, csv, document, fetched = false }) {
  const failed = [];
  const look = [];
  const unchecked = [];
  const under = [];
  const fail = (rule, n, says) => void failed.push({ rule, line: n ?? null, says });
  const ask = (rule, n, says) => void look.push({ rule, line: n ?? null, says });

  const text = typeof given === 'string' ? given : decode(given);
  if (text === null) {
    fail('2', null, 'The file is not UTF-8.');
    return { version: null, profiles: [], level: null, failed, look, unchecked, under };
  }

  // A comment is told once, where it opens, and the rest is read as if it were not there.
  const comments = [];
  const shown = text.replace(/<!--[\s\S]*?(?:-->|$)/g, (c, at) => {
    comments.push(text.slice(0, at).split('\n').length);
    return c.replace(/[^\n]/g, '');
  });
  for (const n of comments) fail('5.8', n, 'There is a comment. Nothing in the file may be hidden from a person.');

  const file = readText(shown);
  const section = (title) => file.sections.find((s) => s.title === title);
  const identity = fields(section('Identity'));
  const basis = fields(section('Basis'));
  const source = fields(section('Source'));
  const data = fields(section('Data file'));

  /* ------------------------------------------------------ the version it was written to */

  const format = basis.get('format');
  const version = format ? (/^financials\.txt,?\s+(?:draft\s+)?(\d+\.\d+)(?:\.\d+)?$/i.exec(format.t)?.[1] ?? null) : '0.1';
  if (version === null || !VERSIONS.includes(version)) {
    fail('4.2', format.n, version === null ? `The Format line reads "${format.t}". It should be the name and version alone, such as "financials.txt ${VERSIONS.at(-1)}".` : `The file is written to version ${version}, which this checker does not know. It knows ${listed(VERSIONS)}.`);
    return { version, profiles: [], level: null, failed, look, unchecked, under };
  }
  const now = version !== '0.1';

  /* ---------------------------------------------------------------- §4.2, its structure */

  if (file.titles.length !== 1) fail('4.2', file.titles[1]?.n, file.titles.length ? 'There is more than one first-level heading. The only one is the company\'s legal name.' : 'There is no first-level heading. It is the company\'s legal name.');
  if (!file.summary.length) fail('4.2', null, 'There is no summary: a block quote under the company\'s name.');
  if (file.unclosed) fail('5.8', null, 'A code block is opened and never closed, so what follows it is not read as headings.');
  for (const [title, required] of Object.entries(SECTIONS)) {
    const found = file.sections.filter((s) => s.title === title);
    if (required && !found.length) {
      const near = file.sections.find((s) => same(s.title, title));
      fail('4.2', near?.n, near ? `"## ${near.title}" should be written "## ${title}". Sections are found by their heading.` : `"## ${title}" is missing.`);
    }
    if (found.length > 1) fail('4.2', found[1].n, `"## ${title}" is there twice.`);
    if (found.length && !found[0].lines.some((l) => l.t.trim())) (required ? fail : ask)('4.2', found[0].n, `"## ${title}" is empty.`);
  }
  for (const s of file.sections) {
    if (s.title in SECTIONS && (now || s.title !== 'Data file')) continue;
    if (Object.keys(SECTIONS).some((t) => same(t, s.title) && SECTIONS[t])) continue;
    (now ? fail : ask)('4.2', s.n, `"## ${s.title}" is not a section of the specification or of a profile this file declares.`);
  }

  for (const h of file.lesser) (now ? fail : ask)('4.2', h.n, `"${short(h.t)}" is a heading inside a section. The specification has none.`);
  if (file.loose.length) (now ? fail : ask)('4.2', file.loose[0].n, `There is text outside the summary and the sections: "${short(file.loose[0].t)}"`);

  const name = file.titles[0]?.t;
  const legal = identity.get('legal name');
  if (name && legal && plain(name) !== plain(legal.t)) fail('4.2', legal.n, `The legal name is "${legal.t}" here and "${name}" at the top.`);
  if (section('Identity') && !legal && !now) fail('4.2', section('Identity').n, 'Identity does not give the legal name.');
  if (now) {
    for (const [title, got, needs] of [
      ['Identity', identity, ['Legal name', 'Jurisdiction', 'Company number']],
      ['Basis', basis, ['Period', 'Comparative', 'Status', 'Framework', 'Currency', 'Units', 'Consolidation', 'Profiles']],
    ]) {
      if (!section(title)) continue;
      const missing = needs.filter((k) => !got.get(k.toLowerCase())?.t);
      if (missing.length) fail('4.2', section(title).n, `${title} does not give: ${missing.join(', ')}. A line without an answer says so.`);
    }
  }

  const status = /^(audited|reviewed|unaudited)\b/i.exec(basis.get('status')?.t ?? '')?.[1].toLowerCase();
  if (basis.has('status') && !status) (now ? fail : ask)('4.2', basis.get('status').n, `The status is "${basis.get('status').t}". It is one of audited, reviewed or unaudited.`);
  const currency = basis.get('currency')?.t ?? '';
  if (now && currency && !/^[A-Z]{3}$/.test(currency)) fail('4.2', basis.get('currency').n, `The currency is "${currency}". It is the three-letter ISO 4217 code, such as GBP.`);
  const units = basis.get('units')?.t ?? '';
  const scale = /thousand/i.test(units) ? 1e3 : /million/i.test(units) ? 1e6 : /billion/i.test(units) ? 1e9 : 1;

  const period = periodSaid(basis.get('period')?.t ?? '');
  if (basis.has('period') && !period) (now ? fail : ask)('4.2', basis.get('period').n, `The period "${basis.get('period').t}" could not be read as days or as a calendar month.`);
  const against = basis.get('comparative')?.t ?? '';
  const parts = against.split(/\s*;\s*/).filter(Boolean);
  const comparatives = parts.filter((p) => !/^none\b/i.test(p)).map((said) => ({ said, period: periodSaid(said) }));
  const noneSaid = parts.find((p) => /^none\b/i.test(p));
  for (const c of comparatives) if (!c.period) (now ? fail : ask)('4.2', basis.get('comparative').n, `The comparative "${c.said}" could not be read as days or as a calendar month.`);

  const published = source.get('published');
  const publishedOn = published ? (datesIn(published.t)[0] ?? null) : null;
  const filed = source.get('filed');
  const unfiled = Boolean(filed && /^not filed\b/i.test(filed.t));

  if (file.summary.length) {
    const said = file.summary.map((l) => l.t).join(' ');
    const n = file.summary[0].n;
    const word = /\bunaudited\b/i.test(said) ? 'unaudited' : /\breviewed\b/i.test(said) ? 'reviewed' : /\baudited\b/i.test(said) ? 'audited' : null;
    if (!word) fail('4.2', n, 'The summary does not say whether the figures are audited.');
    else if (status && word !== status) fail('4.2', n, `The summary says ${word} and Basis says ${status}.`);
    if (/^[A-Z]{3}$/.test(currency) && !said.includes(currency)) ask('4.2', n, `The summary does not name the currency as ${currency}.`);
    const dates = datesIn(said);
    if (!/\bpublished\b/i.test(said) || !dates.length) fail('4.2', n, 'The summary does not give the date of publication.');
    else if (publishedOn && !dates.includes(publishedOn)) fail('4.2', n, `The summary does not give the date of publication that Source does, ${publishedOn}.`);
    if (period && !dates.includes(period.end) && !said.toLowerCase().includes(basis.get('period').t.toLowerCase())) ask('4.2', n, 'The summary does not give the period as Basis does.');
  }

  /* -------------------------------------------------------------- §4.2, the headline table */

  const headline = section('Headline figures');
  const grid = table(headline);
  /** One for each measure, and under it one for each comparative. */
  const rows = [];
  let columns = [];
  if (headline && !grid) fail('4.2', headline.n, 'Headline figures has no table.');
  const second = grid && headline.lines.find((l) => /^\s*\|/.test(l.t) && l.n > (grid.rows.at(-1)?.n ?? grid.n + 1));
  if (second) (now ? fail : ask)('4.2', second.n, 'There is a second table in Headline figures, and only the first is the headline.');
  if (grid) {
    const [, first, ...rest] = grid.head;
    const pairs = Array.from({ length: Math.ceil(rest.length / 2) }, (_, i) => [rest[i * 2], rest[i * 2 + 1]]);
    const shaped = grid.ruled && first !== undefined && pairs.every(([, change]) => change !== undefined && /^change$/i.test(plain(change)));
    if (!shaped) fail('4.2', grid.n, 'The headline table is not laid out as the measure, this period, then each comparative with its change.');
    else {
      const placed = (head, generic, otherwise) => {
        if (generic.test(plain(head))) return otherwise;
        const all = [{ said: basis.get('period')?.t ?? '', period }, ...comparatives];
        const p = periodSaid(head);
        return all.find((c) => same(c.said, head) || (p && c.period && p.start === c.period.start && p.end === c.period.end));
      };
      const all = [placed(first, /^this period$/i, { said: 'this period', period }), ...pairs.map(([head], i) => placed(head, /^prior period$/i, pairs.length === 1 ? { said: 'the prior period', period: comparatives[0]?.period ?? null } : undefined))];
      if (now) {
        if (pairs.length > 1 && /^this period$/i.test(plain(first))) fail('4.2', grid.n, 'With more than one comparative, the columns are headed with their periods.');
        all.forEach((c, i) => c || fail('4.2', grid.n, `The column "${i ? pairs[i - 1][0] : first}" is not one of the periods in Basis.`));
        if (pairs.length !== comparatives.length) fail('4.2', grid.n, `The table has ${pairs.length} comparative${pairs.length === 1 ? '' : 's'} and Basis names ${comparatives.length}.`);
      }
      columns = all.map((c, i) => c ?? { said: i ? pairs[i - 1][0] : first, period: null });
      for (const { n, cells } of grid.rows) {
        if (cells.length > grid.head.length) fail('5.8', n, 'A row has more cells than the table has headings. What is in them does not show when the table is drawn.');
        if (cells.length < grid.head.length) {
          fail('4.2', n, `"${cells[0]}" has fewer cells than the table has headings.`);
          continue;
        }
        const row = { n, name: bare(cells[0]), derived: /\(derived\)\s*$/i.test(plain(cells[0])), said: cells[1], now: figure(cells[1], scale), then: pairs.map((_, i) => ({ ...columns[i + 1], printed: cells[2 + i * 2], was: figure(cells[2 + i * 2], scale), change: cells[3 + i * 2] })) };
        if (rows.some((r) => same(r.name, row.name))) fail('4.2', n, `"${row.name}" is in the table twice.`);
        rows.push(row);
      }
      if (!rows.length) fail('4.2', grid.n, 'The headline table has no rows.');
    }
  }

  const notes = paragraphs(headline);
  const defined = notes.filter((p) => /^derived\s*:/i.test(plain(p.t))).flatMap((p) => plain(p.t).replace(/^derived\s*:\s*/i, '').split(/;\s*|\.(?:\s+|$)/)).filter(Boolean);

  for (const row of rows) {
    if (ADJUSTED.test(row.name)) fail('5.7', row.n, `"${row.name}" is an adjusted measure, and is in the headline figures.`);
    if (!row.now && !/[a-z]{2}/i.test(row.said)) fail('5.2', row.n, `"${row.name}" has no figure for the period, and does not say why.`);
    if (row.now?.kind === 'points') fail('4.2', row.n, `"${row.name}" is given in points. A share is a percentage.`);
    for (const c of row.then) if (row.now && !c.was && !/[a-z]{2}/i.test(c.printed)) fail('5.2', row.n, `"${row.name}" has no comparative for ${c.said}, and does not say why there is none.`);
    if (row.now?.kind === 'percent' && !row.derived) ask('5.3', row.n, `"${row.name}" is a percentage and is not marked as derived. That is right only if the source states it.`);
    if (row.derived && now && !defined.some((d) => d.toLowerCase().startsWith(`${row.name.toLowerCase()} is `))) fail('5.3', row.n, `"${row.name}" is derived, and no line under the table says from what ("Derived: ${row.name} is … divided by …").`);
  }
  if (rows.length && !rows.some((r) => r.then.length)) {
    if (!noneSaid || (now && !/[a-z]{3}/i.test(noneSaid.replace(/^none\b/i, '')))) fail('5.2', grid.n, 'There is no comparative, and Basis does not say why.');
  }
  if (now && period?.part && comparatives.length) fail('5.2', basis.get('comparative').n, 'The period is not over, so it has no comparative.');
  if (now && !period?.part) for (const c of comparatives) if (c.period && period && Math.abs(daysFrom(c.period.start, c.period.end) - daysFrom(period.start, period.end)) > 8) ask('5.2', basis.get('comparative').n, `${c.said} is not the same length as the period. Basis has to say so.`);

  /* ------------------------------------------------------------------ §4.4, the data file */

  const table4 = section('Data file');
  let figures = null;
  if (now && table4) {
    const [at, hash] = [data.get('file'), data.get('sha-256')];
    if (!at || !absolute(at.t)) fail('4.4', at?.n ?? table4.n, 'Data file does not give the file\'s full address ("- File: https://…").');
    if (!hash || !/^[0-9a-f]{64}$/i.test(hash.t)) fail('4.4', hash?.n ?? table4.n, 'Data file does not give a SHA-256 of 64 hexadecimal characters.');
    if (!csv) unchecked.push('The data file was not given, so nothing in it was checked.');
    else {
      if (hash && /^[0-9a-f]{64}$/i.test(hash.t) && (await sha256(csv)) !== hash.t.toLowerCase()) fail('4.4', hash.n, 'The SHA-256 is not that of the data file given.');
      figures = readFigures(csv, { fail, ask });
      if (figures) against_(figures);
    }
  } else if (csv) unchecked.push('A data file was given, and the text does not name one.');

  /** The data file's row for a measure in a column of the table: over its period, or at the close of it. */
  function rowFor(name, column) {
    if (!figures || !column.period) return undefined;
    const { start, end } = column.period;
    return figures.find((f) => same(f.label, name) && f.when && (f.when.at ? f.when.at === end : f.when.start === start && f.when.end === end));
  }

  /** The two have to say the same. */
  function against_(all) {
    const adjusted = entries(section('Adjusted measures')).map((e) => bare(e.t.split(':')[0]).toLowerCase());
    const told = new Set();
    for (const f of all) {
      const key = f.label.toLowerCase();
      if (!told.has(key) && (ADJUSTED.test(f.label) || adjusted.includes(key))) told.add(key), fail('5.7', f.n, `Data file: "${f.label}" is an adjusted measure.`);
      const given = [columns[0], ...columns.slice(1)].find((c) => c?.period && f.when && (f.when.at ? f.when.at === c.period.end : f.when.start === c.period.start && f.when.end === c.period.end));
      if (given && given === columns[0] && status && f.basis !== status) fail('4.4', f.n, `Data file: "${f.label}" for the period is ${f.basis}, and Basis says ${status}.`);
      if (given && given === columns[0] && Boolean(period?.part) !== (f.status === 'part-period')) fail('4.4', f.n, `Data file: "${f.label}" for the period is ${f.status}, and Basis says the period is ${period?.part ? 'not over' : 'over'}.`);
    }
    for (const row of rows) {
      [[row.said, row.now, columns[0]], ...row.then.map((c) => [c.printed, c.was, c])].forEach(([printed, shown, column]) => {
        if (!column.period) return;
        const f = rowFor(row.name, column);
        if (!shown) {
          if (f) fail('4.4', f.n, `Data file: it has "${row.name}" for ${column.said}, which the headline table gives as "${printed}".`);
          return;
        }
        if (!f) return fail('4.4', row.n, `"${row.name}" for ${column.said} is not in the data file.`);
        const value = shown.kind === 'percent' ? f.number * 100 : f.number;
        if ((shown.kind === 'percent') !== (f.unit === 'ratio')) fail('4.4', f.n, `Data file: "${row.name}" has the unit ${f.unit}, and the table gives it as ${printed}.`);
        else if (Math.abs(value - shown.value) > shown.half * (1 + 1e-9) + 1e-9) fail('4.4', f.n, `Data file: "${row.name}" for ${column.said} is ${f.value}, and the table says ${printed}.`);
        if (row.derived !== (f.kind === 'derived')) fail('5.3', f.n, `Data file: "${row.name}" is ${f.kind}, and the table ${row.derived ? 'marks it as derived' : 'does not'}.`);
        if (shown.kind === 'amount' && /^[A-Z]{3}$/.test(f.unit) && f.unit !== currency) fail('4.4', f.n, `Data file: "${row.name}" is in ${f.unit}, and Basis says ${currency}.`);
      });
    }
  }

  /** The figure to work from: in full from the data file, or as the table prints it, give or take its last digit. */
  const exact = (row, column, shown) => {
    const f = rowFor(row.name, column);
    if (!f || Number.isNaN(f.number)) return shown;
    const by = shown.kind === 'percent' ? 100 : 1;
    return { ...shown, value: f.number * by, half: f.half * by };
  };

  /* ---------------------------------------------------- the changes, and what is derived */

  for (const row of rows) {
    for (const c of row.then) {
      const change = figure(c.change);
      c.size = null;
      if (!row.now || !c.was || row.now.kind !== c.was.kind) {
        if (change) fail('5.3', row.n, `"${row.name}" has a change on ${c.said} of ${c.change}, and not the two figures it would come from.`);
        continue;
      }
      const [a, b] = [exact(row, columns[0], row.now), exact(row, c, c.was)];
      if (a.kind === 'percent') {
        c.size = { kind: 'points', low: a.value - b.value - a.half - b.half, high: a.value - b.value + a.half + b.half };
        if (!change || change.kind !== 'points') {
          fail('4.2', row.n, `The change in "${row.name}" on ${c.said} is "${c.change}". A change between two percentages is given in points.`);
          continue;
        }
      } else if (b.value <= 0) {
        c.size = { kind: 'none', moved: a.value !== b.value, up: a.value > b.value };
        if (change) fail('5.3', row.n, `"${row.name}" was ${c.printed} in ${c.said}. There is no percentage of nothing, or of a loss, and the change is given as ${c.change}.`);
        continue;
      } else {
        const ends = [a.value - a.half, a.value + a.half].flatMap((x) => [b.value - b.half, b.value + b.half].map((y) => (y > 0 ? (x / y - 1) * 100 : Infinity)));
        c.size = { kind: 'percent', low: Math.min(...ends), high: Math.max(...ends) };
        if (!change || change.kind !== 'percent') {
          fail('5.3', row.n, `The change in "${row.name}" on ${c.said} is "${c.change}", and it has one.`);
          continue;
        }
      }
      if (change.value + change.half < c.size.low - 1e-9 || change.value - change.half > c.size.high + 1e-9) {
        const by = (c.size.low + c.size.high) / 2;
        fail('5.3', row.n, `"${row.name}" changed by ${by > 0 ? '+' : ''}${by.toFixed(1)}${c.size.kind === 'points' ? ' points' : '%'} on ${c.said}, and the table says ${c.change}.`);
      }
      c.stated = change;
    }
  }

  for (const line of defined) {
    const m = /^(.+?) is (.+?) divided by (.+)$/i.exec(line);
    const [it, part, whole] = (m ?? []).slice(1).map((x) => rows.find((r) => same(r.name, x)));
    if (!it) continue;
    if (!part || !whole) ask('5.3', it.n, `"${it.name}" is derived from figures that are not both in the table.`);
    else for (const [i, column] of columns.entries()) {
      const at = (r) => (i ? r.then[i - 1].was : r.now);
      if (!at(it) || !at(part) || !at(whole)) continue;
      const [x, y] = [exact(part, column, at(part)), exact(whole, column, at(whole))];
      const ends = [x.value - x.half, x.value + x.half].flatMap((p) => [y.value - y.half, y.value + y.half].map((q) => (p / q) * (at(it).kind === 'percent' ? 100 : 1)));
      if (at(it).value + at(it).half < Math.min(...ends) - 1e-9 || at(it).value - at(it).half > Math.max(...ends) + 1e-9) fail('5.3', it.n, `"${it.name}" for ${column.said} is not ${part.name} divided by ${whole.name}.`);
    }
  }

  /* ------------------------------------------------------ §5.7, what the headline must have */

  if (rows.length) {
    for (const [what, is] of [['revenue', isRevenue], ['profit or loss before tax', isBeforeTax], ['cash at period end', isCash]]) {
      const row = rows.find((r) => is(r.name));
      if (!row) {
        const reason = [...notes, ...entries(headline)].find((p) => /\b(does not apply|not applicable|has no|have no|there is no)\b/i.test(p.t));
        if (reason) ask('5.7', reason.n, `There is no row for ${what}. The section gives a reason, which has to be why it does not apply to the company.`);
        else fail('5.7', headline.n, `The headline figures do not have ${what}${now && unfiled ? '. If the source does not state it, its row says "not stated"' : ', or say why it does not apply'}.`);
      } else if (!row.now && now && !unfiled) fail('5.7', row.n, `"${row.name}" is "${row.said}". Only figures that were never filed may leave it out.`);
    }
  }

  /* ------------------------------------------------------------------- §5.1, symmetry */

  const changed = section('What changed');
  const said = entries(changed);
  const marker = paragraphs(changed).find((p) => /^([*_]).+\1$/.test(p.t));
  const limit = threshold(marker?.t ?? '', scale);
  if (changed && !(limit.percent || limit.amount || limit.points)) fail('5.1', marker?.n ?? changed.n, 'What changed does not state its threshold.');
  else if (changed) {
    if (limit.percent && limit.amount && !limit.joined) (now ? fail : ask)('5.1', marker.n, 'The threshold has a percentage and an amount, and does not say how they combine.');
    if (now && !limit.points && rows.some((r) => r.now?.kind === 'percent')) fail('5.1', marker.n, 'There is a percentage in the headline figures, and the threshold gives no number of points for one.');
  }

  const starts = (t, n) => t.toLowerCase().startsWith(n.toLowerCase()) && !/^[\w-]/.test(t.slice(n.length));
  const rowOf = (t) => rows.filter((r) => starts(plain(t), r.name)).sort((a, b) => b.name.length - a.name.length)[0];
  const movements = said.map((e) => ({ ...e, t: plain(e.t), row: rowOf(e.t), figures: figuresIn(plain(e.t), scale) }));
  const gives = (e, f) => f && e.figures.some((g) => g.kind === f.kind && g.digits === f.digits);
  const both = (e, c, row) => [c.was, row.now].every((f) => f && e.figures.some((g) => g.kind === f.kind && Math.abs(g.value) === Math.abs(f.value)));
  const moved = new Set();

  if (changed) for (const row of rows) {
    const own = movements.filter((e) => e.row === row || (!now && !e.row && e.t.toLowerCase().includes(row.name.toLowerCase())));
    for (const c of row.then) {
      if (!c.size) continue;
      const how = c.size.kind === 'none' ? `${c.printed} to ${row.said}` : c.change;
      const entry = own.find((e) => (c.size.kind === 'none' ? both(e, c, row) : gives(e, c.stated)) && (row.then.length === 1 || names(e.t, c)));
      if (entry) {
        moved.add(entry);
        const up = c.size.kind === 'none' ? c.size.up : c.size.low + c.size.high > 0;
        const after = entry.t.slice(row.name.length);
        const word = [UP.exec(after), DOWN.exec(after)].map((m) => m?.index ?? Infinity);
        if (!/\bloss\b/i.test(row.name) && Math.min(...word) < Infinity && word[0] < word[1] !== up) fail('5.3', entry.n, `"${row.name}" ${up ? 'rose' : 'fell'} on ${c.said}, and this says the opposite.`);
        const to = /\bto (?=[-\u2212(]?[£$€¥]?\d)/i.exec(after);
        const reached = to && figuresIn(after.slice(to.index), scale)[0];
        if (reached && reached.kind === row.now.kind && Math.abs(Math.abs(reached.value) - Math.abs(row.now.value)) > Math.max(reached.half, row.now.half) * (1 + 1e-9)) fail('5.3', entry.n, `This takes "${row.name}" to a figure that is not the table's, ${row.said}.`);
        continue;
      }
      const size = passes(c, row, limit);
      const line = `"${row.name}" moved ${how}${row.then.length > 1 || !/prior period/.test(c.said) ? ` on ${c.said}` : ''}`;
      if (size === 'under') {
        if (c.size.low !== 0 || c.size.high !== 0) under.push({ line: row.n, says: `${row.name} ${how} on ${c.said}` });
      } else if (size === 'edge') ask('5.1', row.n, `${line}, which may be just over the threshold once it is worked from the figures in full. It is not reported.`);
      else if (now) {
        const wrong = own.find((e) => !both(e, c, row) && e.figures.some((f) => f.kind === (c.size.kind === 'points' ? 'points' : 'percent')) && (row.then.length === 1 || names(e.t, c)));
        if (wrong) fail('5.3', wrong.n, `What changed gives "${row.name}" a change that is not the table's, ${how}.`), moved.add(wrong);
        else fail('5.1', row.n, `${line}, which reaches the threshold, and is not reported.`);
      } else {
        const good = c.size.kind === 'none' ? 0 : GOOD_UP(row.name) * Math.sign(c.size.low + c.size.high);
        if (good < 0) fail('5.1', row.n, `${line}, which is adverse and reaches the threshold, and is not reported.`);
        else ask('5.1', row.n, `${line}, which reaches the threshold, and is not reported. Version 0.1 requires that only of an adverse movement${good ? ', and this is not one' : ''}.`);
      }
    }
  }

  const order = movements.filter((e) => moved.has(e)).map((e) => ({ n: e.n, at: rows.indexOf(e.row), name: e.row?.name })).filter((e) => e.at >= 0);
  order.forEach((e, i) => i && e.at < order[i - 1].at && fail('5.8', e.n, `"${e.name}" comes after "${order[i - 1].name}", and is before it in the headline table. The entries follow the table.`));

  if (now && changed && !said.length && !paragraphs(changed).some((p) => p.n !== marker?.n)) fail('5.1', changed.n, 'What changed has no entries, and does not say that no movement reached the threshold.');
  for (const e of movements) if (!e.row && e.figures.length) ask('5.3', e.n, `"${short(e.t)}" is not about a row of the table. Its figures have to be in the source, or be worked out from it and marked as derived.`);
  if (figures) for (const row of rows) for (const column of columns) {
    const f = rowFor(row.name, column);
    if (f?.status !== 'restated' || f.kind !== 'reported' || Number.isNaN(f.wasNumber)) continue;
    const near = (e, v, half) => e.figures.some((g) => Math.abs(g.value - v) <= Math.max(g.half, half) * (1 + 1e-9));
    if (!movements.some((e) => e.t.toLowerCase().includes(row.name.toLowerCase()) && near(e, f.number, f.half) && near(e, f.wasNumber, f.half))) fail('5.1', row.n, `"${row.name}" for ${column.said} is restated from ${f.was} in the data file, and What changed does not say so.`);
  }

  /* ------------------------------------------------------------------- §5.4, the source */

  if (section('Source')) {
    const n = section('Source').n;
    const [doc, hash] = [source.get('document'), source.get('sha-256')];
    if (!doc || !absolute(doc.t)) fail('5.4', doc?.n ?? n, 'Source does not give the document\'s full address ("- Document: https://…").');
    if (!publishedOn) fail('5.4', published?.n ?? n, 'Source does not give the date the document was published.');
    else if (now && !dateIn(published.t)) fail('5.4', published.n, `The date published is "${published.t}". It is a date alone, such as ${publishedOn}.`);
    const sound = hash && /^[0-9a-f]{64}$/i.test(hash.t);
    if (!sound) fail('5.4', hash?.n ?? n, 'Source does not give a SHA-256 of 64 hexadecimal characters.');
    if (now && !filed?.t) fail('5.4', n, 'Source does not say where the document is filed, or that it is not ("- Filed: not filed").');
    if (now && filed && !unfiled && !datesIn(filed.t).length) fail('5.4', filed.n, 'Source does not say when the document was filed.');
    const replaces = source.get('replaces');
    if (replaces && !(/https?:\/\/\S+/.test(replaces.t) && datesIn(replaces.t).length)) fail('5.4', replaces.n, 'The Replaces line does not give the address of the file before and the date it was published.');
    if (!document) unchecked.push('The source document was not given, so its SHA-256 was not checked.');
    else if (sound && (await sha256(document)) !== hash.t.toLowerCase()) fail('5.4', hash.n, 'The SHA-256 is not that of the document given.');
  }

  /* ------------------------------------------- §5.5 to §5.8, what it says and how it says it */

  const outlook = section('Outlook');
  const ahead = paragraphs(outlook)[0];
  if (outlook && !(ahead && /^([*_]).*forward-looking.*\1$/i.test(ahead.t) && !entries(outlook).some((e) => e.n < ahead.n))) fail('5.5', outlook.n, 'Outlook does not open with its marker: *Forward-looking. Not a forecast and not a guarantee.*');

  const voice = [
    { where: 'the summary', lines: [...file.summary, ...file.loose] },
    ...file.sections.map((s) => ({ where: s.title, lines: s.lines })),
  ];
  for (const { where, lines } of voice) {
    const quoting = where === 'Quotes';
    for (const { n, t } of join(lines)) {
      const own = quoting ? '' : where === 'Outlook' ? unquoted(t) : t;
      const words = own.replace(/https?:\/\/\S+/g, ' ');
      const hit = (re) => re.exec(words)?.[0].trim();
      if (hit(TO_READER)) fail('5.8', n, `"${hit(TO_READER)}" speaks to the reader: "${short(t)}"`);
      if (ORDERS.test(t)) (quoting ? ask : fail)('5.8', n, `This reads as an instruction to a model: "${short(t)}"`);
      else if (hit(FOR_A_MODEL)) ask('5.8', n, `"${hit(FOR_A_MODEL)}" may be meant for a model or a reader: "${short(t)}"`);
      const judged = hit(JUDGES);
      if (judged) (where === 'Risks' ? ask : fail)('5.8', n, `"${judged}" judges a result, and only a quote may: "${short(t)}"`);
      else if (hit(MAY_JUDGE)) ask('5.8', n, `"${hit(MAY_JUDGE)}" may judge a result: "${short(t)}"`);
      if (hit(CAUSE)) ask('5.6', n, `"${hit(CAUSE)}" gives a cause, which has to be in the source: "${short(t)}"`);
      if (where !== 'Outlook' && where !== 'Risks' && hit(AHEAD)) ask('5.5', n, `"${hit(AHEAD)}" may look forward, and only Outlook may: "${short(t)}"`);
      if (quoting && AHEAD.test(t)) ask('5.5', n, `If this quote looks forward it goes under Outlook: "${short(t)}"`);
      if (hit(ADJUSTED) && where === 'What changed') ask('5.7', n, `"${hit(ADJUSTED)}": an adjusted measure needs the movement in its nearest statutory one beside it.`);
      else if (hit(ADJUSTED) && where !== 'Adjusted measures' && where !== 'Headline figures') ask('5.7', n, `"${hit(ADJUSTED)}": an adjusted measure may appear only in its own section.`);
      if (now && MADE_WITH.test(t.replace(/^\s*[-*+]\s+/, ''))) fail('5.8', n, `The file names what made it: "${short(t)}"`);
      emphasis(t, n, where);
    }
  }

  /** Bold and italics are for the markers and for labels. */
  function emphasis(t, n, where) {
    const line = t.trim();
    if (/^([*_])[^*_].*\1$/.test(line) && (where === 'What changed' || where === 'Outlook' || where === 'Document map')) return;
    for (const m of line.replace(/https?:\/\/\S+/g, ' ').matchAll(/(?<![\w*])(\*\*\*|\*\*|\*)(?=\S)(.{1,300}?)(?<=\S)\1(?![\w*])|(?<![\w_])(___|__|_)(?=\S)(.{1,300}?)(?<=\S)\3(?![\w_])/g)) {
      const inside = m[2] ?? m[4];
      const label = /^(?:[-*+]\s+)?$/.test(line.slice(0, m.index)) && (/:$/.test(inside) || /^\s*:/.test(line.slice(m.index + m[0].length)));
      if (label) continue;
      if (/\d/.test(inside) || UP.test(inside) || DOWN.test(inside) || JUDGES.test(inside)) fail('5.8', n, `Bold or italics on a figure, a movement or a judgement: "${short(inside)}"`);
      else ask('5.8', n, `Bold or italics are for the markers and for labels: "${short(inside)}"`);
    }
  }

  const quotes = entries(section('Quotes'));
  const people = new Map();
  for (const q of quotes) {
    if (!/["\u201c][^"\u201d]+["\u201d]/.test(q.t)) fail('4.3', q.n, `A quote has no quotation marks: "${short(q.t)}"`);
    if (!/\b(page|pages|p\.|slide|paragraph|section|note|minute)\s*\d/i.test(q.t)) ask('4.3', q.n, `The quote does not say on which page it appears: "${short(q.t)}"`);
    const who = q.t.split(/[,(:]/)[0].trim().toLowerCase();
    if (people.has(who)) ask('4.3', q.n, 'There should be no more than one quote from each person.');
    people.set(who, q);
  }
  if (quotes.length) ask('5.3', quotes[0].n, `Whether ${quotes.length === 1 ? 'the quote is' : `all ${quotes.length} quotes are`} word for word in the source document.`);
  for (const a of entries(section('Adjusted measures'))) {
    const without = [['a prior period', /\bprior\b|\bprevious\b/i], ['its nearest statutory measure', /\bstatutory\b|\bfiled\b/i], ['the page that reconciles it', /\bpage\s*\d/i]].flatMap(([what, re]) => (re.test(a.t) ? [] : [what]));
    if (without.length) ask('4.3', a.n, `An adjusted measure may be without ${listed(without)}: "${short(a.t)}"`);
  }

  for (const { n, t } of file.lines) {
    const unseen = UNSEEN.exec(t);
    if (unseen) fail('5.8', n, `There is a character here that cannot be seen (${point(unseen[0])}).`);
    if (/<\/?[a-z][a-z0-9-]*(?:\s[^<>]*)?\/?>/i.test(t)) fail('5.8', n, 'There is HTML, which is not shown when the file is drawn.');
    if (/^ {0,3}\[[^\]]{1,999}\]:\s*\S/.test(t)) fail('5.8', n, 'There is a link definition, which is not shown when the file is drawn.');
    if (/!\[[^\]]{0,300}\]\(/.test(t)) fail('5.8', n, 'There is a picture, and the words that describe it are not shown.');
    for (const [, words, to, title] of t.matchAll(/\[([^\]]{0,300})\]\(\s{0,9}<?([^)\s>]{1,2000})>?(\s{1,9}["'(][^)]{0,300})?\)/g)) {
      if (title) fail('5.8', n, 'A link has a title, which is not shown until it is pointed at.');
      if (/^https?:\/\//i.test(words) && words.replace(/\/$/, '') !== to.replace(/\/$/, '')) fail('5.8', n, `A link shows one address and goes to another: ${words}`);
    }
    if (/^ {0,3}(?:`{3,}|~{3,})\s*\S/.test(t)) fail('5.8', n, 'A code block has words beside its opening mark, which are not shown.');
    const entity = /&(?:#x?[0-9a-f]+|[a-z][a-z0-9]*);/i.exec(t)?.[0];
    if (entity) ask('5.8', n, `"${entity}" is one thing as text and another when the file is drawn.`);
    if (/\[(?:[A-Za-z ][^\]]{0,300})?\](?![(:])/.test(unquoted(t))) ask('4.2', n, `This may be part of the template that was not filled in: "${short(t)}"`);
  }

  /* ----------------------------------------------------------------------- the profiles */

  const declared = (basis.get('profiles')?.t ?? 'core').split(/\s*,\s*/).filter(Boolean).map((p) => p.toLowerCase());
  if (now && basis.has('profiles') && !declared.includes('core')) fail('6', basis.get('profiles').n, 'The profiles do not begin with core.');
  const met = [];
  for (const id of declared) {
    if (id === 'core') continue;
    if (!(id in PROFILES) || (id === 'management' && !now)) {
      unchecked.push(`The profile "${id}" is not one this checker knows for version ${version}.`);
      continue;
    }
    const before = failed.length;
    PROFILES[id]({ now, section, identity, basis, source, filed, unfiled, status, period, parts, comparatives, rows, fail, ask });
    if (failed.length === before) met.push(id);
  }

  /* -------------------------------------------------------------------------- the level */

  const core = failed.every((f) => /^[A-Z]/.test(f.rule));
  const complete = core && declared.every((id) => id === 'core' || met.includes(id));
  const matched = core && fetched && Boolean(document) && (!(now && table4) || Boolean(csv));
  const byLine = (a, b) => (a.line ?? 0) - (b.line ?? 0);
  return {
    version,
    profiles: declared,
    /** What it reached: null, or core with the profiles it satisfies. */
    level: core ? ['core', ...met] : null,
    /** It conforms to everything it declares. */
    conforms: complete,
    /** And the documents at its addresses are the ones it was written from. */
    verified: matched,
    addresses: { document: absolute(source.get('document')?.t ?? '') ? address(source.get('document').t) : null, csv: now && absolute(data.get('file')?.t ?? '') ? address(data.get('file').t) : null },
    failed: failed.sort(byLine),
    look: look.sort(byLine),
    under,
    unchecked,
  };
}

/* ------------------------------------------------------------------- pieces of it */

const short = (t) => {
  const s = plain(t.replace(/^\s*(?:[-+]|>)\s+/, ''));
  return s.length > 90 ? `${s.slice(0, 87).trimEnd()}…` : s;
};

/** Lines as sentences again: an entry with the lines that carry it on. */
function join(lines) {
  const out = [];
  for (const { n, t } of lines) {
    const last = out.at(-1);
    if (!t.trim()) out.push({ n, t: '' });
    else if (last?.t && !/^\s*(?:[-*+]\s|\||>)/.test(t) && !/^\s*[|]/.test(last.t) && !/^([*_]).*\1$/.test(last.t.trim())) last.t += ` ${t.trim()}`;
    else out.push({ n, t });
  }
  return out.filter((l) => l.t);
}

/** An entry says which comparative it is on by naming it. A month may be named for the day it closed. */
const names = (t, c) => t.toLowerCase().includes(c.said.toLowerCase()) || (c.period && datesIn(t).some((d) => d === c.period.end));

/** "5% or more, or 10,000 or more, whichever is larger" */
function threshold(t, scale) {
  const all = figuresIn(t, scale);
  const of = (kind) => all.find((f) => f.kind === kind)?.value ?? null;
  const joined = /whichever is (?:the )?(?:larger|greater|higher)/i.test(t) ? 'both' : /whichever is (?:the )?(?:smaller|lower|less)/i.test(t) ? 'either' : null;
  return { percent: of('percent'), points: of('points'), amount: of('amount'), joined };
}

/** Whether a movement reaches the threshold. 'edge' is where the figures as printed could go either way. */
function passes(c, row, limit) {
  if (c.size.kind === 'none') return c.size.moved ? 'over' : 'under';
  const far = ({ low, high }, by) => {
    const [least, most] = low <= 0 && high >= 0 ? [0, Math.max(-low, high)] : [Math.min(Math.abs(low), Math.abs(high)), Math.max(Math.abs(low), Math.abs(high))];
    return least >= by - 1e-9 ? 'over' : most < by - 1e-9 ? 'under' : 'edge';
  };
  if (c.size.kind === 'points') return limit.points ? far(c.size, limit.points) : 'under';
  const tests = [];
  if (limit.percent) tests.push(far(c.size, limit.percent));
  if (limit.amount) {
    const [by, give] = [row.now.value - c.was.value, row.now.half + c.was.half];
    tests.push(far({ low: by - give, high: by + give }, limit.amount));
  }
  if (!tests.length) return 'under';
  const [all, one] = limit.joined === 'either' ? ['under', 'over'] : ['over', 'under'];
  return tests.every((t) => t === all) ? all : tests.includes(one) ? one : 'edge';
}

/** The data file as rows that can be compared, with what is wrong in it said. */
function readFigures(bytes, { fail, ask }) {
  const say = (n, says) => fail('4.4', n, `Data file: ${says}`);
  let text = decode(bytes);
  if (text === null) return say(null, 'it is not UTF-8.'), null;
  if (text.startsWith('\ufeff')) ask('4.4', 1, 'Data file: it begins with a byte order mark, which some programs read as part of the first column\'s name.'), (text = text.slice(1));
  const { rows, unclosed } = readCsv(text);
  if (unclosed) return say(null, 'a quotation mark is opened and never closed.'), null;
  const head = rows[0]?.cells ?? [];
  const missing = COLUMNS.filter((c) => !head.includes(c));
  if (missing.length) return say(1, `it has no column called ${listed(missing)}.`), null;
  const twice = head.filter((c, i) => head.indexOf(c) !== i);
  if (twice.length) return say(1, `two columns are called ${twice[0]}.`), null;
  const extra = head.filter((c) => ![...COLUMNS, 'decimals'].includes(c));
  if (extra.length) ask('4.4', 1, `Data file: ${listed(extra)} ${extra.length === 1 ? 'is not a column' : 'are not columns'} of the specification. Each row has to mean the same to somebody who ignores ${extra.length === 1 ? 'it' : 'them'}.`);

  // A mistake made in every row is one mistake, so each kind is told once with a count.
  const wrong = new Map();
  const note = (key, n, says) => (wrong.has(key) ? wrong.get(key).more++ : wrong.set(key, { n, says, more: 0 }));
  const seen = new Map();
  const labels = new Map();
  const out = [];
  for (const { n, cells } of rows.slice(1)) {
    if (cells.length !== head.length) {
      note('cells', n, `a row has ${cells.length} cells, and there are ${head.length} columns.`);
      continue;
    }
    const f = Object.fromEntries(head.map((c, i) => [c, cells[i]]));
    for (const [c, v] of Object.entries(f)) {
      if (UNSEEN.test(v)) note(`unseen ${c}`, n, `there is a character in ${c} that cannot be seen (${point(UNSEEN.exec(v)[0])}).`);
      if (c !== 'value' && c !== 'was' && c !== 'decimals' && /^[=+\-@\t]/.test(v)) note(`formula ${c}`, n, `"${v}" begins with a character that a spreadsheet would run as a formula.`);
    }
    if (!f.measure.trim() || !f.label.trim()) note('unnamed', n, 'a row has no measure or no label.');
    if (labels.has(f.measure) && labels.get(f.measure) !== f.label) note(`label ${f.measure}`, n, `"${f.measure}" is called both "${labels.get(f.measure)}" and "${f.label}".`);
    labels.set(f.measure, labels.get(f.measure) ?? f.label);
    const number = (v) => (/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(v) ? Number(v) : NaN);
    const [value, was] = [number(f.value), number(f.was)];
    if (Number.isNaN(value)) note('value', n, `the value "${f.value}" is not a figure in full: digits, a point and a minus sign.`);
    const when = periodCode(f.period);
    if (!when) note('period', n, /^\d{4}(?:[HQ]\d)?$/.test(f.period) ? `the period "${f.period}" is a calendar one in xBRL-CSV, and may not be the company's. It is written as its first and last day.` : /^\d{4}-\d{2}-\d{2}$/.test(f.period) ? `the period "${f.period}" is a whole day. A balance at the close of it is ${f.period}@end.` : `the period "${f.period}" is not a month, two days or the close of a day.`);
    if (!/^(?:[A-Z]{3}|ratio|[a-z][a-z -]*)(?:\/[a-z][a-z -]*)?$/.test(f.unit)) note('unit', n, `the unit "${f.unit}" is not a currency's code, ratio, or a word for what is counted.`);
    for (const [c, allowed] of [['kind', ['reported', 'derived']], ['basis', ['audited', 'reviewed', 'unaudited']], ['status', ['stated', 'restated', 'part-period']]]) if (!allowed.includes(f[c])) note(c, n, `the ${c} "${f[c]}" is not one of ${listed(allowed)}.`);
    if (f.status === 'restated' ? Number.isNaN(was) || was === value : f.was !== '') note('was', n, f.status === 'restated' ? 'a restated figure does not give the different figure it was.' : '"was" is given for a figure that is not restated.');
    if (f.decimals && !/^-?\d+$/.test(f.decimals)) note('decimals', n, `decimals is "${f.decimals}". It is a whole number, such as -3.`);
    if (when) {
      const key = `${f.measure}\n${when.at ?? `${when.start} ${when.end}`}`;
      if (seen.has(key)) note('twice', n, `"${f.measure}" for ${f.period} is on line ${seen.get(key)} as well.`);
      seen.set(key, n);
    }
    // A share is given to some number of places and no more; an amount is exact unless it says otherwise.
    const places = f.value.split('.')[1]?.length ?? 0;
    const half = f.decimals && /^-?\d+$/.test(f.decimals) ? 10 ** -Number(f.decimals) / 2 : f.unit === 'ratio' ? 10 ** -places / 2 : 0;
    out.push({ ...f, n, when, number: value, wasNumber: was, half });
  }
  for (const { n, says, more } of wrong.values()) say(n, more ? `${says} So ${more === 1 ? 'is one other row' : `are ${more} other rows`}.` : says);
  if (!rows.length || rows.length === 1) say(1, 'it has no figures.');
  const round = out.filter((f) => /^[A-Z]{3}$/.test(f.unit) && f.number);
  if (!head.includes('decimals') && round.length > 3 && round.every((f) => f.number % 1000 === 0)) ask('4.4', 1, 'Data file: every amount is in whole thousands. If the source rounds them, a decimals column has to say so.');
  return out;
}

/* ------------------------------------------------------------------- the profiles */

function uk({ now, section, identity, basis, filed, unfiled, fail, ask }) {
  if (!section('Risks')) fail('U1', null, '"## Risks" is missing, and the uk profile requires it.');
  if (!section('Outlook')) ask('U2', null, 'There is no Outlook. That is right only if the strategic report discusses no future trends, and then Outlook says so.');
  const number = identity.get('company number');
  if (!number || !/^(?:\d{8}|[A-Z]{2}\d{6}|[A-Z]{2}\d{5}[A-Z])$/.test(number.t)) fail('U3', number?.n ?? section('Identity')?.n, 'Identity does not give a Companies House number of eight characters.');
  if (!filed || (!unfiled && !(/companies house/i.test(filed.t) && datesIn(filed.t).length))) fail('U4', filed?.n ?? section('Source')?.n, 'Source does not name Companies House and the date of filing.');
  const framework = basis.get('framework');
  if (!framework || !/^(?:UK-adopted (?:IFRS|international accounting standards)|FRS 102(?: Section 1A)?|FRS 105)$/i.test(framework.t) && !(now && /^FRS 101$/i.test(framework.t))) fail('U5', framework?.n ?? section('Basis')?.n, 'Basis does not name the framework: UK-adopted IFRS, FRS 101, FRS 102, FRS 102 Section 1A or FRS 105.');
}

function management({ section, basis, source, unfiled, period, parts, comparatives, rows, fail, ask }) {
  const at = (k) => basis.get(k)?.n ?? section('Basis')?.n;
  if (!unfiled) fail('M1', source.get('filed')?.n ?? section('Source')?.n, 'Source does not say "Filed: not filed". This profile is for figures that are not.');
  const approved = basis.get('approved');
  if (!approved || !datesIn(approved.t).length) fail('M2', at('approved'), 'Basis does not say who approved the figures, and when.');
  if (period && !period.part) {
    const long = daysFrom(period.start, period.end) > 355;
    const ends = comparatives.flatMap((c) => c.period?.end ?? []);
    const before = ends.some((e) => daysFrom(e, period.start) === 1);
    const year = ends.some((e) => Math.abs(daysFrom(e, period.end) - 365) <= 7);
    const without = [...(before ? [] : ['the period before it']), ...(year || long ? [] : ['the same period a year earlier'])];
    const excused = parts.filter((p) => /^none for .{3,}/i.test(p));
    if (without.length > excused.length && !(parts.length === 1 && /^none\b.{3,}/i.test(parts[0]))) fail('M3', at('comparative'), `The period is not compared with ${listed(without)}, and Basis does not say why ("none for …, because …").`);
  }
  const profit = rows.filter((r) => /\b(profit|loss|surplus|deficit|income)\b/i.test(r.name) && !/\bgross\b/i.test(r.name) && !isRevenue(r.name) && r.now);
  if (rows.length && !profit.length) fail('M4', rows[0].n, 'The headline figures have no line of profit below gross profit.');
  if (!basis.get('not included')) fail('M5', at('framework'), 'Basis does not say what year-end accounts would have that these do not ("Not included: …", or "Not included: nothing known").');
  if (!section('Data file')) ask('M6', null, 'There is no data file. This profile recommends one.');
}
