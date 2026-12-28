import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { aiProvider, validateRequest, validateGeneratedCourse } from './worker.mjs';
const token='test-only-token-not-a-production-secret';
const fakeAI={run:async()=>({response:'A loop repeats a block of code.'})};
const env={STUDY_TOKEN:token,STUDY_LIMITER:{limit:async()=>({success:true})},AI:fakeAI};
const valid={skill:'C',topic:'Loops',mode:'explain'};
function request(body=valid,headers={},method='POST',path='/api/study'){
  return new Request('https://example.invalid'+path,{method,headers:{Origin:'https://penpen143.github.io',Authorization:'Bearer '+token,'Content-Type':'application/json',...headers},...(method==='POST'?{body:JSON.stringify(body)}:{})});
}

const sampleCourse={
  title:'Python foundations',
  description:'A structured introduction to Python programming.',
  level:'Beginner',
  modules:[
    {title:'Getting started',objective:'Run a Python program.',topics:['Install or open a Python environment','Run a first script'],practice:'Print a short introduction.',estimatedMinutes:60},
    {title:'Values and decisions',objective:'Use variables and conditional logic.',topics:['Variables and types','Boolean expressions'],practice:'Build a simple decision program.',estimatedMinutes:90},
    {title:'Repetition and functions',objective:'Organize repeated work into functions.',topics:['for and while loops','Function parameters and return values'],practice:'Create reusable number utilities.',estimatedMinutes:120},
    {title:'Collections and project',objective:'Store data and build a small program.',topics:['Lists and dictionaries','Testing a small application'],practice:'Build and test a small contact list.',estimatedMinutes:150}
  ]
};
test('course schema accepts a valid structured curriculum',()=>assert.equal(validateGeneratedCourse(sampleCourse),true));
test('course schema rejects too few modules',()=>assert.equal(validateGeneratedCourse({...sampleCourse,modules:sampleCourse.modules.slice(0,3)}),false));
test('course schema rejects unsafe or unbounded estimates',()=>assert.equal(validateGeneratedCourse({...sampleCourse,modules:sampleCourse.modules.map((m,i)=>i?m:{...m,estimatedMinutes:9999})}),false));
test('course mode returns validated structured curriculum',async()=>{
  const result=await aiProvider({...valid,mode:'course',question:'Beginner; goal: build small Python programs'}, {run:async()=>({response:JSON.stringify(sampleCourse)})});
  assert.equal(result.simulated,false);
  assert.equal(result.course.modules.length,4);
  assert.equal(result.mode,'course');
});
test('course mode rejects malformed model output',async()=>{
  await assert.rejects(()=>aiProvider({...valid,mode:'course'}, {run:async()=>({response:'Here is your course'})}),/valid JSON/);
});
test('course mode rejects structurally incomplete model output',async()=>{
  await assert.rejects(()=>aiProvider({...valid,mode:'course'}, {run:async()=>({response:JSON.stringify({...sampleCourse,modules:[]})})}),/required structure/);
});
test('course mode is accepted by request validation',()=>assert.equal(validateRequest({...valid,mode:'course'}),true));

test('valid request calls AI and returns generated content',async()=>{const r=await worker.fetch(request(),env);const d=await r.json();assert.equal(r.status,200);assert.equal(d.simulated,false);assert.match(d.content,/loop/i)});
test('provider uses configured model and bounded output',async()=>{let seen;await aiProvider(valid,{run:async(m,o)=>{seen={m,o};return {response:'ok'}}});assert.equal(seen.m,'@cf/google/gemma-4-26b-a4b-it');assert.equal(seen.o.max_completion_tokens,2000)});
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

test('OpenAI-compatible adapter uses server-side configuration and parses response',async()=>{
  let seen;
  const result=await aiProvider(valid,undefined,{
    AI_PROVIDER:'openai-compatible',AI_BASE_URL:'https://api.example.test/v1/chat/completions',
    AI_MODEL:'free-model',AI_API_KEY:'server-only-test-key',
    fetchImpl:async(url,options)=>{seen={url,options};return new Response(JSON.stringify({choices:[{message:{content:'A loop repeats instructions.'}}]}),{status:200,headers:{'Content-Type':'application/json'}})}
  });
  assert.equal(result.model,'free-model');
  assert.match(result.content,/loop repeats/i);
  assert.equal(seen.options.headers.Authorization,'Bearer server-only-test-key');
  assert.equal(JSON.parse(seen.options.body).model,'free-model');
});
test('OpenAI-compatible adapter refuses incomplete config without fallback',async()=>{
  await assert.rejects(()=>aiProvider(valid,fakeAI,{AI_PROVIDER:'openai-compatible',AI_BASE_URL:'https://api.example.test/v1/chat/completions'}),/configuration is incomplete/);
});
test('OpenAI-compatible adapter rejects non-HTTPS endpoints',async()=>{
  await assert.rejects(()=>aiProvider(valid,fakeAI,{AI_PROVIDER:'openai-compatible',AI_BASE_URL:'http://api.example.test/chat',AI_MODEL:'free-model',AI_API_KEY:'test',fetchImpl:async()=>{throw new Error('must not fetch')}}),/configuration is incomplete/);
});
test('unsupported provider fails closed',async()=>{
  await assert.rejects(()=>aiProvider(valid,fakeAI,{AI_PROVIDER:'unknown'}),/Unsupported AI provider/);
});
test('provider HTTP errors are not silently routed to another provider',async()=>{
  await assert.rejects(()=>aiProvider(valid,fakeAI,{AI_PROVIDER:'openai-compatible',AI_BASE_URL:'https://api.example.test/chat',AI_MODEL:'free-model',AI_API_KEY:'test',fetchImpl:async()=>new Response('',{status:429})}),/status 429/);
});

test('external provider works without a Cloudflare AI binding',async()=>{
  const externalEnv={
    STUDY_TOKEN:token,
    STUDY_LIMITER:{limit:async()=>({success:true})},
    AI_PROVIDER:'openai-compatible',
    AI_BASE_URL:'https://api.example.test/chat/completions',
    AI_MODEL:'free-model',
    AI_API_KEY:'server-only-test-key',
    fetchImpl:async()=>new Response(JSON.stringify({choices:[{message:{content:'A loop repeats instructions.'}}]}),{status:200,headers:{'Content-Type':'application/json'}})
  };
  const r=await worker.fetch(request(),externalEnv);
  const d=await r.json();
  assert.equal(r.status,200);
  assert.equal(d.model,'free-model');
});
