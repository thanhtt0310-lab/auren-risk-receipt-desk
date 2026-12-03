import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {validateWeights, callRisk, riskUrl, HOSTED_RISK_URL} from '../client.mjs';
import {createServer} from '../server.mjs';
import {publicReceipt} from '../public-receipt.mjs';

const sample = {score:55,level:'Medium Risk',reasons:['Largest holding is 60%'],concentration:{top_asset:'NVDA',top_weight:0.6,effective_assets:1.9}};

test('percentages preserve total and reject fractional or invalid allocations',()=>{
  assert.deepEqual(validateWeights({nvda:60,MSFT:40}),{weights:{NVDA:60,MSFT:40}});
  for (const input of [{NVDA:.6,MSFT:.4},{NVDA:101,MSFT:-1},{NVDA:'100'},{NVDA:NaN},{NVDA:Infinity},{},[],null]) assert.throws(()=>validateWeights(input));
});
test('case collisions cannot silently discard an allocation',()=>assert.throws(()=>validateWeights({nvda:50,NVDA:50}),/twice/));
test('ticker and count bounds reject malformed inputs before a request',()=>{
  assert.throws(()=>validateWeights({'NVDA/../../':100}));
  assert.throws(()=>validateWeights(Object.fromEntries(Array.from({length:26},(_,i)=>['T'+i,100/26]))));
});
test('API destination cannot be redirected to an arbitrary host or credentials',()=>{
  assert.equal(riskUrl('http://127.0.0.1:18765/risk').pathname,'/risk');
  assert.equal(riskUrl(HOSTED_RISK_URL).href,HOSTED_RISK_URL);
  for (const url of ['https://example.com/risk','http://127.0.0.1:1/admin','http://user:secret@localhost:1/risk','http://localhost:1/risk?token=secret','https://auren-api-8yrq.onrender.com.evil.example/risk']) assert.throws(()=>riskUrl(url));
});
test('a live client sends expected wire input and preserves actual upstream output',async()=>{
  let seen;
  const receipt=await callRisk({NVDA:60,MSFT:40},{fetcher:async(url,options)=>{seen={url:String(url),options};return new Response(JSON.stringify(sample),{status:200});}});
  assert.deepEqual(JSON.parse(seen.options.body),{weights:{NVDA:60,MSFT:40}});
  assert.equal(seen.options.redirect,'error');
  assert.equal(receipt.mode,'live-hosted-api');
  assert.equal(receipt.httpStatus,200);
  assert.deepEqual(receipt.result,sample);
  assert.ok(!Number.isNaN(Date.parse(receipt.completedAt)));
});
test('non-success and malformed responses cannot be relabeled as successful recordings',async()=>{
  for (const response of [new Response('pay',{status:402}),new Response('<html>not JSON</html>'),new Response(JSON.stringify({...sample,score:140})),new Response(JSON.stringify({...sample,reasons:[{}]}))]) {
    await assert.rejects(callRisk({NVDA:100},{fetcher:async()=>response}));
  }
});
test('local HTTP route returns traceable upstream receipt and blocks unknown paths/origins',async(t)=>{
  const server=createServer({sourceReferenceCommit:'test-only-sha',fetcher:async()=>new Response(JSON.stringify(sample))});
  server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>new Promise(resolve=>server.close(resolve)));
  const base=`http://127.0.0.1:${server.address().port}`;
  const result=await fetch(base+'/api/risk',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({weights:{NVDA:100}})});
  assert.equal(result.status,200);const receipt=await result.json();assert.equal(receipt.sourceReferenceCommit,'test-only-sha');
  assert.equal(receipt.result.score,55);
  assert.equal((await fetch(base+'/../package.json')).status,404);
  assert.equal((await fetch(base+'/api/risk',{method:'POST',headers:{Origin:'https://evil.example'},body:'{}'})).status,403);
  assert.equal((await fetch(base+'/api/risk',{method:'POST',body:'not json'})).status,400);
  assert.equal((await fetch(base+'/api/risk',{method:'POST',body:'x'.repeat(17000)})).status,413);
});
test('upstream HTTP failures remain failures through the dashboard route',async(t)=>{
  const server=createServer({fetcher:async()=>new Response('unavailable',{status:503})});
  server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>new Promise(resolve=>server.close(resolve)));
  const response=await fetch(`http://127.0.0.1:${server.address().port}/api/risk`,{method:'POST',body:JSON.stringify({weights:{NVDA:100}})});
  assert.equal(response.status,502);assert.match((await response.json()).error,/503/);
});
test('public capture excludes unverified historical feeds and unknown output fields',()=>{
  const reduced=publicReceipt({schemaVersion:1,mode:'live-hosted-api',responseSha256:'original-full-response-hash',request:{weights:{NVDA:100}},result:{...sample,price_series:[999],dates:['2025-01-01','2026-01-01'],drawdown_series:[-1],unknown_feed:'must not publish'}});
  assert.equal(reduced.result.score,55);
  assert.equal(reduced.responseSha256,'original-full-response-hash');
  for(const key of ['price_series','dates','drawdown_series','unknown_feed']){assert.ok(!Object.hasOwn(reduced.result,key));assert.ok(reduced.omittedResultFields.includes(key));}
  assert.equal(reduced.historicalWindow.samples,2);
});
