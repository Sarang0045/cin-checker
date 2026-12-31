import {STATES, TYPES, indiaYear, linesOf, checkBatch, csv, MAX_SIZE} from './checker.mjs';

const $ = id => document.getElementById(id);
const input = $('input');
const sample = [
  'L17110MH1973PLC019786', 'U72900KA2020PTC123456', 'AAA-1234',
  'U62010ZZ2023OPC012345', 'ABC1234'
].join('\n');
const perPage = 25;
const number = n => n.toLocaleString('en-IN');
let rows = [];
let selected = [];
let page = 0;
let revision = 0;

function element(tag, text, className) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (className) el.className = className;
  return el;
}
function icon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns,'svg');
  const use = document.createElementNS(ns,'use');
  use.setAttribute('href', '#'+name);
  svg.setAttribute('aria-hidden','true');
  svg.append(use);
  return svg;
}
function notice(message = '') {
  $('error').hidden = !message;
  $('error').textContent = message;
}
function announce(message) {
  $('status').textContent = message;
}

// Only paint the lines visible in the editor, even for a 50,000-row paste.
function gutter() {
  const lineHeight = parseFloat(getComputedStyle(input).lineHeight);
  const first = Math.floor(input.scrollTop / lineHeight);
  $('numbers').textContent = Array.from({length:input.scrollTop % lineHeight ? 6 : 5}, (_,i)=>first+i+1).join('\n');
  $('numbers').style.transform = 'translateY(-'+(input.scrollTop % lineHeight)+'px)';
}
function edited() {
  revision++;
  rows = [];
  selected = [];
  $('results').hidden = true;
  $('reference').hidden = false;
  $('rows').replaceChildren();
  $('filters').replaceChildren();
  $('paste').hidden = input.value.length > 0;
  $('tally').hidden = !input.value;
  $('local').hidden = !!input.value;
  notice();
  gutter();
  try {
    const n = linesOf(input.value).length;
    $('count').textContent = number(n) + (n === 1 ? ' identifier' : ' identifiers');
  } catch (err) {
    $('count').textContent = 'Over limit';
    notice(err.message);
  }
}
function replace(value) {
  input.value = value;
  input.scrollTop = input.scrollLeft = 0;
  edited();
}
function append(text) {
  const combined = input.value + (input.value && !input.value.endsWith('\n') ? '\n' : '') + text;
  try { linesOf(combined); }
  catch (err) { notice(err.message + ' Nothing was added.'); return; }
  replace(combined);
  announce('List updated. '+$('count').textContent+'.');
}
input.addEventListener('input', edited);
input.addEventListener('scroll', gutter);
input.addEventListener('keydown', e => {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run(); }
});
$('clear').onclick = () => { replace(''); input.focus(); announce('List cleared.'); };
$('example').onclick = () => {
  if (!input.value.trim()) replace(sample);
  else append(sample);
  input.focus();
};
$('paste').onclick = async () => {
  const current = revision;
  try {
    const text = await navigator.clipboard.readText();
    if (current !== revision) return;
    if (!text.trim()) notice('Clipboard is empty. Copy a list first.');
    else append(text);
  } catch {
    if (current === revision) notice('Paste directly into the box using Ctrl+V, ⌘V or a long press.');
  }
  input.focus();
};
$('upload').onclick = () => $('file').click();
$('file').onchange = async event => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  if (!/\.txt$/i.test(file.name)) return notice('Choose a .txt file with one identifier per line.');
  if (file.size > MAX_SIZE) return notice('File exceeds 2 MB. Split it into smaller files.');
  const current = revision;
  try {
    const text = new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    if (current !== revision) return notice('The list changed while the file was loading. Please try again.');
    if (!text.trim()) return notice('This file has no identifiers.');
    if (text.includes('\0')) return notice('Save your file as UTF-8 plain text and try again.');
    append(text);
  } catch { notice('Could not read the file. Choose a UTF-8 text file.'); }
};
function jump(row) {
  input.focus({preventScroll:true});
  const end = input.value.indexOf('\n',row.offset);
  input.setSelectionRange(row.offset, end < 0 ? input.value.length : end);
  input.scrollTop = Math.max(0,(row.line-3)*parseFloat(getComputedStyle(input).lineHeight));
  input.scrollLeft = 0;
  input.scrollIntoView({block:'center'});
}
function record(row) {
  const article = element('article', undefined, 'record grid'+(row.valid ? '' : ' invalid'));
  const main = element('div',undefined,'mainid');
  const id = row.id.length > 80 ? row.id.slice(0,72)+'…' : row.id;
  main.append(element('code',id));
  const line = element('small','Line '+row.line+' · '+(row.kind==='Unknown' ? 'Unknown' : row.kind));
  if (row.duplicateOf) line.append(' · Repeat of line '+row.duplicateOf);
  if (!row.valid) {
    const edit = element('button','Edit line','jump');
    edit.setAttribute('aria-label','Edit line '+row.line);
    edit.onclick = () => jump(row);
    line.append(' · ',edit);
  }
  main.append(line);
  if (row.valid && row.kind === 'Company') main.append(element('small','Industry '+row.industry+' · Reg. '+row.registration));
  const badge = element('span',undefined,'badge');
  badge.append(icon(row.valid ? 'ok':'bad'), row.valid?'Valid':'Invalid');
  article.append(main, badge);
  if (!row.valid || row.kind === 'LLP') {
    const info = element('div',undefined,'explanation');
    if (!row.valid) row.errors.forEach(msg=>info.append(element('p',msg)));
    else info.append(element('p','Limited liability partnership. State and year are not encoded. Company listing and type do not apply.'));
    article.append(info);
  } else {
    for (const [label, value] of [['Listing',row.listing],['State',row.state],['Year',row.year],['Company type',row.companyType]]) {
      const cell = element('div', value, 'cell');
      cell.dataset.label = label;
      cell.setAttribute('aria-label',label+' '+value);
      article.append(cell);
    }
  }
  return article;
}
function renderPage() {
  const start = page * perPage;
  const slice = selected.slice(start, start + perPage);
  const header = element('div',undefined,'grid headings');
  for (const label of ['Identifier','Format','Listing','State','Year','Company type']) header.append(element('span',label));
  $('rows').replaceChildren(header, ...slice.map(record));
  $('pages').hidden = selected.length <= perPage;
  $('prev').disabled = !page;
  $('next').disabled = start+perPage >= selected.length;
  $('range').textContent = number(start+1)+'–'+number(start+slice.length)+' of '+number(selected.length);
  $('export').disabled = !selected.length;
  $('export').title = 'Download all '+number(selected.length)+' matching rows';
}
function focusResults() {
  $('resultsTitle').focus({preventScroll:true});
  $('results').scrollIntoView({block:'start'});
}
function run() {
  notice();
  try { rows = checkBatch(input.value); }
  catch (err) { notice(err.message); input.focus(); return; }
  if (!rows.length) {
    notice('Enter at least one CIN or LLPIN, or choose Try sample.');
    input.focus();
    return;
  }
  const groups = {All:rows, Valid:rows.filter(r=>r.valid), Invalid:rows.filter(r=>!r.valid),
    Repeats:rows.filter(r=>r.duplicateOf)};
  $('filters').replaceChildren();
  for (const [name,items] of Object.entries(groups)) {
    if (name === 'Repeats' && !items.length) continue;
    const button = element('button', name+' '+number(items.length));
    button.disabled = !items.length;
    button.setAttribute('aria-pressed',String(name==='All'));
    button.onclick = () => {
      for (const other of $('filters').children) other.setAttribute('aria-pressed',String(other===button));
      selected = items;
      page = 0;
      renderPage();
      announce('Showing '+name.toLowerCase()+' results. '+items.length+' rows.');
    };
    $('filters').append(button);
  }
  selected = rows;
  page = 0;
  $('reference').hidden = true;
  $('results').hidden = false;
  renderPage();
  focusResults();
  announce('Checked '+rows.length+' identifiers. '+groups.Valid.length+' valid, '+groups.Invalid.length+' invalid.');
}
$('check').onclick = run;
$('prev').onclick = () => { page--; renderPage(); focusResults(); };
$('next').onclick = () => { page++; renderPage(); focusResults(); };
$('export').onclick = () => {
  const url = URL.createObjectURL(new Blob([csv(selected)], {type:'text/csv;charset=utf-8'}));
  const link = element('a');
  link.href = url;
  link.download = 'cinlens-results.csv';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
  announce('Export requested for '+number(selected.length)+' rows.');
};
function showExample(isCin) {
  $('cin').setAttribute('aria-pressed', String(isCin));
  $('llp').setAttribute('aria-pressed', String(!isCin));
  $('segments').hidden = !isCin;
  $('serial').hidden = isCin;
}
$('cin').onclick = () => showExample(true);
$('llp').onclick = () => showExample(false);
$('theme').onclick = () => {
  const dark = document.documentElement.toggleAttribute('data-dark');
  $('theme').replaceChildren(icon(dark?'sun':'moon'));
  $('theme').setAttribute('aria-label',dark?'Switch to light mode':'Switch to dark mode');
};
for (const [target, table] of [['types',TYPES],['states',STATES]]) {
  for (const [key,name] of Object.entries(table).sort()) $(target).append(element('dt',key),element('dd',name));
}
$('guideBtn').onclick = () => {
  $('year').textContent = indiaYear();
  $('guide').showModal();
  $('guide').scrollTop = 0;
};
$('closeGuide').onclick = () => $('guide').close();
edited();
