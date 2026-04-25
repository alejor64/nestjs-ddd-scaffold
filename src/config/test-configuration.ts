import { Config } from './configuration';

const testConfig: () => Config = () => ({
  port: 3001,
  databaseUrl: 'postgresql://test:test@127.0.0.1:5433/medi_mant_test',
  nodeEnv: 'test',
  swaggerDocsUrl: 'http://localhost:3001/doc-json',
  frontendUrl: 'http://localhost:3000',
  logLevel: 'debug',
  accessTokenExpiresIn: '1d',
  refreshTokenExpiresInSec: '500',
  jwtSecret: 'test-secret',
  cors: ['http://localhost:3000'],
});

export default testConfig;
