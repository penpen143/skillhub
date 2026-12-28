// Skill Hub backend foundation. No external calls or user data storage.
const ORIGIN = 'https://penpen143.github.io';
export function validateRequest(v) {
  return !!v && typeof v === 'object' && !Array.isArray(v) &&
    Object.keys(v).every(k => ['skill','topic','mode'].includes(k)) &&
    ['skill','topic'].every(k => typeof v[k] === 'string' && v[k].trim().length > 0 && v[k].length <= 200) &&
    ['explain','practice','roadmap'].includes(v.mode);
}
export async function mockProvider(v) {
  return {mode:v.mode, skill:v.skill, topic:v.topic, simulated:true,
    content:'Backend connectivity test only. No learning content has been generated.', sources:[]};
}
export default {
  async fetch(request, env) {
    const origin=request.headers.get('Origin');
    const headers={'Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin'};
    if(origin===ORIGIN) Object.assign(headers,{'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type'});
    const reply=(status,data)=>new Response(JSON.stringify(data),{status,headers});
    if(origin && origin!==ORIGIN) return reply(403,{error:'Origin not allowed'});
    if(new URL(request.url).pathname!=='/api/study') return reply(404,{error:'Not found'});
    if(request.method==='OPTIONS') return new Response(null,{status:204,headers});
    if(request.method!=='POST') return reply(405,{error:'Method not allowed'});
    if(!env.STUDY_TOKEN || env.STUDY_TOKEN.length<32) return reply(503,{error:'Access not configured'});
    if(request.headers.get('Authorization')!=='Bearer '+env.STUDY_TOKEN) return reply(401,{error:'Unauthorized'});
    if(!env.STUDY_LIMITER) return reply(503,{error:'Rate limiter not configured'});
    try {
      const limit=await env.STUDY_LIMITER.limit({key:'study-owner'});
      if(!limit.success) return reply(429,{error:'Rate limit exceeded'});
      if(request.headers.get('Content-Type')?.split(';')[0].trim()!=='application/json') return reply(415,{error:'JSON required'});
      const reader=request.body?.getReader();
      if(!reader) return reply(400,{error:'Body required'});
      const decoder=new TextDecoder(); let body='', size=0;
      while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096){await reader.cancel();return reply(413,{error:'Request too large'});}body+=decoder.decode(value,{stream:true});}
      body+=decoder.decode();
      let v;try{v=JSON.parse(body)}catch{return reply(400,{error:'Invalid JSON'});}
      if(!validateRequest(v))return reply(400,{error:'Invalid study request'});
      return reply(200,await mockProvider(v));
    } catch {return reply(503,{error:'Service unavailable'});}
  }
};
