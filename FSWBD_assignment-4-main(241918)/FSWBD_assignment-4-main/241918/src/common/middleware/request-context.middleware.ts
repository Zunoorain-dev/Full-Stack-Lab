import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { NextFunction, Request, Response } from 'express';

export interface RequestWithContext extends Request {
  requestId?: string;
}

@Injectable()
export class RequestContextMiddleware implements NestMiddleware {
  private readonly logger = new Logger('HTTP');

  constructor(private readonly configService: ConfigService) {}

  use(req: RequestWithContext, res: Response, next: NextFunction): void {
    const requestId = randomUUID();
    const startTime = process.hrtime.bigint();

    req.requestId = requestId;
    res.setHeader('X-Request-Id', requestId);

    const traceEnabled =
      this.configService.get<string>('LIFECYCLE_TRACE') === 'true';
    if (traceEnabled) {
      this.logger.log(
        `[Lifecycle:Middleware:Enter] [${requestId}] ${req.method} ${req.originalUrl}`,
      );
    }

    res.on('finish', () => {
      const durationMs =
        Number(process.hrtime.bigint() - startTime) / 1_000_000;
      const pathOnly = req.originalUrl.split('?')[0];
      this.logger.log(
        `[${requestId}] ${req.method} ${pathOnly} -> ${res.statusCode} (${durationMs.toFixed(2)}ms)`,
      );
    });

    next();
  }
}
