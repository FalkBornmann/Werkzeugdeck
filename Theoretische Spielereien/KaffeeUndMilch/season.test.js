import test from 'node:test';
import assert from 'node:assert/strict';
import {isChristmasSeason,seasonalChoices} from './season.js';

test('annual season includes all of January 6 and begins on December 1 in Berlin',()=>{
  for(const year of [2024,2026,2027,2032]){
    assert.equal(isChristmasSeason(new Date(year+'-11-30T22:59:59.999Z')),false);
    assert.equal(isChristmasSeason(new Date(year+'-11-30T23:00:00.000Z')),true);
    assert.equal(isChristmasSeason(new Date(year+'-12-31T23:59:59.999Z')),true);
    assert.equal(isChristmasSeason(new Date((year+1)+'-01-06T22:59:59.999Z')),true);
    assert.equal(isChristmasSeason(new Date((year+1)+'-01-06T23:00:00.000Z')),false);
    assert.equal(isChristmasSeason(new Date(year+'-07-01T10:00:00.000Z')),false);
  }
});
test('equivalent instants in other timezones follow the German date',()=>{
  assert.equal(isChristmasSeason(new Date('2026-11-30T18:00:00-05:00')),true);
  assert.equal(isChristmasSeason(new Date('2027-01-07T08:00:00+09:00')),false);
});
test('regular season exposes only the year-round drink combinations',()=>{
  assert.deepEqual(seasonalChoices(false),{
    base:['coffee','tea'],extra:['milk','cream','water'],experiments:['coffee']
  });
  const winter=seasonalChoices(true);
  assert.ok(winter.base.includes('mulledWine') && winter.base.includes('cocoa') && winter.base.includes('punch'));
  assert.ok(winter.extra.includes('rum') && winter.extra.includes('amaretto') && winter.extra.includes('orange'));
  assert.deepEqual(winter.experiments,['coffee','mulledWine','cocoa','punch']);
});
