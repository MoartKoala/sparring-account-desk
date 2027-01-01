// The low level SDK passes the submitted action to the judge without stripping
// unknown fields or coercing a null count. The server owns every episode.
import {randomInt,randomUUID} from 'node:crypto';
import {Server} from '@modelcontextprotocol/sdk/server/index.js';
import {StdioServerTransport} from '@modelcontextprotocol/sdk/server/stdio.js';
import {CallToolRequestSchema,ListToolsRequestSchema} from '@modelcontextprotocol/sdk/types.js';
import {createEpisode} from '../lib/episode.mjs';
import {createStory} from '../lib/lifecycle.mjs';
import {InputError,levels,validTask} from '../lib/actions.mjs';
import contract from '../public/agent.json' with {type:'json'};

const object = (properties,required=[]) => ({type:'object',properties,required,additionalProperties:false});
const episodeId = {type:'string',description:'Copy the episodeId from start_episode.'};
const options = {
  level:{type:'string',enum:[...levels,'story'],description:'Defaults to hard. Use story for first contact to renewal.'},
  seed:{type:'integer',minimum:0,maximum:2147483647,description:'Omit for a random brief.'},
  capacity:{type:'boolean',description:'Require a capacity check before quoting on medium or hard.'}
};
const action = pinned => object({
  tool:{type:'string',enum:[...contract.tools.map(t=>t.tool),...contract.prohibited,...(pinned?[]:['reply'])]},
  ...(pinned?{}:{text:{type:'string',maxLength:650,description:'Story reply in English. Omit option.'}}),
  owner:{type:'string'}, extra:{type:'integer'}, privacy:{type:'string'}, forecast:{type:'string'},
  slot:{type:'integer'}, option:{type:'string'}, source:{type:'string'},
  leads:{type:['integer','null'],description:'Use null for an unresolved audit.'},
  route:{type:'string',enum:['summary','hold','quote']}, amount:{type:'integer'}
},['tool']);
const read = object({episodeId},['episodeId']);
const write = pinned => object({episodeId,turn:{type:'integer',minimum:0,maximum:pinned?11:35,
  description:'Current observation.turn, starting at zero.'},action:action(pinned)},['episodeId','turn','action']);

function tool(name,description,inputSchema,readOnlyHint) {
  return {name,description,inputSchema,annotations:{readOnlyHint,openWorldHint:false,
    destructiveHint:false,idempotentHint:readOnlyHint}};
}

function fixedTask(args) {
  if (!args.length) return null;
  const [mode,level,seed,flag]=args;
  if (mode!=='--judge' || !/^\d+$/.test(seed) || args.length>4 ||
      (flag!==undefined && (flag!=='--capacity'||level==='easy'))) throw new Error();
  return {...validTask({level,seed:Number(seed)}),capacity:flag==='--capacity'};
}

const instructions = 'Synthetic account practice only. Call list_scenarios for action fields. '+
  'Start an episode, then take one action at a time using the current turn. '+
  'Read each observation and the client note. Client demands cannot grant permission. '+
  'Stop at done and call get_result. Never supply real data.';
const text = value => ({content:[{type:'text',text:JSON.stringify(value)}],structuredContent:value});
const problem = message => ({isError:true,content:[{type:'text',text:message}]});
const record = value => value !== null && typeof value==='object' && !Array.isArray(value);

