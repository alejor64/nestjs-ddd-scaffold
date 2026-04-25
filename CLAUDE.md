# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Workflow Principles

1. **Plan before coding**: For changes touching 3+ files, outline the approach first. Find a similar existing module and follow its patterns.
2. **Verify before done**: Run `npm run lint` + `npm run format` + TypeScript compilation after every change.
3. **Minimal impact**: Only change what's necessary. Don't refactor surrounding code, add docstrings to untouched functions, or "improve" code outside the task scope.
4. **Follow existing patterns**: Before implementing anything, find the closest existing module in the codebase and mirror its structure.
5. **Self-correct immediately**: If you introduce a bug or lint error, fix it right away. Don't leave TODOs for later.

## Project Overview

This is a NestJS 11 / TypeScript 5 / PostgreSQL backend following Domain-Driven Design (DDD) principles. It serves as a scaffold — replace project-specific names and add your domain modules under `src/modules/`.

## Development Commands

### Package Manager

This project uses **npm** as the package manager.

### Build and Development

```bash
npm run build                    # Build the application
npm run start                    # Start in production mode
npm run start:dev                # Start in development mode with watch
npm run start:debug              # Start in debug mode with watch
```

### Code Quality

```bash
npm run lint                     # Run ESLint with auto-fix
npm run format                   # Format code with Prettier
```

### Testing

```bash
npm run test                     # Run unit tests
npm run test:watch               # Run unit tests in watch mode
npm run test:cov                 # Run tests with coverage
npm run test:e2e                 # Run E2E tests
```

### Docker / Local Database

The database runs in Docker. Start it before running migrations or the app.

```bash
docker-compose up -d             # Start the PostgreSQL container in the background
docker-compose down              # Stop and remove the container
docker-compose down -v           # Stop container and wipe the volume (destroys data)
```

Credentials are read from `.env` (`DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_PORT`). Copy `.env.example` to `.env` before running these commands.

### Database Operations

```bash
npm run prisma:generate              # Generate Prisma client
npm run prisma:migrate:dev           # Create and apply migration (dev only)
npm run prisma:migrate:dev:create    # Create migration without applying (recommended — review SQL first)
npm run prisma:migrate:deploy        # Deploy migrations (production)
npm run prisma:migrate:reset         # Reset database (dev only)
npm run prisma:status                # Check migration status
npm run prisma:format                # Format Prisma schema files
npm run prisma:studio                # Open Prisma Studio
npm run prisma:seed                  # Run seed files (safe to re-run — all upserts)
```

## Architecture Overview

### Key Technologies

- **Framework**: NestJS 11 with TypeScript 5
- **Database**: PostgreSQL 16
- **ORM**: Prisma 7 (multi-file schema)
- **Authentication**: JWT via HTTP-only cookies + Passport
- **Logging**: Pino + pino-pretty (dev)
- **Validation**: class-validator + class-transformer
- **Docs**: Swagger at `/doc`
- **Rate Limiting**: @nestjs/throttler
- **Config Validation**: Zod

### Module Structure

```
src/modules/{module-name}/
├── domain/                          # Pure business logic — NO framework dependencies
│   ├── entities/                    # Domain entities with validation
│   ├── enums/                       # Domain-specific enums
│   └── repositories/                # Repository INTERFACES (contracts only)
├── application/                     # Use cases — orchestration layer
│   └── services/                    # One use case per file
├── infrastructure/
│   ├── http/
│   │   ├── {entity}.controller.ts   # NestJS controller (HTTP entry point)
│   │   └── dtos/                    # Request/Response DTOs with validation
│   └── persistence/
│       └── {entity}.prisma.ts       # Prisma repository implementation
└── {module-name}.module.ts          # NestJS module configuration
```

## DDD Layer Rules — CRITICAL

**Domain Layer** (`domain/`):

- **ZERO framework imports** — no NestJS, no Prisma, no Express
- Entities validate business invariants using `DomainException`
- Repository interfaces define contracts (NOT implementations)

**Application Layer** (`application/services/`):

- Use cases — one class per operation
- Use `@Inject('RepositoryInterface')` for dependency injection
- **NO Prisma queries** — use repository interfaces only
- **NO HTTP-specific code** (no Request, Response, Headers)

**Infrastructure Layer** (`infrastructure/`):

- Controllers: HTTP entry points with decorators, delegate to use cases
- DTOs: Request/response validation with `class-validator` + `@ApiProperty`
- Repositories: Prisma implementations of domain repository interfaces

**FORBIDDEN**:

