const assert = require('node:assert/strict');
const test = require('node:test');
const helper = require('../modules/offline-pdf-pack.js');

function fixture(fetcher, seed) {
  const scope = new URL('https://example.com/ExplApp-PDF-Studio/');
  const response = code => ({ok:code===200,status:code,headers:{get:()=>code===200?'application/octet-stream':'text/html'}});
  const saved = new Map((seed||[]).map(path=>[new URL(path,scope).href,response(200)]));
  const cache = {match: async key=>saved.get(String(key)),put:async (key,value)=>saved.set(String(key),value)};
  return {scope,response,saved,cache,pack:helper.create({scope,open:async()=>cache,fetcher})};
}

test('OCR cache advertises completion only while every file is present; retries only missing entries',async()=>{
  const seen=[];
  let fail=true;
  const f=fixture(async url=>{seen.push(url);if(fail&&url.endsWith('ara.traineddata.gz'))throw Error('interrupted');return f.response(200)});
  assert.equal(await f.pack.ready(),false);
  await assert.rejects(f.pack.install(), /interrupted/);
  assert.equal(await f.pack.ready(),false);
  fail=false;
  const progress=[];await f.pack.install(event=>progress.push(event));
  assert.equal(await f.pack.ready(),true);
  assert.equal(seen.filter(x=>x.endsWith('worker.min.js')).length,1);
  assert.equal(progress.at(-1).finished,helper.OCR_FILES.length);
  f.saved.delete(new URL('vendor/tesseract/lang/ara.traineddata.gz',f.scope).href);
  assert.equal(await f.pack.ready(),false);
});
test('reject HTML fallback and never mark failed OCR download as ready',async()=>{
 const f=fixture(async()=>({ok:true,status:200,headers:{get:()=> 'text/html; charset=utf-8'}}));
 await assert.rejects(f.pack.install(),/تنزيل/);
 assert.equal(await f.pack.ready(),false);
 assert.equal(f.saved.size,0);
});
test('worker opts cannot send document OCR work to a caller-provided external origin',()=>{
 const opts=helper.workerOptions('https://example.com/pdfs/?from=home',{logger:()=>1,workerPath:'https://bad.example/',corePath:'https://bad.example/',langPath:'https://bad.example/',workerBlobURL:true});
 assert.equal(opts.workerPath,'https://example.com/pdfs/vendor/worker.min.js');
 assert.equal(opts.corePath,'https://example.com/pdfs/vendor/tesseract/core/');
 assert.equal(opts.langPath,'https://example.com/pdfs/vendor/tesseract/lang/');
 assert.equal(opts.workerBlobURL,false);
 assert.equal(opts.logger(),1);
});
