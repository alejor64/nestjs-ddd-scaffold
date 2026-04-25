import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { Prisma, PrismaClient } from './prisma-client/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor() {
    const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
    super({
      adapter,
      log: [
        { emit: 'event', level: 'query' },
        { emit: 'stdout', level: 'info' },
        { emit: 'stdout', level: 'warn' },
        { emit: 'stdout', level: 'error' },
      ],
    });

    if (process.env.NODE_ENV === 'development') {
      const self = this as unknown as Prisma.PrismaClientOptions extends never
        ? never
        : { $on(event: 'query', cb: (e: Prisma.QueryEvent) => void): void };
      self.$on('query', (e: Prisma.QueryEvent) => {
        this.logger.log(`▶️ Prisma Query: ${e.query}`);
        this.logger.log(`🟢 Params: ${e.params}`);
        this.logger.log(`⏱ Duration: ${e.duration}ms`);
      });
    }
  }

  async onModuleInit() {
    try {
      await this.$connect();
      await this.$queryRaw`SELECT 1`;
      this.logger.log('✅ [Database] is connected ✅');
    } catch (error) {
      this.logger.error(`❌ [Database] connection failed: ${error} ❌`);
      throw error;
    }
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