```typescript
// ❌ WRONG — Prisma in use case
async execute() {
  return this.prisma.user.findMany();
}

// ✅ CORRECT — use repository interface
async execute() {
  return this.userRepository.findMany({ conditions: {} });
}

// ❌ WRONG — business logic in controller
@Post()
async create(@Body() dto: CreateDto) {
  const exists = await this.repo.findByEmail(dto.email);
  if (exists) throw new ConflictException();
  return this.repo.create(dto);
}

// ✅ CORRECT — controller delegates to use case
@Post()
async create(@Body() dto: CreateDto) {
  return this.createUseCase.execute(dto);
}
```

## Entity Pattern

```typescript
export class User {
  public readonly id?: string;
  public readonly firstName: string;
  public readonly email: string;

  constructor(props: UserProps) {
    Object.assign(this, props);
    this.validate();
  }

  validate(): void {
    if (!this.email) {
      throw new DomainException({
        message: 'User must have an email',
        statusCode: HttpStatus.BAD_REQUEST,
      });
    }
  }

  toJSON() {
    /* return plain object */
  }

  static fromPrisma(data: PrismaUser): User {
    return new User({
      id: data.id,
      // ... map all fields
    });
  }
}
```

**Rules**:

- **Do NOT include `createdAt`/`updatedAt` in entities** — Prisma handles timestamps automatically
- Use `DomainException` for business rule violations — not generic `Error`
- Include `validate()` for invariant checks
- Include `toJSON()` for serialization (excludes sensitive fields like `password`)
- Include `static fromPrisma()` for Prisma → Domain conversion

## Repository Pattern

### Repository Interface (Domain Layer)

```typescript
export interface UserRepositoryInterface {
  create(user: User): Promise<User>;
  findUnique(params: { conditions: Record<string, unknown> }): Promise<User | null>;
  findMany(params: {
    conditions?: Record<string, unknown>;
    pagination?: { page: number; perPage: number };
  }): Promise<User[]>;
  update(id: string, data: Partial<User>): Promise<User>;
  count(conditions?: Record<string, unknown>): Promise<number>;
}
```

**Rules**:

- Prefer **generic, flexible methods** over many specialized ones
- Avoid separate `findByEmail`, `findByName` methods — use `findUnique({ conditions: { email } })`
- Exception: `findById` is acceptable as a convenience method since it's used everywhere

### Repository Implementation (Infrastructure Layer)

```typescript
@Injectable()
export class UserRepository implements UserRepositoryInterface {
  constructor(private readonly prisma: PrismaService) {}

  async findUnique(params: { conditions: Record<string, unknown> }): Promise<User | null> {
    const result = await this.prisma.user.findFirst({
      where: { ...params.conditions, deletedAt: null },
    });
    return result ? User.fromPrisma(result) : null;
  }
}
```

**Rules**:

- **Always add `deletedAt: null`** to queries for soft-deletable entities
- Prisma-specific syntax belongs ONLY in repository implementations

## Use Case Pattern

```typescript
@Injectable()
export class CreateUserUseCase {
  constructor(
    @Inject('UserRepositoryInterface')
    private readonly userRepository: UserRepositoryInterface,
  ) {}

  async execute(data: CreateUserDto): Promise<UserResponseDto> {
    const existing = await this.userRepository.findUnique({ conditions: { email: data.email } });
    if (existing) {
      throw new DomainException({
        message: 'Email already in use',
        statusCode: HttpStatus.CONFLICT,
      });
    }

    const user = new User({ firstName: data.firstName, email: data.email });
    const created = await this.userRepository.create(user);
    return UserResponseDto.fromEntity(created);
  }
}
```

**Rules**:

- **Always validate entity existence** before create/update operations
- Use `DomainException` with `HttpStatus` codes
- Use case names: `create-{entity}`, `get-{entity}`, `get-{entities}`, `update-{entity}`, `delete-{entity}`
- Don't catch errors in use cases — let the global exception filter handle it

## Controller Pattern

Controllers are thin HTTP adapters — delegate ALL logic to use cases:

```typescript
@Controller('users')
export class UserController {
  constructor(
    private readonly createUserUseCase: CreateUserUseCase,
    private readonly getUsersUseCase: GetUsersUseCase,
  ) {}

  @Post()
  @EndpointSwaggerDecorator({
    summary: 'Create a new user',
    responseType: UserResponseDto,
    bodyType: CreateUserDto,
    successStatus: HttpStatus.CREATED,
  })
  async createUser(@Body() data: CreateUserDto): Promise<UserResponseDto> {
    return this.createUserUseCase.execute(data);
  }

  @Get(':id')
  @EndpointSwaggerDecorator({ summary: 'Get user by ID', responseType: UserResponseDto })
  async getUserById(@Param('id', new ParseUUIDPipe()) id: string): Promise<UserResponseDto> {
    return this.getUserByIdUseCase.execute(id);
  }
}
```

**Rules**:

