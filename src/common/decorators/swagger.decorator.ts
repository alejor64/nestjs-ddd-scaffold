import { HttpStatus, Type, applyDecorators } from '@nestjs/common';
import { ApiBody, ApiCookieAuth, ApiExtraModels, ApiOperation, ApiResponse } from '@nestjs/swagger';

export function EndpointSwaggerDecorator({
  summary,
  description,
  responseType,
  bodyType,
  queryType,
  successStatus = HttpStatus.OK,
  extraResponses = [],
  requireAuth = true,
}: {
  summary: string;
  description?: string;
  responseType?: Type<unknown>;
  bodyType?: Type<unknown>;
  queryType?: Type<unknown>;
  successStatus?: HttpStatus;
  extraResponses?: { status: number; description: string; type?: Type<unknown> }[];
  requireAuth?: boolean;
}) {
  const decorators = [
    ApiOperation({ summary, description }),

    ...(requireAuth ? [ApiCookieAuth()] : []),

    ApiResponse({ status: successStatus, description: 'Success', type: responseType }),

    ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Bad Request' }),
    ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: 'Internal Server Error' }),
    ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: 'Unauthorized' }),
  ];

  if (bodyType) {
    decorators.push(ApiBody({ type: bodyType }));
  }

  if (queryType) {
    decorators.push(ApiExtraModels(queryType));
  }

  for (const res of extraResponses) {
    decorators.push(
      ApiResponse({ status: res.status, description: res.description, type: res.type }),
    );
  }

  return applyDecorators(...decorators);
}
