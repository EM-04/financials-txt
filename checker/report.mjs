/** A result as plain text. */

const PROFILE = (ids) => ids.join(' + ');

export function verdict(r) {
  if (!r.version || !r.level) return `Does not conform. ${r.failed.length} ${r.failed.length === 1 ? 'thing' : 'things'} to put right.`;
  const left = r.look.length ? ` ${r.look.length === 1 ? 'One thing is' : `${r.look.length} things are`} for a person to decide.` : '';
  const reached = `Conforms: ${PROFILE(r.level)}.`;
  if (!r.conforms) return `${reached} It does not satisfy every profile it declares.${left}`;
  return `${reached}${r.verified ? ' Verified: the files at its addresses are the ones it was written from.' : ''}${left}`;
}

const row = ({ rule, line, says }) => `  ${(rule ? `§${rule}` : '').replace(/^§(?=[A-Z])/, '').padEnd(5)} ${line ? `line ${line}`.padEnd(9) : ' '.repeat(9)} ${says}`;

export function report(r, name) {
  const block = (title, lines) => (lines.length ? ['', title, ...lines] : []);
  return `${[
    name,
    r.version ? `Written to financials.txt ${r.version}. Profiles: ${r.profiles.join(', ') || 'none read'}.` : 'Its version could not be read.',
    '',
    verdict(r),
    ...block('Failed', r.failed.map(row)),
    ...block('For a person to decide, with the source document', r.look.map(row)),
    ...block('Under the threshold, and not reported', r.under.map((u) => row({ rule: '', ...u }))),
    ...block('Not checked', r.unchecked.map((u) => `  ${u}`)),
  ].join('\n')}\n`;
}
