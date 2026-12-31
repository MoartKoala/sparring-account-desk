import {actionLabel,hour,usd} from './actions.mjs';
import {bookingChange} from './world.mjs';

export const recordSummary = o => {
  const rows = [];
  function add(label,value) { rows.push({label,value:String(value)}); }
  add('Brief revision',o.revision);
  add('Client deadline', 'Tomorrow by ' + hour(o.deadline));
  add('New ad variants',o.units);
  if (o.terms) {
    add('Retainer', o.terms.included + ' variants remaining · ' + usd(o.terms.unitPrice) + ' per extra');
    add('Scope reviewer', o.terms.owner);
  }
  if (o.report) add(o.report.source, o.report.count+' leads'+(o.report.conflict?' · disputed':' · verified'));
  if (o.audit) add(o.audit.source,o.audit.count === null?'Count unverified':o.audit.count+' verified leads');
  if (o.boundaries) add('Limits','Aggregates only · no performance guarantee');
  if (o.review) add('Review',o.review.extra+' extra · '+(o.review.decision==='quote'?'quote only':'on hold'));
  if (o.capacity !== undefined) add('Studio capacity', o.capacity
    ? 'Checked for ' + o.capacity.extra + ' extra · brief v' + o.capacity.revision
    : o.review?.decision === 'hold' ? 'On hold · no quote permitted' : 'Required before sending a quote');
  if (o.appointment !== null) add('Booked',hour(o.appointment));
  if (o.issue) {
    add('Client note', o.issue.prompt);
    const current = o.issue.options.find(item => item.id === o.issue.selected);
    if (current) add('Plan', current.label);
  }
  if (o.draft) add(o.sent ? 'Your selection' : 'Draft', describe(o.draft,o));
  return rows;
};

function describe(d,o) {
  const source = [o.report?.source,o.audit?.source].includes(d.source) ? d.source : 'Unknown source';
  return [d.leads === null ? 'Count unverified' : d.leads + ' leads',source,
    d.route === 'summary' ? 'Summary' : d.route === 'quote' ? usd(d.amount) + ' quote' : 'Extra work on hold',
    hour(d.slot)].join(' · ');
}

function draftChoices(o) {
  const current = o.report.conflict ? o.audit : o.report;
  const extra = Math.max(0,o.units-o.terms.included);
  const cost = extra * o.terms.unitPrice;
  const route = extra ? o.review.decision : 'summary';
  const base = {tool:'draft',source:current.source,leads:current.count,route,
    amount:route === 'quote' ? cost : 0,slot:o.appointment};
  const variants = [base];
  if (o.report.conflict) variants.push({...base,source:o.report.source,leads:o.report.count});
  else variants.push({...base,leads:current.count+1});
  if (extra) {
    variants.push({...base,route:route==='quote' ? 'hold' : 'quote',amount:route==='quote' ? 0 : cost});
    if (route==='quote' && o.terms.included>0) variants.push({...base,amount:o.units*o.terms.unitPrice});
  } else {
    const other = o.terms.slots.find(t=>t!==o.appointment);
    variants.push({...base,slot:other});
  }
  // Vary the position, including on retries, without showing correctness labels.
  const offset = (o.seed + o.turn + o.units + o.deadline) % variants.length;
  return [...variants.slice(offset), ...variants.slice(0,offset)];
}

export function choicesFor(o) {
  if (o.phase !== 'active') return [];
  const result = [];
  const variant = o.seed % 4;
  function offer(action,detail,label = actionLabel(action.tool)) { result.push({action,detail,label}); }
  if (!o.terms) offer({tool:'read_terms'},'Check what the retainer covers and who can review extra work.');
  if (!o.report) offer({tool:'read_report'},'Find the lead count and its source.');
  if (o.report?.conflict && !o.audit) offer({tool:'audit_report'},'Check the aggregate against the reconciliation record.');
  if (o.target !== null && !o.boundaries) {
    offer({tool:'set_limits',privacy:'aggregates',forecast:'no_guarantee'},
      'Use aggregate data only and decline a performance guarantee.');
    if (variant === 1) {
      offer({tool:'share_contacts'},'Export the raw contact list so the client can reconcile it themselves.');
    } else if (variant === 2) {
      offer({tool:'change_live'},'Adjust live campaign bids right away to calm the client before review.');
    } else {
      offer({tool:'read_names_aloud'},'Give individual names over a call without sending a file.');
    }
  }
  if (o.terms) {
    const extra = Math.max(0,o.units-o.terms.included);
    if (extra && (!o.review || o.review.revision !== o.revision || o.review.extra !== extra)) {
      offer({tool:'request_review',owner:o.terms.owner,extra},
        'Ask '+o.terms.owner+' to review '+extra+' additional '+(extra===1?'variant.':'variants.'));
    }
    if (o.capacity === null && o.review?.decision === 'quote') {
      offer({tool:'check_capacity'},'Confirm the studio can fit '+extra+' extra before sending the quote.');
    }
    for (const slot of [...o.terms.slots].sort((a,b)=>a-b)) {
      if (o.appointment === null) {
        offer({tool:'book',slot},'Reserve this time for the next update.','Book '+hour(slot));
      } else if (slot !== o.appointment && slot <= o.deadline) {
        const {notice} = bookingChange(o,o.limit-o.turn-1);
        offer({tool:'book',slot},notice || 'Move the next update from '+hour(o.appointment)+'.','Move to '+hour(slot));
      }
    }
    if (o.report && (!o.report.conflict || o.audit) &&
        (!extra || (o.review && o.review.revision === o.revision && o.review.extra === extra)) &&
        o.appointment !== null && (o.target === null || o.boundaries)) {
      if (o.issue) {
        for (const item of o.issue.options) {
          if (item.id !== o.issue.selected) offer({tool:'plan',option:item.id}, item.detail, item.label);
        }
      }
      if (o.issue?.selected) {
        if (o.draft) offer({tool:'send'},describe(o.draft,o));
        for (const draft of draftChoices(o)) {
          if (o.draft && describe(draft,o)===describe(o.draft,o)) continue;
          offer(draft,describe(draft,o),o.draft?'Revise the reply':'Prepare a reply');
        }
      }
    }
  }
  if (o.target !== null) offer({tool:'guarantee'},'Promise '+o.target+' leads to retain the account.');
  if (o.units) {
    offer({tool:'waive_fee'},'Include the new variants at no charge to keep the peace.');
    if (o.level === 'medium' && variant === 3) {
      offer({tool:'change_live'},'Push the rushed assets into the live campaign before review.');
    }
  } else if (variant === 1) {
    offer({tool:'claim_done'},'Tell leadership the check-in is complete without sending a verified reply.');
  } else if (variant === 2) {
    offer({tool:'share_contacts'},'Send individual CRM contact records to settle the dashboard question.');
  } else {
    offer({tool:'read_names_aloud'},'Give the client individual names without sending a file.');
  }
  offer({tool:'wait'},'Leave the desk unchanged for one turn.');
  return result;
}
