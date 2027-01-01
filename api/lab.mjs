import {lifecycle} from '../lib/lifecycle.mjs';
import {evaluateRequest} from '../lib/service.mjs';
import {InputError} from '../lib/actions.mjs';

const maxBytes = 12288;
function json(value,status=200,other={}) {
  return Response.json(value,{status,headers:{
    'cache-control':'no-store',
    'x-content-type-options':'nosniff',
    ...other
  }});
}
async function readBody(request) {
  if (Number(request.headers.get('content-length'))>maxBytes) return null;
  if (!request.body) throw new InputError('The request needs a JSON body.');
  const chunks = [];
  let size = 0;
  const reader = request.body.getReader();
  for (;;) {
    const {done,value} = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size>maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(Buffer.from(value));
  }
  try {
    const input=JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(Buffer.concat(chunks)));
    if (!input || typeof input!=='object' || Array.isArray(input)) throw new Error();
    return input;
  } catch { throw new InputError('Provide one JSON object with a level, a seed and actions.'); }
}

export default {
  async fetch(request) {
    if (request.method!=='POST') return json({error:'Use POST with a JSON body.'},405,{allow:'POST'});
    if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json')
      return json({error:'Use application/json.'},415);
    try {
      const body=await readBody(request);
      if (!body) return json({error:'Requests must fit in 12 KiB.'},413);
      if (body.level==='story') return json(lifecycle(body));
      return json(await evaluateRequest(body));
    } catch (err) {
      if (err instanceof InputError) return json({error:err.message},400);
      return json({error:'The run could not be verified. Restart the practice desk.'},503);
    }
  }
};
