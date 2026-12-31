import { createWorld } from './world.mjs';
import { assess } from './grade.mjs';
import { actionName, actionLabel, validTask, InputError } from './actions.mjs';

/** One process-owned interaction. Copies crossing this boundary cannot alter observations in place. */
export function createEpisode(task, {requireCapacity = false} = {}) {
  const validated = validTask(task);
  if (typeof requireCapacity !== 'boolean' || (requireCapacity && validated.level === 'easy')) {
    throw new InputError('Capacity review applies only to Medium and Hard briefs.');
  }
  const world = createWorld(validated, {requireCapacity});
  const events = [];
  let rating = assess(world.inspect(), events);
  function snapshot(reward = 0) {
    return structuredClone({
      observation:world.observe(),reward,done:rating.done,
      info:{status:rating.status,reason:rating.reason,score:rating.score,
        passed:rating.passed,checks:rating.checks}
    });
  }
  function step(action) {
    if (rating.done) throw new InputError('This run has ended. Start a new run to make another decision.');
    const tool = actionName(action?.tool);
    const before = rating.score;
    const next = world.step(structuredClone(action));
    const entry = {turn:next.turn,tool,label:actionLabel(tool),result:next.event};
    events.push(entry);
    const state = world.inspect();
    if (next.turn !== events.length || next.turn > 12 || state.observation.turn !== next.turn) {
      throw new Error('Inconsistent simulation turn.');
    }
    rating = assess(state, events);
    entry.reward = rating.score - before;
    return snapshot(entry.reward / 100);
  }
  return Object.freeze({read:() => snapshot(),step,trace:() => structuredClone(events)});
}

export function runPolicy(task, policy, onTransition) {
  const session = createEpisode(task);
  let packet = session.read();
  while (!packet.done) {
    const action = policy(structuredClone(packet.observation));
    if (action instanceof Promise) throw new TypeError('Use the interactive judge for an asynchronous policy.');
    const apply = () => session.step(action);
    packet = onTransition ? onTransition(packet.observation,action,apply) : apply();
  }
  return {packet,trace:session.trace()};
}
