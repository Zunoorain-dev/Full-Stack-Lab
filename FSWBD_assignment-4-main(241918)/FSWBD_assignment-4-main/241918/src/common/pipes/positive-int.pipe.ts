import {
  BadRequestException,
  Injectable,
  ParseIntPipe,
  ArgumentMetadata,
} from '@nestjs/common';

@Injectable()
export class PositiveIntPipe extends ParseIntPipe {
  async transform(value: string, metadata: ArgumentMetadata): Promise<number> {
    if (!/^\d+$/.test(value)) {
      throw new BadRequestException(
        `Parameter "${metadata.data ?? 'id'}" must be a positive integer`,
      );
    }
    const parsed = await super.transform(value, metadata);
    if (parsed < 1) {
      throw new BadRequestException(
        `Parameter "${metadata.data ?? 'id'}" must be at least 1`,
      );
    }
    return parsed;
  }
}
