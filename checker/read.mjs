/**
 * Reading: the Markdown, the figures, the periods and the CSV. Nothing in here decides
 * whether a file conforms; check.mjs does that.
 *
 * No dependencies, and nothing that only Node or only a browser has.
 */

/* ---------------------------------------------------------------- the Markdown */

/** A file as its sections, each line with its number. Sections are found by heading, never by position. */
export function readText(text) {
  const lines = text.split(/\r\n|\r|\n/).map((t, i) => ({ n: i + 1, t }));
  const titles = [];
  const sections = [];
  const summary = [];
  /** What is in no section and not the summary, and the headings that are not the specification's two levels. */
  const loose = [];
  const lesser = [];
  let section = null;
  let fence = null;
  for (const line of lines) {
    const mark = /^ {0,3}(`{3,}|~{3,})/.exec(line.t)?.[1];
    if (mark && !fence) fence = mark;
    else if (mark && fence && mark[0] === fence[0] && mark.length >= fence.length) fence = null;
    const heading = !fence && /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line.t);
    if (heading && heading[1].length === 1) {
      titles.push({ n: line.n, t: heading[2] });
      section = null;
    } else if (heading && heading[1].length === 2) {
      section = { title: heading[2], n: line.n, lines: [] };
      sections.push(section);
    } else {
      // "Highlights" underlined with dashes is a heading too. Under a table's row, or a blank line, they are not.
      const over = lines[line.n - 2]?.t ?? '';
      if (heading || (!fence && /^ {0,3}(?:=+|-+)\s*$/.test(line.t) && /\S/.test(over) && !/^\s*(?:[|>#]|[-*+]\s)/.test(over))) lesser.push({ n: line.n, t: heading ? heading[2] : over.trim() });
      if (section) section.lines.push(line);
      else if (/^\s*>/.test(line.t)) summary.push({ n: line.n, t: line.t.replace(/^\s*>\s?/, '') });
      else if (line.t.trim()) loose.push(line);
    }
  }
  return { lines, titles, sections, summary, loose, lesser, unclosed: fence !== null };
}

/** The list entries of a section, each with the indented lines that carry it on. */
export function entries(section) {
  const out = [];
  let open = null;
  for (const { n, t } of section?.lines ?? []) {
    const item = /^ {0,3}[-*+]\s+(.*)$/.exec(t);
    if (item) out.push((open = { n, t: item[1].trim() }));
    else if (open && /^\s+\S/.test(t)) open.t += ` ${t.trim()}`;
    else open = null;
  }
  return out;
}

/** The paragraphs of a section that are not list entries or a table, each on one line. */
export function paragraphs(section) {
  const out = [];
  let open = null;
  let list = false;
  for (const { n, t } of section?.lines ?? []) {
    if (!t.trim()) [open, list] = [null, false];
    else if (/^ {0,3}[-*+]\s+/.test(t)) [open, list] = [null, true];
    else if (/^\s*\|/.test(t)) open = null;
    else if (list && /^\s/.test(t)) continue;
    else if (open) open.t += ` ${t.trim()}`;
    else {
      out.push((open = { n, t: t.trim() }));
      list = false;
    }
  }
  return out;
}

/** "- Period: November 2026" as period → November 2026. */
export function fields(section) {
  const out = new Map();
  for (const { n, t } of entries(section)) {
    const m = /^([^:]{1,60}):\s*(.*)$/.exec(t);
    if (m && !out.has(m[1].trim().toLowerCase())) out.set(m[1].trim().toLowerCase(), { n, t: m[2].trim() });
  }
  return out;
}

const cells = (t) =>
  t
    .trim()
    .replace(/^\|/, '')
    .replace(/(?<!\\)\|$/, '')
    .split(/(?<!\\)\|/)
    .map((c) => c.trim().replace(/\\\|/g, '|'));

/** The first table of a section: its heading row and the rest. */
export function table(section) {
  const at = (section?.lines ?? []).findIndex((l) => /^\s*\|/.test(l.t));
  if (at < 0) return null;
  const rows = [];
  for (const { n, t } of section.lines.slice(at)) {
    if (!/^\s*\|/.test(t)) break;
    rows.push({ n, cells: cells(t) });
  }
  const ruled = rows[1]?.cells.every((c) => /^:?-+:?$/.test(c)) ?? false;
  return { n: rows[0].n, head: rows[0].cells, ruled, rows: rows.slice(ruled ? 2 : 1) };
}

/* ----------------------------------------------------------------- the figures */

const SCALES = { k: 1e3, thousand: 1e3, m: 1e6, mn: 1e6, million: 1e6, bn: 1e9, billion: 1e9 };

/**
 * A figure as printed: what it is, and half of its last digit, which is how far it may be from
 * the figure it was rounded from. Null for words.
 */
export function figure(printed, scale = 1) {
  const s = printed
    .replace(/[*_]/g, '')
    .replace(/\u2212/g, '-')
    .replace(/[£$€¥]/g, '')
    .replace(/^([+-]?)\s*[A-Z]{3}\s+/, '$1')
    .trim();
  const m = /^(\()?([+-]?)(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?\s*(k|thousand|m|mn|million|bn|billion)?\s*(%|(?:percentage )?points?|pts?)?(\))?$/i.exec(s);
  if (!m || Boolean(m[1]) !== Boolean(m[7])) return null;
  const kind = m[6] === '%' ? 'percent' : m[6] ? 'points' : 'amount';
  const by = kind === 'amount' ? (m[5] ? SCALES[m[5].toLowerCase()] : scale) : 1;
  const size = Number(`${m[3].replace(/,/g, '')}.${m[4] ?? '0'}`) * by;
  const value = m[1] || m[2] === '-' ? -size : size;
  return { kind, value, half: (by * 10 ** -(m[4]?.length ?? 0)) / 2, digits: m[3] + (m[4] ? `.${m[4]}` : '') };
}

/** Every figure in a sentence. */
export const figuresIn = (t, scale = 1) =>
  [...t.matchAll(/(?<![\w.,])[+\-\u2212]?[£$€¥]?\d[\d,]*(?:\.\d+)?(?:\s?(?:%|(?:percentage )?points?\b|bn\b|m\b|k\b|thousand\b|million\b|billion\b))?/gi)].flatMap((m) => {
    const f = figure(m[0].replace(/,$/, ''), scale);
    return f ? [{ ...f, at: m.index }] : [];
  });

/* ----------------------------------------------------------------- the periods */

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const two = (n) => String(n).padStart(2, '0');
const lastDay = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** A day that exists, as 2026-09-30, or null. */
function day(y, m, d) {
  return m >= 1 && m <= 12 && d >= 1 && d <= lastDay(y, m) ? `${y}-${two(m)}-${two(d)}` : null;
}

const month = (word) => MONTHS.findIndex((m) => m === word.toLowerCase() || m.slice(0, 3) === word.toLowerCase().replace(/\.$/, '')) + 1;

export function dateIn(t) {
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t.trim());
  if (iso) return day(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const said = /^(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+\.?),?\s+(\d{4})$/.exec(t.trim());
  if (said) return day(Number(said[3]), month(said[2]), Number(said[1]));
  const us = /^([A-Za-z]+\.?)\s+(\d{1,2}),?\s+(\d{4})$/.exec(t.trim());
  return us ? day(Number(us[3]), month(us[1]), Number(us[2])) : null;
}

/** Every date in a sentence, as 2026-09-30. */
export const datesIn = (t) => [...t.matchAll(/\d{4}-\d{2}-\d{2}|\d{1,2}(?:st|nd|rd|th)?\s+[A-Za-z]+\.?,?\s+\d{4}|[A-Za-z]+\.?\s+\d{1,2},\s+\d{4}/g)].flatMap((m) => dateIn(m[0]) ?? []);

const wholeMonth = (y, m) => (m >= 1 && m <= 12 ? { start: `${y}-${two(m)}-01`, end: `${y}-${two(m)}-${two(lastDay(y, m))}` } : null);

/** "November 2026", "1 October 2025 to 30 September 2026", with or without words after a comma or in brackets. */
export function periodSaid(t) {
  const part = /\bpart of\b|\bso far\b/i.test(t);
  const s = t.replace(/\s*[,(]\s*(?:part of|so far).*$/i, '').replace(/\s*\([^)]*\)\s*$/, '').replace(/\s+so far$/i, '').trim();
  const named = /^([A-Za-z]+\.?)\s+(\d{4})$/.exec(s);
  const ends = s.split(/\s+(?:to|until|–|-)\s+/);
  const p = named ? wholeMonth(Number(named[2]), month(named[1])) : ends.length === 2 ? { start: dateIn(ends[0]), end: dateIn(ends[1]) } : null;
  return p && p.start && p.end && p.start <= p.end ? { ...p, part } : null;
}

/** A period as the data file writes it: a month, two days, or the close of one. Null for anything else. */
export function periodCode(code) {
  const m = /^(\d{4})-(\d{2})$/.exec(code);
  if (m) return wholeMonth(Number(m[1]), Number(m[2]));
  const close = /^(\d{4}-\d{2}-\d{2})@end$/.exec(code);
  if (close) {
    const d = dateIn(close[1]);
    return d && { at: d };
  }
  const span = /^(\d{4}-\d{2}-\d{2})\.\.(\d{4}-\d{2}-\d{2})$/.exec(code);
  const [start, end] = span ? [dateIn(span[1]), dateIn(span[2])] : [];
  return start && end && start <= end ? { start, end } : null;
}

export const daysFrom = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

/* --------------------------------------------------------------------- the CSV */

/** RFC 4180, with a line ending in CR LF or LF. Each row has the number of the line it starts on. */
export function readCsv(text) {
  const rows = [];
  let [row, cell, quoted, n, from] = [[], '', false, 1, 1];
  const end = () => {
    row.push(cell);
    rows.push({ n: from, cells: row });
    [row, cell] = [[], ''];
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '\n') n++;
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') (cell += '"'), i++;
      else quoted = false;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === ',') row.push(cell), (cell = '');
    else if (c === '\n') end(), (from = n);
    else if (!(c === '\r' && text[i + 1] === '\n')) cell += c;
  }
  if (cell !== '' || row.length) end();
  return { rows, unclosed: quoted };
}
