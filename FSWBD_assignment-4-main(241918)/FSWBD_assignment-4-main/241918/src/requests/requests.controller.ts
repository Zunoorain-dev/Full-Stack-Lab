import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { RequestWithContext } from '../common/middleware/request-context.middleware';
import { PositiveIntPipe } from '../common/pipes/positive-int.pipe';
import { AssignRequestDto } from './dto/assign-request.dto';
import { CreateFeedbackDto } from './dto/create-feedback.dto';
import { CreateRequestDto } from './dto/create-request.dto';
import { ListRequestsQueryDto } from './dto/list-requests-query.dto';
import { ReopenRequestDto } from './dto/reopen-request.dto';
import { ResolveRequestDto } from './dto/resolve-request.dto';
import { UpdateRequestDto } from './dto/update-request.dto';
import { RequestsService } from './requests.service';

@Controller('requests')
@UseGuards(JwtAuthGuard, RolesGuard)
export class RequestsController {
  private readonly logger = new Logger(RequestsController.name);

  constructor(
    private readonly requestsService: RequestsService,
    private readonly configService: ConfigService,
  ) {}

  @Post()
  @Roles(Role.REQUESTER)
  @HttpCode(HttpStatus.CREATED)
  create(
    @Body() dto: CreateRequestDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithContext,
  ) {
    if (this.configService.get<string>('LIFECYCLE_TRACE') === 'true') {
      this.logger.log(
        `[Lifecycle:Controller:RequestsController.create] [${req.requestId ?? 'no-id'}] Executing handler for user #${user.id}`,
      );
    }
    return this.requestsService.create(dto, user);
  }

  @Get()
  @Roles(Role.REQUESTER, Role.TECHNICIAN, Role.DISPATCHER)
  @HttpCode(HttpStatus.OK)
  list(
    @Query() query: ListRequestsQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.requestsService.list(query, user);
  }

  @Get(':id/eligible-technicians')
  @Roles(Role.DISPATCHER)
  eligibleTechnicians(@Param('id', PositiveIntPipe) id: number) {
    return this.requestsService.eligibleTechnicians(id);
  }

  @Get(':id')
  @Roles(Role.REQUESTER, Role.TECHNICIAN, Role.DISPATCHER)
  @HttpCode(HttpStatus.OK)
  getDetails(
    @Param('id', PositiveIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.requestsService.getDetails(id, user);
  }

  @Patch(':id')
  @Roles(Role.REQUESTER)
  @HttpCode(HttpStatus.OK)
  update(
    @Param('id', PositiveIntPipe) id: number,
    @Body() dto: UpdateRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.requestsService.update(id, dto, user);
  }

  @Post(':id/cancel')
  @Roles(Role.REQUESTER)
  @HttpCode(HttpStatus.OK)
  cancel(
    @Param('id', PositiveIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.requestsService.cancel(id, user);
  }

  @Post(':id/assign')
  @Roles(Role.DISPATCHER)
  @HttpCode(HttpStatus.OK)
  assign(
    @Param('id', PositiveIntPipe) id: number,
    @Body() dto: AssignRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.requestsService.assign(id, dto, user);
  }

  @Post(':id/start')
  @Roles(Role.TECHNICIAN)
  @HttpCode(HttpStatus.OK)
  start(
    @Param('id', PositiveIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.requestsService.start(id, user);
  }

  @Post(':id/resolve')
  @Roles(Role.TECHNICIAN)
  @HttpCode(HttpStatus.OK)
  resolve(
    @Param('id', PositiveIntPipe) id: number,
    @Body() dto: ResolveRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.requestsService.resolve(id, dto, user);
  }

  @Post(':id/close')
  @Roles(Role.REQUESTER)
  @HttpCode(HttpStatus.OK)
  close(
    @Param('id', PositiveIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.requestsService.close(id, user);
  }

  @Post(':id/reopen')
  @Roles(Role.REQUESTER)
  @HttpCode(HttpStatus.OK)
  reopen(
    @Param('id', PositiveIntPipe) id: number,
    @Body() dto: ReopenRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.requestsService.reopen(id, dto, user);
  }

  @Post(':id/feedback')
  @Roles(Role.REQUESTER)
  @HttpCode(HttpStatus.CREATED)
  submitFeedback(
    @Param('id', PositiveIntPipe) id: number,
    @Body() dto: CreateFeedbackDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.requestsService.submitFeedback(id, dto, user);
  }
}
