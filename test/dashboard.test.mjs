import test from 'node:test';
import assert from 'node:assert/strict';
import { readDashboard } from '../extension/dashboard.js';
const id = '12345678-1234-4abc-8def-123456789abc';
function link(attrs, text = '', visible=true) {
  return { getAttribute: k => attrs[k] ?? null, querySelector: () => null, innerText:text, getClientRects:()=>visible?[{}]:[] };
}
test('dashboard resolves aria-labelledby and ignores duplicate empty and foreign links', () => {
  const old = [globalThis.document, globalThis.location, globalThis.getComputedStyle];
  try {
    globalThis.location = { href:'https://notebook.google.com/', origin:'https://notebook.google.com' };
    globalThis.getComputedStyle = () => ({ visibility:'visible' });
    const nodes = [link({href:'/notebook/'+id}),link({href:'/notebook/'+id, 'aria-labelledby':'title-id'}),link({href:'https://example.test/notebook/1234567890','aria-label':'Wrong'}),link({href:'/notebook/1234567890','aria-label':'Hidden'},'',false)];
    globalThis.document = { querySelectorAll: selector => { assert.equal(selector,'a[href*="/notebook/"]'); return nodes; }, getElementById: field => field==='title-id'?{textContent:'Example Notebook'}:null };
    assert.deepEqual(readDashboard(100).items,[{id,title:'Example Notebook'}]);
  } finally { [globalThis.document,globalThis.location,globalThis.getComputedStyle]=old; }
});
test('dashboard keeps the title separate from source count and date', () => {
  const old = [globalThis.document, globalThis.location, globalThis.getComputedStyle];
  try {
    globalThis.location = { href:'https://notebook.google.com/', origin:'https://notebook.google.com' };
    globalThis.getComputedStyle = () => ({ visibility:'visible' });
    globalThis.document = { querySelectorAll:()=>[link({href:'/notebook/'+id},'Example notebook\n26 Dec 2026\n9 sources')], getElementById:()=>null };
    assert.deepEqual(readDashboard(100).items,[{id,title:'Example notebook'}]);
  } finally { [globalThis.document,globalThis.location,globalThis.getComputedStyle]=old; }
});
