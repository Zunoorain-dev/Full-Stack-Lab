import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { PublicUser, UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async register(dto: RegisterDto): Promise<{ user: PublicUser }> {
    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = await this.usersService.createRequester({
      fullName: dto.fullName,
      email: dto.email,
      passwordHash,
    });
    return { user };
  }

  async login(
    dto: LoginDto,
  ): Promise<{ accessToken: string; user: PublicUser }> {
    const userRecord = await this.usersService.findByEmail(dto.email);
    if (!userRecord) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const passwordValid = await bcrypt.compare(
      dto.password,
      userRecord.passwordHash,
    );
    if (!passwordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const payload = {
      sub: userRecord.id,
      email: userRecord.email,
      role: userRecord.role,
      fullName: userRecord.fullName,
    };

    const accessToken = await this.jwtService.signAsync(payload, {
      secret: this.configService.get<string>(
        'JWT_SECRET',
        'dev-fixflow-secret-change-me',
      ),
      expiresIn: this.configService.get<string>('JWT_EXPIRES_IN', '1h'),
    });

    return {
      accessToken,
      user: this.usersService.toPublicUser(userRecord),
    };
  }
}
