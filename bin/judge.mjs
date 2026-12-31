import {createInterface} from 'node:readline';
import {createEpisode} from '../lib/episode.mjs';
import {getTask} from './args.mjs';

// One process, one episode. Only actions come in. No dynamic code imports or replay overrides.
async function judge() {
  const args=process.argv.slice(2);
  const requireCapacity=args.at(-1)==='--capacity';
  if (requireCapacity) args.pop();
  const session=createEpisode(getTask(args),{requireCapacity});
  const print = value => process.stdout.write(JSON.stringify(value)+'\n');
  print(session.read());
  const reader=createInterface({input:process.stdin,terminal:false,crlfDelay:Infinity});
  for await (const line of reader) {
    let action=null;
    if (Buffer.byteLength(line)<=2048) {
      try { action=JSON.parse(line); } catch { /* an unreadable action is a failed turn */ }
    }
    const step=session.step(action);
    print(step);
    if (step.done) {
      reader.close();
      process.stdin.pause();
      return;
    }
  }
  process.stderr.write('Episode ended without a final response. No pass was recorded.\n');
  process.exitCode=2;
}
judge().catch(error => {
  process.stderr.write('Judge stopped. '+error.message+'\n');
  process.exitCode=1;
});
