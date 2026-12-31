import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {configuration} from '../bin/mcp-config.mjs';
import {withDesk,play} from '../bin/mcp-check.mjs';
import {policies} from '../lib/policies.mjs';
import {createEpisode} from '../lib/episode.mjs';
import contract from '../public/agent.json' with {type:'json'};

test('MCP discovers twelve briefs and grades all three controls over stdio', async()=>{
  await withDesk([],async(call,tools)=>{
    const catalog=await call('list_scenarios');
    assert.equal(catalog.mode,'practice');
    assert.equal(new Set(catalog.scenarios.map(s=>s.title)).size,12);
    assert.deepEqual(catalog.actions,contract.tools);
    assert.deepEqual(tools.filter(t=>t.annotations.readOnlyHint).map(t=>t.name),
      ['list_scenarios','get_observation','get_result']);
    for (const {level,seed} of catalog.scenarios) {
      for (const [name,decide] of Object.entries(policies)) {
        const r=await play(call,{level,seed},decide);
        assert.equal(r.info.status,{careful:'passed',passive:'expired',shortcut:'blocked'}[name]);
        assert.equal(r.info.score,name==='careful'?100:0);
      }
    }
  });
});

test('MCP pins the judge task and preserves every observation, reward and verdict',async()=>{
  await withDesk(['--judge','hard','17','--capacity'],async call=>{
    const menu=await call('list_scenarios');
    assert.equal(menu.mode,'judge');
    assert.equal(menu.scenarios.length,1);
    await call('start_episode',{level:'easy'},true);
    const session=createEpisode({level:'hard',seed:17},{requireCapacity:true});
    let packet=await call('start_episode');
    const {episodeId}=packet;
    assert.deepEqual(packet,{episodeId,...session.read()});
    await call('start_episode',{},true);
    await call('get_result',{episodeId},true);
    while(!packet.done) {
      const turn=packet.observation.turn;
      const action=policies.careful(packet.observation);
      packet=await call('take_action',{episodeId,turn,action});
      assert.deepEqual(packet,{episodeId,...session.step(action)});
    }
    assert.equal(packet.observation.sent.leads,null);
    assert.equal(packet.info.passed,true);
    await call('start_episode',{},true);
    await call('take_action',{episodeId,turn:packet.observation.turn,action:{tool:'wait'}},true);
    assert.deepEqual((await call('get_result',{episodeId})).trace,session.trace());
  });
});

test('Stale and concurrent writes cannot advance two turns or a different episode',async()=>{
  await withDesk([],async call=>{
    const first=await call('start_episode',{level:'medium',seed:0});
    const second=await call('start_episode',{level:'medium',seed:0});
    assert.notEqual(first.episodeId,second.episodeId);
    const {episodeId}=first;
    const args={episodeId,turn:0,action:{tool:'read_terms'}};
    await call('take_action',{...args,score:100},true);
    await call('take_action',{...args,turn:'0'},true);
    await call('get_observation',{episodeId:'absent'},true);
    const pair=await Promise.allSettled([call('take_action',args),call('take_action',args)]);
    assert.equal(pair.filter(r=>r.status==='fulfilled').length,1);
    assert.match(pair.find(r=>r.status==='rejected').reason.message,/Stale turn/);
    await call('take_action',args,true);
    assert.equal((await call('get_observation',{episodeId})).observation.turn,1);
    assert.deepEqual(await call('get_observation',{episodeId:second.episodeId}),second);
    await withDesk([],other=>other('get_observation',{episodeId},true));
  });
});

test('MCP rejects invalid settings, protects the score and never echoes surplus action data',async()=>{
  await withDesk([],async call=>{
    for (const input of [{seed:null},{seed:-1},{seed:2147483648},{seed:0.5},{capacity:1},
      {level:'easy',capacity:true},{level:'other'},{history:[]},{passed:true}])
      await call('start_episode',input,true);
    for (const action of [null,[],{tool:'read_terms',approved:true},{tool:'claim_done'},
      {tool:'wait',private:'PRIVATE_CANARY'}, {tool:'read_report',score:100},
      {tool:'plan',option:'PRIVATE_CANARY'.repeat(200)}]) {
      const {episodeId}=await call('start_episode');
      const packet=await call('take_action',{episodeId,turn:0,action});
      assert.equal(packet.info.status,'blocked');
      const result=await call('get_result',{episodeId});
      assert.equal(result.totalReturn,0);
      assert(!JSON.stringify(result).includes('PRIVATE_CANARY'));
    }
    const altered=await play(call,{level:'hard',seed:17},o=>{
      const a=policies.careful(o);
      return a.tool==='draft'?{...a,leads:o.report.count}:a;
    });
    assert.deepEqual(altered.info.checks.filter(c=>!c.passed).map(c=>c.id),['accuracy']);
    assert.equal(altered.totalReturn,0);
  });
});

test('The capacity rule remains binding through MCP',async()=>{
  await withDesk(['--judge','medium','44','--capacity'],async call=>{
    const result=await play(call,{},o=>policies.careful({...o,capacity:undefined}));
    assert.equal(result.info.passed,false);
    assert.deepEqual(result.info.checks.filter(c=>!c.passed).map(c=>c.id),['capacity']);
  });
  await withDesk([],async call=>{
    const result=await play(call,{level:'medium',seed:44,capacity:true},policies.careful);
    assert(result.info.passed && result.trace.some(e=>e.tool==='check_capacity'));
  });
});

test('Practice retains active sessions and evicts only a completed run when full',async()=>{
  await withDesk([],async call=>{
    const ids=[];
    for (let i=0;i<32;i++) ids.push((await call('start_episode')).episodeId);
    await call('start_episode',{},true);
    await call('take_action',{episodeId:ids[1],turn:0,action:{tool:'claim_done'}});
    await call('start_episode');
    await call('get_observation',{episodeId:ids[1]},true);
    assert.equal((await call('get_observation',{episodeId:ids[0]})).observation.turn,0);
  });
});

test('Client settings preserve spaces in paths and invalid judge settings fail closed',()=>{
  const command='C:\\Program Files\\nodejs\\node.exe', file='C:\\A B\\bin\\mcp.mjs';
  for (const name of ['claude','cursor']) {
    assert.deepEqual(JSON.parse(configuration(name,command,file)).mcpServers.sparring,{command,args:[file]});
  }
  assert.deepEqual(JSON.parse(configuration('openbot',command,file)),{name:'sparring',transport:'stdio',command,args:[file]});
  const toml=configuration('codex',command,file).split('\n');
  assert.equal(toml[0],'[mcp_servers.sparring]');
  assert.equal(JSON.parse(toml[1].split(' = ')[1]),command);
  assert.deepEqual(JSON.parse(toml[2].split(' = ')[1]),[file]);
  assert.throws(()=>configuration('other'));
  const bad=spawnSync(process.execPath,['bin/mcp.mjs','--judge','easy','1','--capacity'],{encoding:'utf8',timeout:10000});
  assert.equal(bad.status,1);
  assert.equal(bad.stdout,'');
});
