import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {callRisk, riskUrl, HOSTED_RISK_URL} from './client.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const assets = new Map([['/', ['index.html','text/html']], ['/index.html', ['index.html','text/html']], ['/app.mjs',['app.mjs','text/javascript']], ['/client.mjs',['client.mjs','text/javascript']], ['/style.css',['style.css','text/css']], ['/evidence/live-run.json',['evidence/live-run.json','application/json']]]);

export function createServer({upstream = HOSTED_RISK_URL, fetcher = fetch, sourceReferenceCommit = null} = {}) {
  riskUrl(upstream);
  return http.createServer(async (req, res) => {
    const send = (status, value) => {res.writeHead(status, {'Content-Type':'application/json', 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(value));};
    try {
      if (req.method === 'POST' && req.url === '/api/risk') {
        if (req.headers.origin && !/^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/.test(req.headers.origin)) return send(403,{error:'Only the local dashboard origin can make requests.'});
        let body = '';
        for await (const chunk of req) {body += chunk;if (body.length > 16384) return send(413,{error:'Request is too large.'});}
        let input;
        try {input = JSON.parse(body);} catch {return send(400,{error:'Request must be JSON.'});}
        let receipt;
        try {receipt = await callRisk(input.weights, {url:upstream, fetcher});}
        catch (err) {return send(502,{error:err.message});}
        receipt.sourceReferenceCommit = sourceReferenceCommit;
        return send(200,receipt);
      }
      if (req.method === 'GET' && req.url === '/api/status') return send(200,{mode:'local-client', upstream, sourceReferenceCommit, note:'This status is configuration, not proof of a completed API call. Source reference is not the hosted deployment commit.'});
      if (req.method !== 'GET') return send(405,{error:'Method not allowed.'});
      const asset = assets.get((req.url || '').split('?')[0]);
      if (!asset) return send(404,{error:'Not found.'});
      let data;
      try {data = await fs.readFile(path.join(root,asset[0]));} catch {return send(404,{error:'No captured live run is available yet.'});}
      res.writeHead(200,{'Content-Type':asset[1]+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(data);
    } catch {if (!res.headersSent) send(500,{error:'Local server could not complete the request.'});else res.end();}
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 18766);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Use a port from 1024 to 65535.');
  const server = createServer({upstream:process.env.AUREN_API_URL,sourceReferenceCommit:process.env.AUREN_SOURCE_COMMIT || null});
  server.listen(port,'127.0.0.1',()=>console.log(`Risk Receipt Desk: http://127.0.0.1:${port}`));
}
