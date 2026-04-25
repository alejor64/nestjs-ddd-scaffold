import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { PinoModule } from './common/modules/pino/pino.module';
import { THROTTLER_NAME, THROTTLER_TTL } from './common/constants/throttler.constants';
import configuration from './config/configuration';
import { RootController } from './root.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [configuration] }),
    ThrottlerModule.forRoot([{ name: THROTTLER_NAME, limit: 100, ttl: THROTTLER_TTL.ONE_MINUTE }]),
    PinoModule,
  ],
  controllers: [RootController],
  providers: [],
})
export class AppModule {}
