import fs from 'node:fs/promises';
import {callRisk} from './client.mjs';
import {publicReceipt} from './public-receipt.mjs';
const request = {NVDA:40,MSFT:30,GOOGL:20,'ETH-USD':10};
const destination = new URL('./evidence/live-run.json',import.meta.url);
try {await fs.access(destination);throw new Error('A captured run already exists. Preserve it rather than silently replacing it.');} catch(error) {if(error.code !== 'ENOENT') throw error;}
const receipt = await callRisk(request,{url:process.env.AUREN_API_URL});
receipt.sourceReferenceCommit=process.env.AUREN_SOURCE_COMMIT || null;
receipt.syntheticPortfolio=true;
await fs.mkdir(new URL('./evidence/',import.meta.url),{recursive:true});
await fs.writeFile(destination,JSON.stringify(publicReceipt(receipt),null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({captured:true,mode:receipt.mode,httpStatus:receipt.httpStatus,score:receipt.result.score,sourceReferenceCommit:receipt.sourceReferenceCommit}));
