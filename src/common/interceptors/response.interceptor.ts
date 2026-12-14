import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { flowHeader, requestContext, STAGES, trace } from '../request-context';

/** A list result: the interceptor moves the pagination info into "meta". */
export class Page<T> {
  constructor(
    public readonly items: T[],
    public readonly pagination: { total: number; page: number; limit: number; pages: number }
  ) {}
}

/**
 * STAGES 3 and 6 - Interceptor (wraps the controller: code before AND after it).
 *  before: notes the time the controller starts
 *  after : wraps every successful result in one envelope
 *          { success: true, data, meta: { requestId, durationMs, pagination? } }
 *          and sets the X-Response-Time and X-Request-Flow headers
 */
@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const started = Date.now();
    const handler = `${context.getClass().name}.${context.getHandler().name}`;
    trace(STAGES.interceptorBefore, `before ${handler}`);

    const res = context.switchToHttp().getResponse();

    return next.handle().pipe(
      map((result) => {
        const durationMs = Date.now() - started;
        trace(STAGES.interceptorAfter, `after ${handler} (${durationMs} ms) -> wrapping response`);

        res.setHeader('X-Response-Time', `${durationMs}ms`);
        res.setHeader('X-Request-Flow', flowHeader());

        const meta: Record<string, unknown> = { requestId: requestContext.getStore()?.requestId, durationMs };
        if (result instanceof Page) {
          meta.pagination = result.pagination;
          return { success: true, data: result.items, meta };
        }
        return { success: true, data: result ?? null, meta };
      })
    );
  }
}
