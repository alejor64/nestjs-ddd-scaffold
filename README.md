# NestJS DDD Scaffold

A production-ready NestJS scaffold following Domain-Driven Design (DDD) principles. Clone this repository to bootstrap any NestJS backend without starting from scratch.

## Tech Stack

| Layer          | Technology                           |
| -------------- | ------------------------------------ |
| Framework      | NestJS 11 + TypeScript 5             |
| Database       | PostgreSQL 16                        |
| ORM            | Prisma 7 (multi-file schema)         |
| Authentication | JWT via HTTP-only cookies + Passport |
| Logging        | Pino + pino-pretty (dev)             |
| Validation     | class-validator + class-transformer  |
| Docs           | Swagger at `/doc`                    |
| Rate Limiting  | @nestjs/throttler                    |
| Config         | Zod schema validation                |
| Git Hooks      | Husky + commitlint + lint-staged     |

## Using This Scaffold

1. **Clone or use as a GitHub template**
2. **Rename the project** — update `name` in `package.json` and the app strings in `src/main.ts`
3. **Copy `.env.example` to `.env`** and fill in your values
4. **Start the PostgreSQL container**
5. **Install dependencies**
6. **Add your Prisma models** under `src/prisma/models/`
7. **Generate the Prisma client**
8. **Run your first migration**

```bash
cp .env.example .env              # fill in your values
docker-compose up -d              # start the PostgreSQL container
npm install
# add your models to src/prisma/models/
npm run prisma:generate
npm run prisma:migrate:dev
npm run start:dev
```

## Docker

The project ships with a `docker-compose.yml` that starts a local PostgreSQL 16 container.

```bash
docker-compose up -d              # start the database in the background
docker-compose down               # stop and remove the container
docker-compose down -v            # stop and remove container + volume (wipes data)
```

The database credentials are read from your `.env` file (`DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_PORT`). The `Dockerfile` is intended for production builds — it runs `prisma:migrate:deploy`, `prisma:generate`, and `build` in sequence.

## Environment Variables

Copy `.env.example` to `.env`:

```env
PORT=3000
NODE_ENV=development

# Docker Compose vars (used to build DATABASE_URL)
DB_USER=postgres
DB_PASSWORD=postgres
DB_NAME=mydb
DB_PORT=5432

DATABASE_URL=postgresql://${DB_USER}:${DB_PASSWORD}@localhost:${DB_PORT}/${DB_NAME}

SWAGGER_DOCS_URL=http://localhost:3000/doc-json
FRONTEND_URL=http://localhost:3001

LOG_LEVEL=debug

ACCESS_TOKEN_EXPIRES_IN=1d
REFRESH_TOKEN_EXPIRES_IN_SEC=2592000
JWT_SECRET=your-secret-key

CORS_ORIGINS=http://localhost:3001
```

## Project Structure

```
src/
├── app.module.ts                   # Root module
├── main.ts                         # Bootstrap (Swagger, CORS, validation)
├── root.controller.ts              # GET / → redirect to /doc
│
├── config/
│   ├── configuration.ts            # Zod-validated env config
│   └── test-configuration.ts       # Hardcoded values for test env
│
├── prisma/
│   ├── schema.prisma               # Generator + datasource
│   ├── prisma.module.ts
│   ├── prisma.service.ts
│   ├── migrations/
│   ├── models/                     # One .prisma file per model
│   │   └── prisma-seeds.prisma
│   └── seeds/
│       └── index.ts                # Seed entry point
│
├── common/
│   ├── constants/
│   │   └── throttler.constants.ts  # THROTTLE_PRESETS
│   ├── decorators/
│   │   ├── public.decorator.ts     # @Public() — skip JWT guard
│   │   ├── roles.decorator.ts      # @Roles(...) — role-based access
│   │   └── swagger.decorator.ts    # @EndpointSwaggerDecorator()
│   ├── dtos/
│   │   ├── paginated-response.dto.ts
│   │   └── pagination-query.dto.ts
│   ├── enums/
│   │   └── response.enum.ts
│   ├── guards/
│   │   └── roles.guard.ts
│   ├── types/
│   │   └── pagination-metadata.ts
│   └── modules/
│       ├── pino/                   # Global logger (PinoLoggerService)
│       │   ├── application/services/pino-logger.service.ts
│       │   ├── domain/exceptions/domain.exception.ts
│       │   └── infrastructure/http/dtos/error-response.dto.ts
│       └── transaction-manager/    # Multi-table atomic operations
│           └── infrastructure/persistence/transaction-manager.prisma.ts
│
└── modules/                        # Your domain modules go here
    └── {module-name}/
        ├── domain/
        │   ├── entities/
        │   ├── enums/
        │   └── repositories/
        ├── application/
        │   └── services/
        ├── infrastructure/
        │   ├── http/
        │   │   ├── {entity}.controller.ts
        │   │   └── dtos/
        │   └── persistence/
        │       └── {entity}.prisma.ts
        └── {module-name}.module.ts
```

## Scripts

```bash
# Development
npm run start:dev                   # Watch mode
npm run start:debug                 # Debug + watch

# Build
npm run build
npm run start:prod

# Code quality
npm run lint                        # ESLint --fix
npm run format                      # Prettier --write

# Testing
npm run test
npm run test:watch
npm run test:cov
npm run test:e2e

# Database
npm run prisma:generate
npm run prisma:migrate:dev:create   # Create migration (review SQL first)
npm run prisma:migrate:dev          # Apply pending migrations
npm run prisma:migrate:deploy       # Production deploy
npm run prisma:migrate:reset        # Reset DB (dev only)
npm run prisma:status
npm run prisma:studio
npm run prisma:seed
```

## DDD Architecture

Each module follows a strict three-layer architecture:

| Layer          | Location                | Rules                                              |
| -------------- | ----------------------- | -------------------------------------------------- |
| Domain         | `domain/`               | Zero framework imports. Entities + repo interfaces |
| Application    | `application/services/` | Use cases. No Prisma, no HTTP objects              |
| Infrastructure | `infrastructure/`       | Controllers, DTOs, Prisma repo implementations     |

See `CLAUDE.md` for detailed patterns, rules, and examples.

## Commit Convention

```
feat: add user CRUD endpoints
fix: include password in User.fromPrisma
refactor: extract cookie options to getter
docs: update README
chore: bump dependencies
```

Enforced by commitlint + husky.
