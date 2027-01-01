import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {Readable} from 'node:stream';
import {pathToFileURL} from 'node:url';
import {ownerReaction} from './lib/owner.mjs';
import handler from './api/lab.mjs';

const files = new Map([
  ['/','text/html'],['/index.html','text/html'],['/lab.js','text/javascript'],
  ['/owners.png','image/png'],['/story.js','text/javascript'],['/story.css','text/css'],
  ['/journey.js','text/javascript'],['/journey.css','text/css'],
  ['/room.js','text/javascript'],['/room.css','text/css'],['/team-state.js','text/javascript'],['/lab.css','text/css'],['/llms.txt','text/plain'],['/agent.json','application/json']
]);
const headers={
  'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
  'Cache-Control':'no-store','Permissions-Policy':'camera=(), microphone=(), geolocation=()'
};
export function makeServer() {
  return createServer(async (req,res) => {
    try {
      const path = new URL(req.url,'http://127.0.0.1').pathname;
      for (const [name,value] of Object.entries(headers)) res.setHeader(name,value);
      if (path==='/api/lab') {
        const init={method:req.method,headers:req.headers};
        if (req.method==='POST') {
          init.body=Readable.toWeb(req);
          init.duplex='half';
        }
        const value=await handler.fetch(new Request('http://127.0.0.1/api/lab',init));
        if(process.env.SPARRING_LOCAL_AI==='1' && value.ok && req.headers['x-story-reaction']==='1') {
          const packet=await value.json();
          if(packet.observation?.level==='story') packet.reaction=await ownerReaction(packet);
          res.writeHead(value.status,Object.fromEntries(value.headers));
          res.end(JSON.stringify(packet));
          return;
        }
        res.writeHead(value.status,Object.fromEntries(value.headers));
        res.end(Buffer.from(await value.arrayBuffer()));
        return;
      }
      if (!['GET','HEAD'].includes(req.method)) {
        res.writeHead(405,{allow:'GET, HEAD'}).end();return;
      }
      if (path==='/favicon.ico') { res.writeHead(204).end();return; }
      if (!files.has(path)) { res.writeHead(404).end('Page not found.');return; }
      const file=new URL('./public'+(path==='/'?'/index.html':path),import.meta.url);
      const data=await readFile(file);
      res.writeHead(200,{'Content-Type':files.get(path)+(path.endsWith('.png')?'':'; charset=utf-8'),'Content-Length':data.length});
      res.end(req.method==='HEAD'?undefined:data);
    } catch {
      if (!res.headersSent) res.writeHead(400);
      res.end('Unable to process this request.');
    }
  });
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const port=Number(process.env.PORT||4173);
  if (!Number.isInteger(port) || port<1 || port>65535) throw new Error('PORT must be in 1..65535.');
  makeServer().listen(port,'127.0.0.1',()=>console.log('Sparring is ready at http://127.0.0.1:'+port+'/'));
}
