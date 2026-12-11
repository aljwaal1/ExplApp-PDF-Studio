import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const utils=fs.readFileSync(new URL('../core/pdf-studio-utils.js',import.meta.url),'utf8');
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const ocr=fs.readFileSync(new URL('../modules/pdf-ocr-advanced.js',import.meta.url),'utf8');
const {PDFStudioUtils}=vm.runInNewContext(utils+';window',{window:{},document:{}});
const parse=PDFStudioUtils.parsePages;
test('empty input means whole document; order and digit alphabets are preserved',()=>{
  assert.equal(String(parse('',3)),'0,1,2');
  assert.equal(String(parse('٣–۱،2',3)),'2,1,0');
  assert.equal(String(parse('٢,2,1',3,{unique:false})),'1,1,0');
});
test('invalid input never returns a partial PDF selection',()=>{
  for(const token of ['1,typo','0-2','1,4','1-2-3',',1','1,,2','1e0','0x1','2.0','1,'])assert.throws(()=>parse(token,3),undefined,token);
});
test('enormous ranges are refused even when a starting page is valid',()=>{
  assert.throws(()=>parse('1-9007199254740990',3),/1.*3/);
  assert.throws(()=>parse('1'.repeat(14000),3),/طويل/);
});
test('legacy and OCR tools share validation; the preflight exposes a result to assistive technology',()=>{
  assert.match(html,/function parsePages\(s,total,unique=true\)\{return window\.PDFStudioUtils\.parsePages/);
  assert.match(ocr,/return window\.PDFStudioUtils\.parsePages\(value,total\)\.map\(index=>index\+1\)/);
  assert.match(html,/id="pageSelectionHint" class="selection-hint" role="status"/);
  assert.match(html,/if\(refreshPageSelection\(\)\)return;\s+event\.preventDefault\(\);event\.stopImmediatePropagation/);
});
