import {randomInt} from 'node:crypto';
import {validTask} from '../lib/actions.mjs';

export function getTask(args) {
  const [level='hard',value]=args;
  if (args.length>2 || (value !== undefined && !/^\d+$/.test(value)))
    throw new Error('Usage: node bin/judge.mjs [easy|medium|hard] [integer-seed]');
  return validTask({level,seed:value===undefined ? randomInt(2147483648) : Number(value)});
}
