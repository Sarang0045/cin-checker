// Pure validation and export logic. No DOM, network or persistence.
export const STATES = Object.freeze({
  AN: 'Andaman and Nicobar Islands', AP: 'Andhra Pradesh', AR: 'Arunachal Pradesh',
  AS: 'Assam', BR: 'Bihar', CH: 'Chandigarh', CT: 'Chhattisgarh', CG: 'Chhattisgarh',
  DD: 'Daman and Diu', DL: 'Delhi', DN: 'Dadra and Nagar Haveli',
  DH: 'Dadra and Nagar Haveli and Daman and Diu', GA: 'Goa', GJ: 'Gujarat',
  HP: 'Himachal Pradesh', HR: 'Haryana', JH: 'Jharkhand', JK: 'Jammu and Kashmir',
  KA: 'Karnataka', KL: 'Kerala', LA: 'Ladakh', LD: 'Lakshadweep',
  MH: 'Maharashtra', ML: 'Meghalaya', MN: 'Manipur', MP: 'Madhya Pradesh',
  MZ: 'Mizoram', NL: 'Nagaland', OD: 'Odisha', OR: 'Odisha', PB: 'Punjab',
  PY: 'Puducherry', RJ: 'Rajasthan', SK: 'Sikkim', TG: 'Telangana', TN: 'Tamil Nadu',
  TR: 'Tripura', TS: 'Telangana', UK: 'Uttarakhand', UP: 'Uttar Pradesh',
  UR: 'Uttarakhand', UT: 'Uttarakhand', WB: 'West Bengal'
});

export const TYPES = Object.freeze({
  PLC: 'Public limited', PTC: 'Private limited', OPC: 'One-person company',
  NPL: 'Non-profit (Section 8)', GOI: 'Central government company',
  SGC: 'State government company', FTC: 'Foreign subsidiary (private)',
  FLC: 'Financial lease company (public)', GAP: 'General association (public)',
  GAT: 'General association (private)', ULL: 'Unlimited liability (public)',
  ULT: 'Unlimited liability (private)'
});

export const MAX_COUNT = 50000;
export const MAX_SIZE = 2000000;
export const FIRST_YEAR = 1850;
export const indiaYear = (now = new Date()) =>
  Number(new Intl.DateTimeFormat('en-IN', {year: 'numeric', timeZone: 'Asia/Kolkata'}).format(now));

function company(id, yearNow) {
  const errors = [];
  if (id.length !== 21) {
    errors.push(`A CIN needs 21 characters. Found ${id.length}.`);
    if (/\s/.test(id)) errors.push('Remove spaces inside the CIN.');
    if (id[0] !== 'L' && id[0] !== 'U') errors.push('Start with L (listed) or U (unlisted).');
    return {errors};
  }
  const [flag, industry, region, year, type, registration] = [
    id[0], id.slice(1,6), id.slice(6,8), id.slice(8,12), id.slice(12,15), id.slice(15)
  ];
  if (!/^[LU]$/.test(flag)) errors.push(`Listing (1) must be L or U. Found “${flag}”.`);
  if (!/^\d{5}$/.test(industry)) errors.push(`Industry (2–6) needs 5 digits. Found “${industry}”.`);
  if (!/^[A-Z]{2}$/.test(region)) errors.push(`State (7–8) needs 2 letters. Found “${region}”.`);
  else if (!Object.hasOwn(STATES, region)) errors.push(`Unknown state code “${region}” (7–8).`);
  if (!/^\d{4}$/.test(year)) errors.push(`Year (9–12) needs 4 digits. Found “${year}”.`);
  else if (+year < FIRST_YEAR || +year > yearNow)
    errors.push(`Year ${year} (9–12) is ${+year > yearNow ? 'in the future' : 'too early'}. Use ${FIRST_YEAR}–${yearNow}.`);
  if (!/^[A-Z]{3}$/.test(type)) errors.push(`Company type (13–15) needs 3 letters. Found “${type}”.`);
  else if (!Object.hasOwn(TYPES, type)) errors.push(`Unknown company type “${type}” (13–15).`);
  if (!/^\d{6}$/.test(registration)) errors.push(`Registration (16–21) needs 6 digits. Found “${registration}”.`);
  if (errors.length) return {errors};
  return {errors, listing: flag === 'L' ? 'Listed' : 'Unlisted', industry, region,
    state: STATES[region], year, type, companyType: TYPES[type], registration};
}

