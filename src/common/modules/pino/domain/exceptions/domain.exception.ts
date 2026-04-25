import { HttpStatus } from '@nestjs/common';

type DomainExceptionInput =
  | string
  | {
      message: string;
      errors?: string | string[];
      statusCode?: number;
    };

export class DomainException extends Error {
  public readonly message: string;
  public readonly errors?: string | string[];
  public readonly statusCode: number;

  constructor(input: DomainExceptionInput) {
    if (typeof input === 'string') {
      super(input);
      this.message = input;
      this.statusCode = HttpStatus.BAD_REQUEST;
    } else {
      const { message, errors, statusCode = HttpStatus.BAD_REQUEST } = input;
      const formattedErrors = Array.isArray(errors) ? errors.join(', ') : (errors ?? message);
      super(formattedErrors);
      this.message = message;
      this.errors = errors;
      this.statusCode = statusCode;
    }

    this.name = 'DomainException';
  }
}