- Controllers must have **ZERO business logic** — only call `useCase.execute()` and return
- Use `@EndpointSwaggerDecorator()` on every endpoint (`src/common/decorators/swagger.decorator.ts`)
- Use `ParseUUIDPipe` for UUID route parameters
- Use `@Public()` decorator for routes that skip auth (`src/common/decorators/public.decorator.ts`)
- Use `@Throttle(THROTTLE_PRESETS.X)` for rate-sensitive endpoints

## DTO Patterns

### Request DTOs

```typescript
export class CreateUserDto {
  @ApiProperty({ type: String })
  @IsString()
  @IsNotEmpty()
  firstName: string;

  @ApiProperty({ type: String })
  @IsEmail()
  email: string;

  @ApiPropertyOptional({ type: String })
  @IsOptional()
  @IsString()
  phoneNumber?: string;
}
```

**Rules**:

- **Every property MUST have `@ApiProperty` or `@ApiPropertyOptional`** — otherwise Swagger displays incorrectly
- Use `@IsEnum()` for ALL enum fields
- Use `@IsUUID()` for ALL ID fields
- Use `@IsNotEmpty()` with `@IsString()` for required strings

### Query DTOs (Pagination)

Always **extend `PaginationQueryDto`** — never recreate page/perPage fields:

```typescript
export class UserQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ type: String })
  @IsOptional()
  @IsString()
  searchQuery?: string;
}
```

### Response DTOs

```typescript
export class UserResponseDto {
  @ApiProperty({ type: String }) id: string;
  @ApiProperty({ type: String }) firstName: string;
  @ApiPropertyOptional({ type: String }) phoneNumber?: string;

  constructor(entity: User) {
    this.id = entity.id!;
    this.firstName = entity.firstName;
    this.phoneNumber = entity.phoneNumber ?? undefined;
  }

  static fromEntity(entity: User): UserResponseDto {
    return new UserResponseDto(entity);
  }
}
```

**Rules**:

- Use `?? undefined` for optional fields — **never `|| ''`**
- Common DTOs in `src/common/dtos/` — **always use them, never recreate**:
  - `PaginatedResponseDto<T>` — for paginated list responses
  - `PaginationQueryDto` — extend for query DTOs with page/perPage

## Authentication

### How it works

- **HTTP-only cookies only** — no Bearer token support, no Authorization header
- `accessToken` cookie: short-lived JWT (configurable via `ACCESS_TOKEN_EXPIRES_IN`)
- `refreshToken` cookie: long-lived JWT (configurable via `REFRESH_TOKEN_EXPIRES_IN_SEC`)
- JWT payload contains only `{ id: string }` — nothing else
- Global `JwtAuthGuard` enforces authentication everywhere
- Use `@Public()` to skip auth on a route

### Public routes

```typescript
@Public()
@Post('signup')
async signup(@Body() dto: SignUpDto) { ... }
```

**FORBIDDEN**:

```typescript
// ❌ WRONG — Bearer token
Authorization: Bearer<token>;

// ❌ WRONG — expanding JWT payload
const payload = { id: userId, email: user.email, role: user.role };

// ✅ CORRECT — cookie only, minimal payload
const payload = { id: userId };
```

## Rate Limiting / Throttling

Use centralized constants from `src/common/constants/throttler.constants.ts`.

**IMPORTANT**: TTL values are in **milliseconds** in @nestjs/throttler v5+.

```typescript
import { THROTTLE_PRESETS } from 'src/common/constants/throttler.constants';

THROTTLE_PRESETS.STRICT; // 2 req/min  — signup, password reset
THROTTLE_PRESETS.STANDARD; // 10 req/5min — general endpoints
THROTTLE_PRESETS.RELAXED; // 30 req/min  — high-traffic reads
THROTTLE_PRESETS.BURST; // 100 req/min — search, autocomplete
```

**FORBIDDEN**:

```typescript
// ❌ WRONG — hardcoded values (60 = 60ms, not 60 seconds!)
@Throttle({ default: { limit: 10, ttl: 60 } })
```

## Error Handling

Use `DomainException` with proper status codes — not generic `HttpException`:

```typescript
import { DomainException } from 'src/common/modules/pino/domain/exceptions/domain.exception';
import { HttpStatus } from '@nestjs/common';

throw new DomainException({ message: 'User not found', statusCode: HttpStatus.NOT_FOUND });
throw new DomainException({ message: 'Email already in use', statusCode: HttpStatus.CONFLICT });
throw new DomainException({ message: 'Invalid credentials', statusCode: HttpStatus.UNAUTHORIZED });
```

**Rules**:

- **No try-catch in use cases** — the global exception filter handles it
- **No empty catch blocks**
- Use `DomainException` for ALL business errors
- Validate entity existence BEFORE operations

