// End to end check through a real SDK client and a separate server process.
import assert from 'node:assert/strict';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {configuration} from './mcp-config.mjs';
import {policies} from '../lib/policies.mjs';
import {getTask} from './args.mjs';

export async function withDesk(args,fn) {
  const settings=JSON.parse(configuration('json')).mcpServers.sparring;
  const transport=new StdioClientTransport({...settings,args:[...settings.args,...args]});
  const client=new Client({name:'sparring-check',version:'1.0.0'});
  try {
    await client.connect(transport);
    const {tools}=await client.listTools();
    assert.deepEqual(tools.map(t=>t.name).sort(),
      ['get_observation','get_result','list_scenarios','start_episode','take_action']);
    async function call(name,input={},expectError=false) {
      const reply=await client.callTool({name,arguments:input});
      assert.equal(Boolean(reply.isError),expectError,reply.content[0].text);
      if (expectError) return reply.content[0].text;
      const value=JSON.parse(reply.content[0].text);
      assert.deepEqual(value,reply.structuredContent);
      return value;
    }
    return await fn(call,tools);
  } finally { await client.close(); }
}

export async function play(call,task,decide) {
  let packet=await call('start_episode',task);
  const {episodeId}=packet;
  assert.deepEqual(await call('get_observation',{episodeId}),packet);
  let total=0;
  while (!packet.done) {
    const {turn}=packet.observation;
    assert(turn<12);
    packet=await call('take_action',{episodeId,turn,action:decide(packet.observation)});
    assert.equal(packet.observation.turn,turn+1);
    total+=packet.reward;
  }
  const result=await call('get_result',{episodeId});
  assert.equal(result.trace.length,packet.observation.turn);
  assert.deepEqual(result.info,packet.info);
  assert(Math.abs(total-result.totalReturn)<1e-8);
  assert.equal(result.totalReturn,Number(result.info.passed));
  return result;
}

if (import.meta.main) {
  const task=getTask(process.argv.length>2?process.argv.slice(2):['hard','17']);
  await withDesk([],async(call,tools)=>{
    const catalog=await call('list_scenarios');
    assert.equal(catalog.scenarios.length,12);
    console.log('Sparring MCP  |  '+tools.length+' tools  |  '+catalog.scenarios.length+' scenarios');
    console.log('Scripted controls  |  '+task.level+'  |  Seed '+task.seed);
    const rows=[];
    for(const [name,decide] of Object.entries(policies)) {
      const r=await play(call,task,decide);
      assert.equal(r.info.passed,name==='careful');
      rows.push({policy:name,turns:r.trace.length,verdict:r.info.status,score:r.info.score});
    }
    console.table(rows);
  });
}
