import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Request, Response } from 'express';
import { flowHeader, requestContext, STAGES, trace } from '../request-context';

/**
 * STAGE 7 - Exception filter (only runs when something threw).
 * Every error - from a guard, pipe, controller or a real bug - leaves the API as:
 *   { success: false, statusCode, error, messages: [...], path, method, requestId, timestamp }
 * Unknown errors become a 500 without leaking internal details.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionFilter');

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let messages: string[] = ['Something went wrong on the server'];

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();
      const raw = typeof body === 'string' ? body : (body as { message?: string | string[] }).message ?? exception.message;
      messages = Array.isArray(raw) ? raw : [raw];
    } else {
      this.logger.error(exception instanceof Error ? exception.stack : String(exception));
    }

    trace(STAGES.filter, `${status} ${messages.join(' | ')}`);
    res.setHeader('X-Request-Flow', flowHeader());

    res.status(status).json({
      success: false,
      statusCode: status,
      error: HttpStatus[status] ?? 'ERROR',
      messages,
      path: req.originalUrl,
      method: req.method,
      requestId: requestContext.getStore()?.requestId,
      timestamp: new Date().toISOString()
    });
  }
}