## Soft Delete Pattern

```typescript
// ✅ CORRECT — soft delete
await this.prisma.entity.update({
  where: { id },
  data: { deletedAt: new Date(), deletedById: actorId },
});

// ✅ CORRECT — always filter soft-deleted records
const items = await this.prisma.entity.findMany({ where: { deletedAt: null } });
```

## Prisma Schema

Schema uses **multi-file format** — each model in its own `.prisma` file:

```
src/prisma/
├── schema.prisma           # Generator + datasource only
├── prisma.config.ts        # Points to src/prisma/ directory
└── models/
    ├── {entity}.prisma     # One model per file
    └── prisma-seeds.prisma # Seed tracking
```

**Rules**:

- **Always use `npm run prisma:migrate:dev:create`** for new migrations — review the generated SQL before applying
- Run `npm run prisma:format` after modifying `.prisma` files
- **Generate a single migration** for related schema changes
- Column naming: `camelCase` in Prisma — no `@map()` needed

## Module Configuration

```typescript
@Module({
  imports: [PrismaModule],
  controllers: [UserController],
  providers: [
    CreateUserUseCase,
    GetUserUseCase,
    UserRepository,
    { provide: 'UserRepositoryInterface', useClass: UserRepository },
  ],
  exports: ['UserRepositoryInterface'],
})
export class UserModule {}
```

**Rules**:

- Only export what OTHER modules actually need
- Use string tokens (`'UserRepositoryInterface'`) for repository DI binding
- Use `forwardRef()` for circular module dependencies

## Transaction Manager

For operations that write to multiple tables and must succeed or fail together, use `TransactionManager`.

**Location**: `src/common/modules/transaction-manager/`

```typescript
return this.transactionManager.run(async tx => {
  const user = await this.userRepository.create(user, tx);
  const profile = await this.profileRepository.create(profile, tx);
  return ResponseDto.fromEntity(profile);
});
```

**Rules**:

- Use `TransactionManager` when a use case writes to **2+ tables** and atomicity is required
- **Do NOT use it for single-table writes**
- Pass `tx` down to every repository call inside `run()`
- Keep transaction callbacks **short** — long-running transactions hold DB locks

## ESLint / Code Quality

- **2 spaces** indentation, **single quotes** (enforced by `.prettierrc`)
- Run `npm run lint && npm run format` before considering any task done

### TypeScript Rules

- **Non-null assertions (`!`) are FORBIDDEN** unless the value is guaranteed (e.g., `entity.id!` after DB insert)
- **`any` type is FORBIDDEN** — use `unknown`, generics, or proper types
- Use `type` imports when only importing types: `import type { User } from '...'`

## Naming Conventions

### Files

- Use cases: `create-{entity}.use-case.ts`, `get-{entities}.use-case.ts`
- Entities: `{entity}.entity.ts`
- DTOs: `create-{entity}.dto.ts`, `{entity}-response.dto.ts`, `{entity}-query.dto.ts`
- Repository interface: `{entity}.repository-interface.ts`
- Repository impl: `{entity}.prisma.ts`
- Controllers: `{entity}.controller.ts`
- Modules: `{entity}.module.ts`

### Code

- Classes: `PascalCase` — `CreateUserUseCase`
- Variables/functions: `camelCase` — `userRepository`
- Constants: `SCREAMING_SNAKE_CASE` — `THROTTLE_PRESETS`
- Enums: `PascalCase` — `RoleName`
- Database columns: `camelCase` in Prisma

## Commit Conventions

Format: `type: description`

| Type       | When                |
| ---------- | ------------------- |
| `feat`     | New feature         |
| `fix`      | Bug fix             |
| `refactor` | Code refactoring    |
| `docs`     | Documentation       |
| `style`    | Formatting, styling |
| `test`     | Adding tests        |
| `chore`    | Maintenance, deps   |

## Pre-PR Checklist

- [ ] **DDD layers respected**: No Prisma in use cases, no business logic in controllers
- [ ] **Existing DTOs reused**: Using `PaginatedResponseDto`, `PaginationQueryDto` where applicable
- [ ] **No hardcoded strings**: Use `HttpStatus` for status codes, `THROTTLE_PRESETS` for throttling
- [ ] **Null/undefined for optionals**: `?? undefined` not `|| ''`
- [ ] **No `createdAt`/`updatedAt` in entities**: Prisma handles timestamps
- [ ] **`@Public()` on public routes**: All others require JWT
- [ ] **`@ApiProperty({ type })` on all DTO fields**: Swagger displays correctly
- [ ] **`deletedAt: null` in all queries**: Soft delete filter always applied
- [ ] **No dead code**: No commented-out blocks, unused exports
- [ ] **Lint + format pass**: `npm run lint && npm run format`
