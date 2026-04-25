import { Injectable, LoggerService } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import pino, { Logger } from 'pino';
import { Config } from '../../../../../config/configuration';

@Injectable()
export class PinoLoggerService implements LoggerService {
  private readonly logger: Logger;

  constructor(private readonly configService: ConfigService<Config>) {
    const env = this.configService.get('nodeEnv') as string;
    this.logger = pino({
      level: this.configService.get('logLevel') || 'info',
      transport: env && 'development' === env ? { target: 'pino-pretty' } : undefined,
    });
  }

  log(message: string, context?: string) {
    this.logger.info({ msg: message, context });
  }

  error(message: string, trace?: string, context?: string) {
    const formatted = trace ? `${message}\n${trace}` : message;
    this.logger.error({ msg: formatted, context });
  }

  warn(message: string, context?: string) {
    this.logger.warn({ msg: message, context });
  }

  debug(message: string, context?: string) {
    this.logger.debug({ msg: message, context });
  }
}
