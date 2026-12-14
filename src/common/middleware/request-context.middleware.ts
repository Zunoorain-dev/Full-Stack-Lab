import { Injectable, NestMiddleware } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { NextFunction, Request, Response } from 'express';
import { requestContext, STAGES, trace } from '../request-context';

/**
 * STAGE 1 - Middleware (runs first, for every route).
 *  - gives the request an id (reuses an incoming X-Request-Id if the client sent one)
 *  - starts the per-request context used by the later stages
 *  - logs the final status code once the response has been sent
 */
@Injectable()
export class RequestContextMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    const incoming = req.header('x-request-id');
    const requestId = incoming && /^[\w-]{4,40}$/.test(incoming) ? incoming : randomBytes(4).toString('hex');

    res.setHeader('X-Request-Id', requestId);

    requestContext.run({ requestId, startedAt: Date.now(), stages: [] }, () => {
      trace(STAGES.middleware, `${req.method} ${req.originalUrl}`);
      const ctx = requestContext.getStore()!;
      res.on('finish', () => {
        if (process.env.FLOW_LOG !== 'off') {
          console.log(`[${requestId}] 8-response      ${res.statusCode} in ${Date.now() - ctx.startedAt} ms\n`);
        }
      });
      next();
    });
  }
}
