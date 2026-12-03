import {validateWeights, validateResponse} from './client.mjs';
const $ = id => document.getElementById(id);
let current = null;
let previousLive = null;
let busy = false;
const staticPreview = !['127.0.0.1','localhost','[::1]'].includes(location.hostname);
const percent = value => typeof value === 'number' && Number.isFinite(value) ? `${(value * 100).toFixed(1)}%` : 'Not returned';
function render(receipt, mode) {
  const result = validateResponse(receipt.result);
  $('score').textContent = result.score;
  $('level').textContent = result.level;
  $('mode').textContent = mode === 'live' ? 'LIVE API RESPONSE' : 'RECORDED RESPONSE';
  $('mode').className = `mode ${mode}`;
  $('comparison').textContent = mode === 'recorded' ? 'Historical evidence · not a fresh calculation' : previousLive ? `${result.score - previousLive.result.score >= 0 ? '+' : ''}${result.score - previousLive.result.score} points versus previous live run` : 'First live run in this browser session';
  $('reasons').replaceChildren(...result.reasons.map(reason => {const li = document.createElement('li');li.textContent = reason;return li;}));
  const c = result.concentration || {};
  $('top').textContent = c.top_asset ? `${c.top_asset} · ${percent(c.top_weight)}` : 'Not returned';
  $('effective').textContent = typeof c.effective_assets === 'number' ? c.effective_assets.toFixed(2) : 'Not returned';
  $('volatility').textContent = percent(result.volatility);
  $('drawdown').textContent = percent(result.max_drawdown);
  $('timestamp').textContent = receipt.completedAt || 'Not recorded';
  $('http').textContent = `${receipt.httpStatus || 'Unknown'} · ${receipt.durationMs ?? '?'} ms`;
  $('commit').textContent = receipt.sourceReferenceCommit ? `${receipt.sourceReferenceCommit.slice(0,12)} · source reference, not hosted deployment` : 'Not captured';
  $('evidence').textContent = mode === 'live' ? 'Real request completed against the AUREN API. Underlying market-data freshness is not verified.' : 'Historical API response. Input is inside the receipt; the form does not recalculate this recording. Market-data freshness is not verified.';
  $('raw').textContent = JSON.stringify(receipt,null,2);
  $('download').disabled = false;
  current = structuredClone({...receipt,displayMode:mode});
  if (mode === 'live') previousLive = receipt;
}
function status(message,error = false){$('status').textContent=message;$('status').className=error?'error':'';}
function lockControls(locked){busy=locked;$('run').disabled=locked||staticPreview;$('weights').disabled=locked;$('recorded').disabled=locked;}
if(staticPreview){$('run').disabled=true;$('run').textContent='Live calls: run locally';$('weights').readOnly=true;status('Static recorded preview. Open the recorded run below. For a fresh API call, use the local Node client described in the setup instructions.');}
$('run').addEventListener('click',async()=>{
  if(busy||staticPreview)return;
  lockControls(true);
  try {
    const request=validateWeights(JSON.parse($('weights').value));
    status('Calling the AUREN /risk endpoint through this local client…');
    const response=await fetch('./api/risk',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(request),signal:AbortSignal.timeout(95000)});
    const raw=await response.text();
    let receipt;try{receipt=JSON.parse(raw);}catch{throw new Error('Live API is unavailable on this host. Run the local server, or choose the clearly labeled recording.');}
    if (!response.ok) throw new Error(receipt.error || `Client server returned HTTP ${response.status}.`);
    render(receipt,'live');
    status('Live API response received. Export the receipt to inspect its exact input, output and time.');
  }catch(error){status(error.message,true);if(current){$('mode').textContent='PREVIOUS RUN · REQUEST FAILED';$('mode').className='mode recorded';}}finally{lockControls(false);}
});
$('weights').addEventListener('input',()=>{if(current){$('mode').textContent='PREVIOUS RUN · INPUT EDITED';$('mode').className='mode recorded';status('Input edited. The displayed result belongs to the previous request; run the live API to calculate this input.');}});
$('recorded').addEventListener('click',async()=>{
  if(busy)return;
  lockControls(true);
  try{const response=await fetch('./evidence/live-run.json');if(!response.ok)throw new Error('An authentic captured run has not been added yet.');const receipt=await response.json();if(!['live-local-upstream','live-hosted-api'].includes(receipt.mode))throw new Error('Recording lacks a live upstream provenance label.');$('weights').value=JSON.stringify(receipt.request.weights,null,2);render(receipt,'recorded');status('Opened historical API evidence and restored its input. It is not a new call; edit the input and run the live API to recalculate.');}
  catch(error){status(error.message,true);}finally{lockControls(false);}
});
$('download').addEventListener('click',()=>{if(!current)return;const url=URL.createObjectURL(new Blob([JSON.stringify(current,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='auren-risk-receipt.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
