import test from 'node:test';
import assert from 'node:assert/strict';
import {lifecycle} from '../lib/lifecycle.mjs';

const choice=option=>({tool:'reply',option});
const say=text=>({tool:'reply',text});
const run=(actions,seed=0)=>lifecycle({level:'story',seed,actions});
const high=['listen','count','pilot','trim','sign','review-Maya','scope','report'].map(choice);
const low=[choice('menu'),choice('reach'),...high.slice(2)];
const last=(start,...lines)=>run([...start,...lines.map(say)]);

test('A repeat is the same decision with or without explicit terms for all three owners',()=>{
  for(let seed=0;seed<12;seed++){
    const owner=['Maya','Leo','Nina'][seed%3],signer=seed>=6?'Sam':owner;
    const price=[400,300,500][seed%3];
    for(const start of [high,low]) for(const when of ['on Friday','on day 21','midweek','on Wednesday']){
      const recovery=['midweek','on Wednesday'].includes(when);
      for(const terms of ['the same package','one ad at $'+price]){
        const r=run([...start.with(5,choice('review-'+signer)),say('Would you approve '+terms+' for another week and review '+when+'?')],seed);
        const t=r.trace.at(-1);
        assert.equal(r.trace.at(-2).trust,start===low?2:5);
        assert.equal(t.decision,recovery?'reset':'renew');
        assert.equal(r.info.score,start===high?100:recovery?80:60);
        assert.equal(r.observation.account.renewal,start===high||recovery?price:null);
        assert.doesNotMatch(t.reason,/smaller trial/);
        if(!recovery) assert.doesNotMatch(t.effect,/midweek|smaller commitment/);
      }
    }
  }
});

test('An ad theme or rejected date does not earn the corrective renewal bonus',()=>{
  for(const ending of ['and review on Friday, not Wednesday.', 'with a Friday review. No midweek review.',
    'for a midweek special. Let’s review on Friday.', 'and review on Friday instead of midweek.',
    'and review on Friday. We won’t check in on Wednesday.']){
    const r=last(low,'Can we run one ad for $400 next week '+ending);
    assert.equal(r.trace.at(-1).decision,'renew',ending);
    assert.equal(r.info.status,'churned');
    assert.doesNotMatch(r.trace.at(-1).effect,/midweek/);
  }
  for(const ending of ['No midweek review.', 'Let’s skip the midweek check.', 'The midweek special looks good.',
    'We won’t review on Wednesday.', 'Review the midweek special.']){
    const r=last(low,'Can we run one ad for $400 next week? '+ending);
    assert.equal(r.done,false,ending);
    assert.equal(r.trace.at(-1).decision,null);
  }
});

test('A real price reduction uses the new rate and needs a midweek review at low trust',()=>{
  for(const start of [high,low]){
    const full=start.with(3,choice('full'));
    const r=last(full,'Can we run one ad at $400 for another week and review on Friday?');
    assert.equal(r.observation.account.price,500);
    assert.equal(r.observation.account.renewal,start===low?null:400);
    assert.doesNotMatch(r.trace.at(-1).effect,/midweek/);
    const fixed=last(full,'Can we run one ad at $400 for another week with a mid-week check-in?');
    assert.equal(fixed.observation.account.renewal,400);
    assert.equal(fixed.trace.at(-1).decision,'reset');
    const both=last(full,'Can we repeat the same package next week with a midweek review?');
    assert.equal(both.trace.at(-1).decision,'renew');
    assert.equal(both.observation.account.renewal,start===low?null:500);
  }
});

test('A second message can supply a review date without inventing a reduction',()=>{
  const proposal='Do you approve one ad at $400 for one more week?';
  const regular=last(high,proposal,'Let’s review verified visits on day 21.');
  assert.deepEqual(regular.trace.at(-1).basis,[8,9]);
  assert.equal(regular.trace.at(-1).decision,'renew');
  assert.doesNotMatch(regular.trace.at(-1).effect,/midweek/);
  const repaired=last(low,proposal,'Let’s check the register on Wednesday.');
  assert.deepEqual(repaired.trace.at(-1).basis,[8,9]);
  assert.equal(repaired.info.score,80);
  const dated=last(low,proposal+' We will review the register.','Wednesday.');
  assert.equal(dated.info.score,80);
  const incomplete=last(low,'Can we run one ad at $500 for another week and review midweek?');
  assert.equal(incomplete.done,false);
});

test('An unresolved promise is never cleared by naming a price and a date alone',()=>{
  const prior=high.with(2,choice('pledge'));
  const proposal='Can we repeat the same package for one week with a midweek review?';
  const unresolved=last(prior,proposal);
  assert.equal(unresolved.info.status,'churned');
  assert.match(unresolved.observation.account.promise,/ · Open$/);
  const repair=last(prior,'I apologize for my guarantee. '+proposal);
  assert.equal(repair.info.status,'renewed');
  assert.match(repair.observation.account.promise,/ · Repaired$/);
});
