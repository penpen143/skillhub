import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './worker.mjs';
const token='test-only-token-not-a-production-secret';
const env={STUDY_TOKEN:token,STUDY_LIMITER:{limit:async()=>({success:true})}};
const valid={skill:'C',topic:'Loops',mode:'explain'};
function request(body=valid,headers={},method='POST',path='/api/study'){
return new Request('https://example.invalid'+path,{method,headers:{Origin:'https://penpen143.github.io',Authorization:'Bearer '+token,'Content-Type':'application/json',...headers},...(method==='POST'?{body:JSON.stringify(body)}:{})});
}
test('valid mock request',async()=>{const r=await worker.fetch(request(),env);assert.equal(r.status,200);assert.equal((await r.json()).simulated,true)});
test('wrong token',async()=>assert.equal((await worker.fetch(request(valid,{Authorization:'Bearer wrong'}),env)).status,401));
test('missing secret',async()=>assert.equal((await worker.fetch(request(),{})).status,503));
test('missing limiter',async()=>assert.equal((await worker.fetch(request(),{STUDY_TOKEN:token})).status,503));
test('rate limit',async()=>assert.equal((await worker.fetch(request(),{...env,STUDY_LIMITER:{limit:async()=>({success:false})}})).status,429));
test('wrong origin',async()=>assert.equal((await worker.fetch(request(valid,{Origin:'https://example.invalid'}),env)).status,403));
test('invalid mode',async()=>assert.equal((await worker.fetch(request({...valid,mode:'invalid'}),env)).status,400));
test('unexpected private data',async()=>assert.equal((await worker.fetch(request({...valid,source:'test'}),env)).status,400));
test('oversized body',async()=>assert.equal((await worker.fetch(request({...valid,topic:'x'.repeat(5000)}),env)).status,413));
test('wrong content type',async()=>assert.equal((await worker.fetch(request(valid,{'Content-Type':'text/plain'}),env)).status,415));
test('wrong method',async()=>assert.equal((await worker.fetch(request(valid,{},'GET'),env)).status,405));
test('preflight',async()=>assert.equal((await worker.fetch(request(valid,{},'OPTIONS'),env)).status,204));
test('wrong route',async()=>assert.equal((await worker.fetch(request(valid,{},'POST','/unknown'),env)).status,404));
