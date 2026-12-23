import { IsInt, Min } from 'class-validator';

export class AssignRequestDto {
  @IsInt({ message: 'technicianId must be an integer' })
  @Min(1, { message: 'technicianId must be a positive integer' })
  technicianId!: number;
}
