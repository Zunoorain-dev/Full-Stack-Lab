import { AsyncLocalStorage } from 'node:async_hooks';

/**
 * Per-request context shared by every stage of the NestJS pipeline.
 *
 * Pipes do not receive the request object, so the middleware starts an
 * AsyncLocalStorage "run" for each request. Anything that runs later for the
 * same request (guard, interceptor, pipe, controller, filter) can read it.
 */
export interface RequestContext {
  requestId: string;
  startedAt: number;
  stages: string[]; // the order in which the stages actually ran
}

export const requestContext = new AsyncLocalStorage<RequestContext>();

export const STAGES = {
  middleware: '1-middleware',
  guard: '2-guard',
  interceptorBefore: '3-interceptor',
  pipe: '4-pipe',
  controller: '5-controller',
  interceptorAfter: '6-interceptor',
  filter: '7-filter'
} as const;

/** Records that a stage ran and prints one line (unless FLOW_LOG=off). */
export function trace(stage: string, detail: string): void {
  const ctx = requestContext.getStore();
  if (ctx && ctx.stages[ctx.stages.length - 1] !== stage) ctx.stages.push(stage);
  if (process.env.FLOW_LOG !== 'off') {
    console.log(`[${ctx?.requestId ?? '--------'}] ${stage.padEnd(14)} ${detail}`);
  }
}

/** Value for the X-Request-Flow response header, e.g. "1-middleware > 2-guard > ..." */
export function flowHeader(): string {
  return requestContext.getStore()?.stages.join(' > ') ?? '';
}
