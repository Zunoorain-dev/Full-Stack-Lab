import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Observable, tap } from 'rxjs';
import { map } from 'rxjs/operators';
import { RequestWithContext } from '../middleware/request-context.middleware';

export interface WrappedSuccessResponse<T> {
  success: true;
  data: T;
  requestId: string;
}

@Injectable()
export class ResponseWrapperInterceptor<T>
  implements NestInterceptor<T, WrappedSuccessResponse<T>>
{
  private readonly logger = new Logger(ResponseWrapperInterceptor.name);

  constructor(private readonly configService: ConfigService) {}

  intercept(
    context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<WrappedSuccessResponse<T>> {
    const request = context.switchToHttp().getRequest<RequestWithContext>();
    const requestId = request.requestId ?? 'unknown';
    const traceEnabled =
      this.configService.get<string>('LIFECYCLE_TRACE') === 'true';

    if (traceEnabled) {
      this.logger.log(
        `[Lifecycle:Interceptor:Enter] [${requestId}] ${request.method} ${request.originalUrl}`,
      );
    }

    return next.handle().pipe(
      tap({
        error: (err: unknown) => {
          if (traceEnabled) {
            const msg = err instanceof Error ? err.message : 'Unknown error';
            this.logger.log(
              `[Lifecycle:Interceptor:Error] [${requestId}] Error propagated: ${msg}`,
            );
          }
        },
      }),
      map((data) => {
        if (traceEnabled) {
          this.logger.log(
            `[Lifecycle:Interceptor:Exit] [${requestId}] Wrapping response`,
          );
        }
        if (
          data &&
          typeof data === 'object' &&
          'success' in data &&
          'requestId' in data &&
          (data as Record<string, unknown>).success === true
        ) {
          return data as unknown as WrappedSuccessResponse<T>;
        }
        return {
          success: true,
          data,
          requestId,
        };
      }),
    );
  }
}
