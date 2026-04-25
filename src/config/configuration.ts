import { Logger } from '@nestjs/common';
import dotenv from 'dotenv';
import { z } from 'zod';
import testConfig from './test-configuration';

dotenv.config();

const logger = new Logger('Configuration');

export interface Config {
  port: number;
  databaseUrl: string;
  nodeEnv: string;
  swaggerDocsUrl: string;
  frontendUrl: string;
  logLevel: string;
  accessTokenExpiresIn: string;
  refreshTokenExpiresInSec: string;
  jwtSecret: string;
  cors: string[];
}

export default (): Config => {
  if (process.env.NODE_ENV === 'test') {
    logger.warn('🚨 Test mode detected. Loading test configuration.');
    return testConfig();
  }

  const envSchema = z.object({
    PORT: z.preprocess(val => Number(val), z.number().positive().default(3000)),
    DATABASE_URL: z.url(),
    NODE_ENV: z.enum(['development', 'production', 'staging', 'dev', 'qa']).default('development'),
    SWAGGER_DOCS_URL: z.url(),
    FRONTEND_URL: z.url(),
    LOG_LEVEL: z.enum(['trace', 'debug', 'info', 'warn', 'error', 'fatal']).default('info'),
    ACCESS_TOKEN_EXPIRES_IN: z.string(),
    REFRESH_TOKEN_EXPIRES_IN_SEC: z.string(),
    JWT_SECRET: z.string(),
    CORS_ORIGINS: z.string(),
  });

  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    logger.error('❌ Invalid environment variables:');
    const formattedErrors = result.error.format();
    for (const [key, value] of Object.entries(formattedErrors)) {
      if (key !== '_errors') {
        const errors = Array.isArray(value) ? value : value?._errors;
        if (errors) {
          logger.error(`\t- ${key}: ${errors.join(', ')}`);
        }
      }
    }
    process.exit(1);
  }

  logger.log(`✅ Configuration loaded for ${result.data.NODE_ENV} mode`);

  return {
    port: result.data.PORT,
    databaseUrl: result.data.DATABASE_URL,
    nodeEnv: result.data.NODE_ENV,
    swaggerDocsUrl: result.data.SWAGGER_DOCS_URL,
    frontendUrl: result.data.FRONTEND_URL,
    logLevel: result.data.LOG_LEVEL,
    accessTokenExpiresIn: result.data.ACCESS_TOKEN_EXPIRES_IN,
    refreshTokenExpiresInSec: result.data.REFRESH_TOKEN_EXPIRES_IN_SEC,
    jwtSecret: result.data.JWT_SECRET,
    cors: result.data.CORS_ORIGINS.split(',').map(url => url.trim()),
  };
};
