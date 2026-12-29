import { ArgumentMetadata, BadRequestException, Injectable, ValidationError, ValidationPipe } from '@nestjs/common';
import { STAGES, trace } from '../request-context';

/** Turns class-validator errors into "field: message" strings (works for nested objects too). */
function flatten(errors: ValidationError[], parent = ''): string[] {
  return errors.flatMap((error) => {
    const path = parent ? `${parent}.${error.property}` : error.property;
    const own = Object.values(error.constraints ?? {}).map((msg) => `${path}: ${msg}`);
    return [...own, ...flatten(error.children ?? [], path)];
  });
}

/**
 * STAGE 4 - Pipe for bodies and query strings (global).
 *  - transform: true            -> plain JSON becomes an instance of the DTO class,
 *                                  query strings like "?page=2" become numbers
 *  - whitelist + forbidNonWhitelisted -> unknown fields are REJECTED (400), not silently dropped,
 *                                  so typos such as "prise" are reported
 *  - every problem comes back in one 400 response
 */
@Injectable()
export class AppValidationPipe extends ValidationPipe {
  constructor() {
    super({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
      stopAtFirstError: true,
      exceptionFactory: (errors) => {
        const messages = flatten(errors);
        trace(STAGES.pipe, `rejected: ${messages.join(' | ')}`);
        return new BadRequestException(messages);
      }
    });
  }

  override async transform(value: unknown, metadata: ArgumentMetadata) {
    // Global pipes run BEFORE route pipes. Route params are left to their own pipes
    // (PositiveIntPipe, OrderIdPipe), so they always receive the raw string from the URL.
    if (metadata.type !== 'body' && metadata.type !== 'query') return value;
    trace(STAGES.pipe, `validating ${metadata.type} as ${metadata.metatype?.name ?? 'unknown'}`);
    return super.transform(value, metadata);
  }
}
