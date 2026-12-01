import { Injectable } from '@nestjs/common';
import {
  AuthUser,
  AuthUserWithPassword,
  CreateUserInput,
  UserStore,
} from '@core/api';
import { PrismaService } from '../prisma.service';

const SAFE_SELECT = {
  id: true,
  email: true,
  name: true,
  role: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class PrismaUserStore implements UserStore {
  constructor(private readonly prisma: PrismaService) {}

  async findByEmailWithPassword(
    email: string,
  ): Promise<AuthUserWithPassword | null> {
    const row = await this.prisma.user.findUnique({
      where: { email },
      select: { ...SAFE_SELECT, password: true },
    });
    if (!row) return null;

    const { password, ...rest } = row;
    return {
      ...rest,
      passwordHash: password,
    };
  }

  async findById(id: string): Promise<AuthUser | null> {
    return this.prisma.user.findUnique({
      where: { id },
      select: SAFE_SELECT,
    });
  }

  async existsByEmail(email: string): Promise<boolean> {
    const row = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    return row !== null;
  }

  async create(input: CreateUserInput): Promise<AuthUser> {
    const name =
      typeof input.extra?.name === 'string' ? input.extra.name : undefined;

    return this.prisma.user.create({
      data: {
        email: input.email,
        password: input.passwordHash,
        name,
      },
      select: SAFE_SELECT,
    });
  }
}
