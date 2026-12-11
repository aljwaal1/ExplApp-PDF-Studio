import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('all Studio PWA PDF.js routes explicitly disable eval per Mozilla guidance',()=>{
  const root=new URL('../',import.meta.url);
  const routes=['index.html','excel-tool.js',...fs.readdirSync(new URL('modules/',root)).filter(x=>x.endsWith('.js')).map(x=>'modules/'+x)];
  let total=0;
  for(const entry of routes){
    const content=fs.readFileSync(new URL(entry,root),'utf8');
    for(const m of content.matchAll(/pdfjsLib\.getDocument\s*\(\s*([^)]*)/g)){
      total++;
      assert.match(m[1],/^\{\s*isEvalSupported\s*:\s*false\s*,/,entry);
    }
  }
  assert.ok(total>=10);
});
