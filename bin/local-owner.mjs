// Start a preinstalled local llama.cpp sidecar for the optional roleplay line.
// Close it with the desk. Never load a model or start a service from a web request.
import {spawn} from 'node:child_process';
import {resolve} from 'node:path';
import {createServer} from 'node:net';
import {once} from 'node:events';
import {existsSync} from 'node:fs';
import {setTimeout as wait} from 'node:timers/promises';
import {makeServer} from '../server.mjs';

const dir=resolve(process.argv[2]??'../local-ai');
const exe=resolve(dir,'bin',process.platform==='win32'?'llama-server.exe':'llama-server');
const model=resolve(dir,'model.gguf');
const port=Number(process.env.PORT||4173);
if(!existsSync(exe)||!existsSync(model)) throw Error('Install the local engine and model as described in docs/conversation.md.');
if(!Number.isInteger(port)||port<1||port>65535||port===18419) throw Error('Choose a different desk port.');
// An unrelated process already listening on the model port must never
// receive practice text or be considered the model that we just launched.
for(const p of [port,18419]) {
  const probe=createServer().listen(p,'127.0.0.1');
  try { await once(probe,'listening'); }
  catch { throw Error('Port '+p+' is already in use. Close the other instance first.'); }
  await new Promise(resolve=>probe.close(resolve));
}
const child=spawn(exe,['--host','127.0.0.1','--port','18419','--no-webui','-m',model,'-c','3072',
  '-t','4','--jinja','--reasoning-budget','0','--chat-template-kwargs','{"enable_thinking":false}'],
  {stdio:'ignore',windowsHide:true});
const stop=()=>{if(child.exitCode===null && !child.killed) child.kill();};
process.once('exit',stop);
for(const signal of ['SIGINT','SIGTERM']) process.once(signal,()=>process.exit(0));
child.once('error',err=>{console.error(err.message);process.exit(1);});
child.once('exit',()=>{console.error('Local model stopped. Check port 18419 or run npm start.');process.exit(1);});
console.log('Loading the local client…');
for(let attempt=0;attempt<90;attempt++) {
  await wait(500);
  const r=await fetch('http://127.0.0.1:18419/health',{signal:AbortSignal.timeout(500),redirect:'error'}).catch(()=>null);
  if(r?.ok) {
    process.env.SPARRING_LOCAL_AI='1';
    makeServer().listen(port,'127.0.0.1',()=>console.log('Sparring + local client at http://127.0.0.1:'+port+'/'));
    break;
  }
  if(attempt===89) throw Error('Local model did not start. Run npm start to practice offline.');
}
