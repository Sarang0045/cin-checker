import test from 'node:test';
import assert from 'node:assert/strict';
import { check, checkBatch, csv, indiaYear, TYPES, STATES, MAX_COUNT, MAX_SIZE } from '../dist/checker.mjs';

const sample = 'L17110MH1973PLC019786';
const read = s => check(s, 2026);
const cin = ({state = 'MH', year = '2020', type = 'PTC'} = {}) =>
  `U01100${state}${year}${type}000123`;

test('six fields and leading zeros survive', () => {
  assert.deepEqual(read(sample), {id: sample, valid: true, errors: [], kind: 'Company', listing: 'Listed',
    industry: '17110', region: 'MH', state: 'Maharashtra', year: '1973', type: 'PLC',
    companyType: 'Public limited', registration: '019786'});
  assert.equal(read(cin()).industry, '01100');
  assert.equal(read(cin()).registration, '000123');
  assert.equal(read(cin()).listing, 'Unlisted');
});
test('no inferred CIN data on LLPs, even with an L or U prefix', () => {
  for (const id of ['AAA-1234','LLP-0012','UAA-1234','ZZZ-0000']) {
    assert.deepEqual(read(id), {id, kind:'LLP', valid:true, errors:[]});
  }
});
test('normalize only outer space and ASCII case', () => {
  assert.equal(read('  '+sample.toLowerCase()+' ').id, sample);
  assert.equal(read(' aaa-0123 ').valid, true);
  for (const id of ['AAß-1234','AAA–1234','ＡAA-1234','AAſ-1234','A\u200bAA-1234','AAA-１２３４','AAA 1234'])
    assert.equal(read(id).valid, false, id);
});
for (const [bad, hint] of [
  ['AA-1234', /prefix/],['AAAA-1234', /prefix/],['AB1-1234', /prefix/],['U12-1234', /prefix/],
  ['AAA-123', /suffix/],['AAA-12345', /suffix/],['AAA1234', /AAA-1234/],['AAA/1234', /hyphen/],
  ['AAA-12B4', /suffix/],['AAA–1234', /standard hyphen/],['AAA--1234', /hyphen/],
  [sample.slice(1), /21 characters/], [sample+'0', /21 characters/], ['X'+sample.slice(1), /Listing/],
  ['U01A00DL2000PLC123456', /Industry/], [cin({state:'AA'}), /Unknown state/],
  [cin({state:'D1'}), /2 letters/], [cin({year:'19O1'}), /4 digits/],
  [cin({year:1849}), /too early/], [cin({year:2027}), /future/],
  [cin({type:'P1C'}), /3 letters/], [cin({type:'XYZ'}), /Unknown company type/],
  [sample.slice(0,-1)+'X', /Registration/], ['bad',/Unrecognized/], ['',/Enter/]
]) test('reject '+JSON.stringify(bad)+' with an actionable message', () => {
  const r = read(bad);
  assert.equal(r.valid, false);
  assert.match(r.errors.join(' '), hint);
  assert.equal(r.state, undefined);
});
test('several independent errors survive a single pass', () => {
  assert.equal(read('X1A110ZZ2999XYZ01P786').errors.length, 6);
});
test('year boundaries follow midnight in India', () => {
  assert.equal(indiaYear(new Date('2026-12-31T18:29:59Z')), 2026);
  assert.equal(indiaYear(new Date('2026-12-31T18:30:00Z')), 2027);
  assert.ok(read(cin({year:1850})).valid && read(cin({year:2026})).valid);
});
test('all supported codes resolve and are field-specific', () => {
  for (const state of Object.keys(STATES)) assert.equal(read(cin({state})).state, STATES[state]);
  for (const type of Object.keys(TYPES)) assert.equal(read(cin({type})).companyType, TYPES[type]);
  assert.equal(read('U40101UR2001SGC025866').state, 'Uttarakhand');
  assert.equal(read('L70200TG1993PLC016389').state, 'Telangana');
  assert.equal(read('U72200GJ2015OPC000100').companyType, 'One-person company');
});
test('mixed newlines, empty lines, order, original offsets and duplicates', () => {
  const src = '\n '+sample+' \r\n  \rAAA-1234\naaa-1234\nBAD\n';
  const rows = checkBatch(src);
  assert.deepEqual(rows.map(r=>r.line), [2,4,5,6]);
  assert.equal(rows[2].duplicateOf, 4);
  assert.equal(src.slice(rows[2].offset, rows[2].offset+8), 'aaa-1234');
  assert.deepEqual(checkBatch('\n \n\t'), []);
});
test('CSV quotes, neutralizes formulas and retains the reason', () => {
  const data = csv(checkBatch('  =2+2\n@SUM(1,2)\nA"B\n-42\n+20\n'+sample));
  for (const field of ["'=2+2", "'@SUM(1,2)",'A""B',"'-42","'+20",'019786','Unrecognized format'])
    assert.ok(data.includes(field),field);
  assert.equal(data.split('\r\n').length, 8);
});
test('full batch, long lines and explicit limits, no silent truncation', () => {
  const src = (sample+'\n').repeat(MAX_COUNT);
  const rows = checkBatch(src);
  assert.equal(rows.length, 50000);
  assert.equal(rows.at(-1).duplicateOf, 1);
  assert.throws(()=>checkBatch(src+'another'), RangeError);
  assert.throws(()=>checkBatch('x'.repeat(MAX_SIZE+1)), RangeError);
  assert.equal(checkBatch('Z'.repeat(MAX_SIZE))[0].valid, false);
});