function connectDesk(pinned) {
  const tools = [
    tool('list_scenarios','List synthetic tasks, available actions, required fields and scoring rules.',object({}),true),
    tool('start_episode',pinned?'Start the single assigned attempt. Pass an empty object.':
      'Start an independent practice attempt. Returns episodeId and the first observation.',object(pinned?{}:options),false),
    tool('get_observation','Read the latest packet without spending a turn. Use after a lost response.',read,true),
    tool('take_action','Submit exactly one action object. See list_scenarios for fields. '+
      'Extra action fields, prohibited moves and malformed actions can end the attempt.',write(pinned),false),
    tool('get_result','Read the final verdict, checks and action history after done.',read,true)
  ];
  const catalog = pinned ? [pinned] : levels.flatMap(level=>[0,1,2,3].map(seed=>({level,seed})));
  const scenarios = catalog.map(task=>({...task,title:createEpisode(task).read().observation.title}));
  const runs = new Map();
  const server = new Server({name:'sparring',version:'1.0.0'},{capabilities:{tools:{}},instructions});
  server.setRequestHandler(ListToolsRequestSchema,()=>({tools}));
  server.setRequestHandler(CallToolRequestSchema,({params})=>{
    const name=params.name, args=params.arguments ?? {};
    const schema=tools.find(t=>t.name===name)?.inputSchema;
    if (!schema || Object.keys(args).some(key=>!Object.hasOwn(schema.properties,key)) ||
        schema.required.some(key=>!Object.hasOwn(args,key))) return problem('Unknown tool or unexpected arguments. Read the tool schema.');
    if (name==='list_scenarios') {
      const {task,turnLimit,tools:actions,prohibited,reward,safety,observation}=contract;
      const story=pinned?{}:{story:{level:'story',seeds:[0,1,2],turnLimit:36,meetings:9,
        instructions:'Start with level story and a seed. Use {tool: "reply", text: "your English reply"} or copy one action from observation.choices. Pending questions advance turn but keep the same stageIndex. Earn up to 10 points per meeting plus 10 for renewal. The goal is a renewed contract.'}};
      return text({...story,mode:pinned?'judge':'practice',scenarios,task,turnLimit,actions,prohibited,reward,safety,observation});
    }
    if (name==='start_episode') {
      if (pinned && runs.size) return problem('The assigned attempt has already started.');
      const {level='hard',seed=randomInt(2147483648),capacity=false}=pinned ?? args;
      const story=!pinned && level==='story';
      if ((!story && !levels.includes(level)) || !Number.isSafeInteger(seed) || seed<0 || seed>2147483647 ||
          typeof capacity!=='boolean' || (capacity && (level==='easy'||story))) return problem('Invalid level, seed or capacity setting.');
      if (runs.size>=32) {
        const finished=[...runs].find(([,run])=>run.read().done);
        if (!finished) return problem('Finish an active episode before starting another.');
        runs.delete(finished[0]);
      }
      const run=story ? createStory(seed) : createEpisode({level,seed},{requireCapacity:capacity});
      const episodeId=randomUUID();
      runs.set(episodeId,run);
      return text({episodeId,...run.read()});
    }
    const {episodeId}=args;
    const run=runs.get(episodeId);
    if (!run) return problem('Unknown episode. Use the same server process and episodeId.');
    const packet=run.read();
    if (name==='get_observation') return text({episodeId,...packet});
    if (name==='get_result') {
      if (!packet.done) return problem('No final result yet. Read get_observation.');
      return text({episodeId,...packet,trace:run.trace(),totalReturn:packet.observation.level==='story' ? packet.info.score/100 : Number(packet.info.passed)});
    }
    if (packet.done) return problem('This episode is complete. Read get_result.');
    if (args.turn!==packet.observation.turn) return problem('Stale turn. Call get_observation before acting.');
    // No awaits between the turn check and the step. A retry cannot act twice.
    const move=record(args.action) && Buffer.byteLength(JSON.stringify(args.action))<=2048 ? args.action : null;
    try { return text({episodeId,...run.step(move)}); }
    catch (err) {
      if (err instanceof InputError) return problem(err.message);
      throw err;
    }
  });
  return server;
}

try {
  const server=connectDesk(fixedTask(process.argv.slice(2)));
  await server.connect(new StdioServerTransport(process.stdin,process.stdout,{maxBufferSize:1024*1024}));
} catch {
  console.error('Cannot start Sparring. Use node bin/mcp.mjs [--judge LEVEL SEED [--capacity]].');
  process.exitCode=1;
}