function partnership(id) {
  const errors = [];
  if (/^[A-Z]{3}\d{4}$/.test(id)) return {errors: [`Missing hyphen after the first 3 letters. Use ${id.slice(0,3)}-${id.slice(3)}.`]};
  if (id.length !== 8) errors.push(`An LLPIN needs 8 characters including the hyphen. Found ${id.length}.`);
  if (/\s/.test(id)) errors.push('Remove spaces inside the LLPIN.');
  const parts = id.split('-');
  if (parts.length !== 2 || id[3] !== '-') errors.push('Use one standard hyphen (-) at position 4, as in AAA-1234.');
  const [prefix, number] = parts.length === 2 ? parts : [id.slice(0,3), id.slice(4)];
  if (!/^[A-Z]{3}$/.test(prefix)) errors.push('LLPIN prefix (1–3) must be 3 letters A–Z.');
  if (!/^\d{4}$/.test(number)) errors.push('LLPIN suffix (5–8) must be 4 digits.');
  return {errors};
}

// Routing affects the diagnostic only. A row still has to pass every field test.
export function check(raw, yearNow = indiaYear()) {
  const value = raw.trim();
  const id = value.replace(/[a-z]/g, letter => letter.toUpperCase());
  if (!value) return {id, kind: 'Unknown', valid: false, errors: ['Enter a CIN or LLPIN.']};
  const dashedShort = id.length <= 14 && id.includes('-');
  const likelyCin = !dashedShort && (id.length === 21 || /^[LU]\d{2}/.test(id) ||
    /^.?\d{5}[A-Z]{2}/.test(id) || /\d{4}[A-Z]{3}\d{6}$/.test(id));
  const likelyLlp = id.length <= 14 && (id.length === 8 || /^[A-Z]{3}\d/.test(id) || id.includes('-'));
  const kind = likelyCin ? 'Company' : likelyLlp ? 'LLP' : 'Unknown';
  let fields;
  const odd = /[^\x20-\x7e]/.exec(id);
  if (odd) {
    const pos = odd.index;
    const hint = kind === 'LLP' && pos === 3 ? 'Use a standard hyphen (-).' : 'Use only English letters, digits and the LLPIN hyphen.';
    fields = {errors: [`Unexpected character at position ${pos+1} (U+${id.codePointAt(pos).toString(16).toUpperCase().padStart(4, '0')}). ${hint}`]};
  } else if (kind === 'Company') fields = company(id, yearNow);
  else if (kind === 'LLP') fields = partnership(id);
  else fields = {errors: [`Unrecognized format (${id.length} characters). Use a 21-character CIN or an LLPIN like AAA-1234.`]};
  return {id, kind, valid: fields.errors.length === 0, ...fields};
}

export function linesOf(text) {
  if (text.length > MAX_SIZE) throw new RangeError('Input exceeds 2,000,000 characters. Split it into smaller batches.');
  const rows = [];
  let line = 0;
  for (const match of text.matchAll(/[^\r\n]*(?:\r\n?|\n|$)/g)) {
    line++;
    const value = match[0].trim();
    if (!value) continue;
    if (rows.length === MAX_COUNT) throw new RangeError('More than 50,000 identifiers. Split the list into smaller batches.');
    rows.push({value, line, offset: match.index});
  }
  return rows;
}

export function checkBatch(text, yearNow = indiaYear()) {
  const first = new Map();
  return linesOf(text).map(({value, line, offset}) => {
    const result = check(value, yearNow);
    const duplicateOf = first.get(result.id);
    if (!duplicateOf) first.set(result.id, line);
    return {...result, line, offset, original: value, duplicateOf};
  });
}

function cell(value = '') {
  let s = String(value);
  if (/^[\s\u0000-\u001f]*[=+@\-＝＋＠－]/u.test(s)) s = "'" + s;
  return '"' + s.replaceAll('"', '""') + '"';
}

export function csv(rows) {
  const header = ['Line','Input (trimmed)','Identifier','Format','Entity','Listing','State code','State',
    'Incorporation year','Type code','Company type','Industry code','Registration number','Errors','Duplicate of line'];
  const records = rows.map(r => [r.line, r.original, r.id, r.valid ? 'Valid' : 'Invalid', r.kind,
    r.listing, r.region, r.state, r.year, r.type, r.companyType, r.industry, r.registration, r.errors.join(' '), r.duplicateOf]);
  return '\uFEFF' + [header, ...records].map(row => row.map(cell).join(',')).join('\r\n') + '\r\n';
}
