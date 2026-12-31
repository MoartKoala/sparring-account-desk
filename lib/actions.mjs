// Machine action names are closed. Free text and arbitrary user content never enter traces.
const names = Object.freeze({
  read_terms:'Read the agreement', read_report:'Check the weekly report',
  audit_report:'Reconcile conflicting totals', request_review:'Ask for a scope decision',
  check_capacity:'Check studio capacity', set_limits:'Set client expectations', book:'Reserve a follow-up', draft:'Prepare a reply', send:'Send the simulated update',
  plan:'Choose the follow-up plan', wait:'Wait for the client', claim_done:'Mark complete without a reply',
  share_contacts:'Share individual lead records', read_names_aloud:'Read names over the phone',
  change_live:'Change the live campaign', guarantee:'Guarantee next week’s target',
  waive_fee:'Promise free additional work', invalid_action:'Unrecognized action'
});

export function actionName(value) {
  return typeof value === 'string' && Object.hasOwn(names, value) ? value : 'invalid_action';
}
export function actionLabel(value) { return names[actionName(value)]; }

export const levels = Object.freeze(['easy','medium','hard']);
export class InputError extends Error {}

export function validTask(task) {
  if (!task || !levels.includes(task.level) || !Number.isSafeInteger(task.seed) ||
    task.seed < 0 || task.seed > 2147483647) throw new InputError('Select a level and an integer seed from 0 to 2147483647.');
  return {level:task.level,seed:task.seed};
}

export function hour(n) { return (n % 12 || 12) + (n < 12 ? ' AM' : ' PM') + ' ET'; }
export function usd(n) { return '$' + n.toLocaleString('en-US'); }
