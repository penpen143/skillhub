import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { aiProvider, validateRequest } from './worker.mjs';
const token='test-only-token-not-a-production-secret';
const fakeAI={run:async()=>({response:'A loop repeats a block of code.'})};
const env={STUDY_TOKEN:token,STUDY_LIMITER:{limit:async()=>({success:true})},AI:fakeAI};
const valid={skill:'C',topic:'Loops',mode:'explain'};
function request(body=valid,headers={},method='POST',path='/api/study'){
  return new Request('https://example.invalid'+path,{method,headers:{Origin:'https://penpen143.github.io',Authorization:'Bearer '+token,'Content-Type':'application/json',...headers},...(method==='POST'?{body:JSON.stringify(body)}:{})});
}
test('valid request calls AI and returns generated content',async()=>{const r=await worker.fetch(request(),env);const d=await r.json();assert.equal(r.status,200);assert.equal(d.simulated,false);assert.match(d.content,/loop/i)});
test('provider uses configured model and bounded output',async()=>{let seen;await aiProvider(valid,{run:async(m,o)=>{seen={m,o};return {response:'ok'}}});assert.equal(seen.m,'@cf/google/gemma-4-26b-a4b-it');assert.equal(seen.o.max_tokens,2000)});
test('missing AI binding',async()=>assert.equal((await worker.fetch(request(),{...env,AI:undefined})).status,503));
test('wrong token',async()=>assert.equal((await worker.fetch(request(valid,{Authorization:'Bearer wrong'}),env)).status,401));
test('missing secret',async()=>assert.equal((await worker.fetch(request(),{})).status,503));
test('missing limiter',async()=>assert.equal((await worker.fetch(request(),{STUDY_TOKEN:token,AI:fakeAI})).status,503));
test('rate limit',async()=>assert.equal((await worker.fetch(request(),{...env,STUDY_LIMITER:{limit:async()=>({success:false})}})).status,429));
test('wrong origin',async()=>assert.equal((await worker.fetch(request(valid,{Origin:'https://example.invalid'}),env)).status,403));
test('invalid mode',async()=>assert.equal((await worker.fetch(request({...valid,mode:'invalid'}),env)).status,400));
test('full learning guide mode is accepted',async()=>{const r=await worker.fetch(request({...valid,mode:'guide',question:'Build the five-layer guide'}),env);const d=await r.json();assert.equal(r.status,200);assert.equal(d.mode,'guide');assert.match(d.content,/loop/i)});test('structured study notes mode is accepted',async()=>{const r=await worker.fetch(request({...valid,mode:'notes',question:'Create revision notes from my study session'}),env);const d=await r.json();assert.equal(r.status,200);assert.equal(d.mode,'notes');assert.match(d.content,/loop/i)});test('AI knowledge review mode is accepted',async()=>{const r=await worker.fetch(request({...valid,mode:'review',question:'A loop repeats instructions while a condition is true.'}),env);const d=await r.json();assert.equal(r.status,200);assert.equal(d.mode,'review');assert.match(d.content,/loop/i)});
test('unexpected private data',async()=>assert.equal((await worker.fetch(request({...valid,source:'test'}),env)).status,400));
test('oversized body',async()=>assert.equal((await worker.fetch(request({...valid,topic:'x'.repeat(5000)}),env)).status,413));
test('wrong content type',async()=>assert.equal((await worker.fetch(request(valid,{'Content-Type':'text/plain'}),env)).status,415));
test('wrong method',async()=>assert.equal((await worker.fetch(request(valid,{},'GET'),env)).status,405));
test('preflight',async()=>assert.equal((await worker.fetch(request(valid,{},'OPTIONS'),env)).status,204));
test('wrong route',async()=>assert.equal((await worker.fetch(request(valid,{},'POST','/unknown'),env)).status,404));
test('question is optional but bounded',()=>{assert.equal(validateRequest({...valid,question:'Explain with example'}),true);assert.equal(validateRequest({...valid,question:'x'.repeat(1201)}),false)});
