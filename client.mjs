export const MAX_ASSETS = 25;

export function validateWeights(weights) {
  if (!weights || typeof weights !== 'object' || Array.isArray(weights)) throw new Error('Enter an object mapping symbols to percentage weights.');
  const entries = Object.entries(weights);
  if (!entries.length || entries.length > MAX_ASSETS) throw new Error(`Use 1–${MAX_ASSETS} assets.`);
  let sum = 0;
  const symbols = new Set();
  for (const [symbol, value] of entries) {
    if (!/^[A-Za-z0-9][A-Za-z0-9.^=_-]{0,23}$/.test(symbol)) throw new Error(`Invalid symbol: ${symbol.slice(0,24)}`);
    if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0 || value > 100) throw new Error('Weights must be numbers greater than 0 and at most 100.');
    if (symbols.has(symbol.toUpperCase())) throw new Error('A symbol cannot appear twice with different capitalization.');
    symbols.add(symbol.toUpperCase());
    sum += value;
  }
  if (Math.abs(sum - 100) > 0.001) throw new Error(`Percentage weights must sum to 100; received ${sum.toFixed(4)}.`);
  return {weights: Object.fromEntries(entries.map(([symbol, value]) => [symbol.toUpperCase(), value]))};
}

export function validateResponse(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data) || typeof data.score !== 'number' || !Number.isFinite(data.score) || data.score < 0 || data.score > 100) throw new Error('The API did not return a valid score between 0 and 100.');
  if (typeof data.level !== 'string' || !Array.isArray(data.reasons) || data.reasons.some(x => typeof x !== 'string')) throw new Error('The API response is missing its risk level or explanation list.');
  return data;
}

export const HOSTED_RISK_URL = 'https://auren-api-8yrq.onrender.com/risk';
export function riskUrl(value) {
  const url = new URL(value);
  const loopback = url.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);
  const hosted = url.href === HOSTED_RISK_URL;
  if ((!loopback && !hosted) || url.username || url.password || url.search || url.hash || url.pathname !== '/risk') throw new Error('Use the exact advertised AUREN HTTPS endpoint or a credential-free loopback HTTP /risk URL.');
  return url;
}

export async function callRisk(weights, options = {}) {
  const request = validateWeights(weights);
  const url = riskUrl(options.url || HOSTED_RISK_URL);
  const fetcher = options.fetcher || fetch;
  const startedAt = new Date().toISOString();
  const start = performance.now();
  const response = await fetcher(url, {
    method: 'POST', redirect: 'error',
    headers: {'Content-Type': 'application/json', 'Accept': 'application/json'},
    body: JSON.stringify(request), signal: AbortSignal.timeout(options.timeoutMs || 90000)
  });
  const raw = await response.text();
  if (raw.length > 1000000) throw new Error('API response exceeds the one-megabyte limit.');
  if (!response.ok) throw new Error(`AUREN returned HTTP ${response.status}; no recorded result was substituted.`);
  let result;
  try { result = validateResponse(JSON.parse(raw)); }
  catch { throw new Error('AUREN returned an invalid JSON risk response; no recorded result was substituted.'); }
  const responseSha256 = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))),byte=>byte.toString(16).padStart(2,'0')).join('');
  return {schemaVersion: 1, mode: url.href === HOSTED_RISK_URL ? 'live-hosted-api' : 'live-local-upstream', startedAt, completedAt: new Date().toISOString(), durationMs: Math.round(performance.now() - start), upstream: url.href, httpStatus: response.status, responseSha256, request, result, deployedCommit: null, marketDataProvenance:'Not reported by the API. Historical fallback/proxy data may be used; live market freshness is not verified.'};
}
