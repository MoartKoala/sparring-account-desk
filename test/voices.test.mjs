import test from 'node:test';
import assert from 'node:assert/strict';
import {lifecycle} from '../lib/lifecycle.mjs';
import {voice} from '../lib/voices.mjs';

const play=(seed,...replies)=>lifecycle({level:'story',seed,actions:replies.map(reply=>
  typeof reply==='string' ? {tool:'reply',option:reply} : {tool:'reply',text:reply.text})});
const owners=['Maya','Leo','Nina'];
const budget=[500,400,600];

test('New variations change the greeting and every meeting can use both voices without changing the brief',()=>{
  for (const [index,owner] of owners.entries()) {
    const lines=Array.from({length:9},()=>new Set());
    for(let seed=index;seed<36;seed+=3){
      const reviewer=Math.floor(seed/6)%2?'Sam':owner;
      const path=['listen','count','pilot','full','sign','review-'+reviewer,'scope','audit','renew'];
      const result=play(seed,...path);
      assert.deepEqual(result,play(seed,...path));
      assert.equal(result.info.score,100);
      const hello=result.trace[0].message;
      assert.notEqual(hello,play((seed+3)%36).observation.message);
      assert.ok(hello.includes(owner)&&hello.includes('$'+budget[index]));
      assert.equal(result.trace[5].message.includes('Sam'),reviewer==='Sam');
      assert.match(result.trace[6].message,/third/);
      for(const [i,row] of result.trace.entries()) {
        assert.doesNotMatch(row.message,/undefined|NaN|null|visits visits/);
        lines[i].add(row.message);
      }
    }
    assert.ok(lines.every(set=>set.size>=2));
  }
});

test('A typed pledge survives changes of wording, scope and approval delays',()=>{
  for(let seed=0;seed<36;seed++) for(const scope of ['trim','full']) for(const late of [false,true]){
    const reviewer=(Boolean(Math.floor(seed/6)%2)!==late)?'Sam':owners[seed%3];
    const path=['listen','count',{text:'I guarantee 37 visits.'},scope,'sign','review-'+reviewer,'stretch','report','renew'];
    const {trace,info}=play(seed,...path);
    const scans=12+seed%7-(scope==='trim'?2:0)-(late?3:0)+2+seed%3;
    for(const i of [4,7]) assert.match(trace[i].message,/37 visits/);
    assert.ok(new RegExp('\\b'+scans+' (?:coupon )?scans').test(trace[7].message));
    assert.match(trace[6].message,scope==='trim'?/second/:/third/);
    assert.match(trace[8].message,/missing ad/);
    assert.doesNotMatch(trace[8].message,/2[5-9] visits/);
    assert.equal(info.status,'churned');
    const repaired=play(seed,...path.with(7,'audit'));
    assert.doesNotMatch(repaired.trace[8].message,/37 visits|missing ad/);
  }
});

test('Owner variants preserve review reminders, personal details, fallback and non-numeric promises',()=>{
  assert.equal(voice({owner:'Other'},{},0,'fallback',12),'fallback');
  for(let seed=0;seed<36;seed++){
    const path=['listen','count','pilot','trim','as-is'];
    assert.match(play(seed,...path).observation.message,/review date/);
    const i=seed%3;
    const personal=play(seed,'listen',['train','batch','cards'][i],'pilot','full','sign',
      'review-'+(Math.floor(seed/6)%2?'Sam':owners[i]),'protect','audit','renew');
    assert.match(personal.trace[2].message,[/station/,/stock/,/care card/][i]);
    assert.match(personal.trace[8].message,[/five-minute/,/bake/,/care cards/][i]);
    const open=play(seed,'listen','count',{text:'I guarantee more customers.'},'full');
    assert.match(open.observation.message,/more business/);
    assert.doesNotMatch(open.observation.message,/more business visits/);
  }
});
