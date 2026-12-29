import { ArgumentMetadata, BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { STAGES, trace } from '../request-context';

/** STAGE 4 - custom pipe: route param must be a positive whole number ("7" -> 7). */
@Injectable()
export class PositiveIntPipe implements PipeTransform<string, number> {
  transform(value: string, metadata: ArgumentMetadata): number {
    const name = metadata.data ?? 'id';
    if (!/^\d+$/.test(value) || Number(value) < 1) {
      trace(STAGES.pipe, `PositiveIntPipe rejected ${name}="${value}"`);
      throw new BadRequestException(`${name} must be a positive whole number`);
    }
    trace(STAGES.pipe, `PositiveIntPipe ${name}: "${value}" -> ${Number(value)}`);
    return Number(value);
  }
}

/** STAGE 4 - custom pipe: order ids look like KG-1001 (lower case is accepted and fixed). */
@Injectable()
export class OrderIdPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    const id = String(value).trim().toUpperCase();
    if (!/^KG-\d{4,}$/.test(id)) {
      trace(STAGES.pipe, `OrderIdPipe rejected "${value}"`);
      throw new BadRequestException('order id must look like KG-1001');
    }
    trace(STAGES.pipe, `OrderIdPipe "${value}" -> ${id}`);
    return id;
  }
}
