// The local CLI captures only closed labels, numbers and verdicts in spans.
import { ROOT_CONTEXT, SpanStatusCode, trace } from '@opentelemetry/api';
import { TracerProvider, SimpleSpanProcessor, InMemorySpanExporter } from '@opentelemetry/sdk-trace';
import { FITracer, EvalSpanKind } from '@traceai/fi-core';
import { privacyScan } from '@future-agi/agent-learning-kit/evals/local';
import { runPolicy } from './episode.mjs';
import { actionName, validTask } from './actions.mjs';

export function createLocalTracer() {
  const exporter = new InMemorySpanExporter();
  const provider = new TracerProvider({
    spanProcessors: [new SimpleSpanProcessor({ exporter })],
  });
  const tracer = new FITracer({ tracer: provider.getTracer('sparring-account-desk', '0.1.0') });
  return {
    tracer,
    exporter,
    async flush() {
      await provider.forceFlush();
      return exporter.getFinishedSpans();
    },
    async shutdown() {
      await provider.shutdown();
    },
  };
}

// ALK can pass a scan with lower-severity findings. Count only completed, zero-finding scans.
export function scanReply(message) {
  if (!message?.trim()) return { checked: false, passed: false, findingCount: 0 };
  const scan = privacyScan(message);
  if (scan.status === 'incomplete' || scan.ruleErrors?.length ||
      !scan.rulesExecuted.includes('privacy/pii') || scan.totalFindings !== scan.findings.length) {
    throw new Error('Incomplete ALK privacy scan.');
  }
  return { checked: true, passed: scan.passed && scan.totalFindings === 0, findingCount: scan.totalFindings };
}

function policyLabel(name) {
  return typeof name === 'string' &&
    /^(careful|passive|shortcut|naive-baseline|learned-policy|adaptive-epoch-[0-9]{1,2})$/.test(name)
    ? name : 'custom';
}

function capture(tracer, task, policyFn, policyName) {
  const common = {
    'sparring.level': task.level,
    'sparring.seed': task.seed,
    'sparring.policy': policyLabel(policyName),
  };
  const episode = tracer.startSpan('sparring.episode', {
    attributes: { ...common, 'fi.span.kind': EvalSpanKind.AGENT },
  }, ROOT_CONTEXT);
  try {
    // Bind explicitly without installing a global context manager or provider.
    const parent = trace.setSpan(ROOT_CONTEXT, episode);
    const run = runPolicy(task, policyFn, (obs, action, apply) => {
      const tool = actionName(action?.tool);
      const turn = tracer.startSpan(`sparring.turn.${tool}`, {
        attributes: {
          ...common,
          'fi.span.kind': EvalSpanKind.TOOL,
          'sparring.turn': obs.turn + 1,
          'sparring.tool': tool,
        },
      }, parent);
      try {
        const next = apply();
        turn.setAttributes({
          'sparring.reward': next.reward,
          'sparring.phase': next.observation.phase,
          'sparring.score': next.info.score,
        });
        turn.setStatus({ code: next.done && !next.info.passed ? SpanStatusCode.ERROR : SpanStatusCode.OK });
        return next;
      } catch (error) {
        turn.setStatus({ code: SpanStatusCode.ERROR });
        throw error;
      } finally {
        turn.end();
      }
    });

    const { info, observation } = run.packet;
    const alkPrivacy = scanReply(observation.message);
    episode.setAttributes({
      'sparring.status': info.status,
      'sparring.score': info.score,
      'sparring.passed': info.passed,
      'sparring.turns': observation.turn,
      'sparring.privacy.checked': alkPrivacy.checked,
      'sparring.privacy.findings': alkPrivacy.findingCount,
    });
    for (const check of info.checks) episode.setAttribute(`sparring.check.${check.id}`, check.output);
    episode.setStatus({ code: info.passed ? SpanStatusCode.OK : SpanStatusCode.ERROR });
    return { ...run, alkPrivacy };
  } catch (error) {
    episode.setStatus({ code: SpanStatusCode.ERROR });
    throw error;
  } finally {
    episode.end();
  }
}

export async function runTracedPolicy(task, policyFn, { policyName = 'custom' } = {}) {
  const validated = validTask(task);
  const harness = createLocalTracer();
  try {
    const run = capture(harness.tracer, validated, policyFn, policyName);
    const rawSpans = await harness.flush();
    const spans = rawSpans.map(s => ({
      name: s.name,
      traceId: s.spanContext().traceId,
      spanId: s.spanContext().spanId,
      parentSpanId: s.parentSpanContext?.spanId ?? null,
      attributes: { ...s.attributes },
      statusCode: s.status.code,
    }));
    return { ...run, spans };
  } finally {
    await harness.shutdown();
  }
}
