import { ApiProperty } from '@nestjs/swagger';
import { DomainException } from '../modules/pino/domain/exceptions/domain.exception';

export class PaginationMetadata {
  @ApiProperty({ example: 1, description: 'The current page number in the paginated results.' })
  currentPage: number;

  @ApiProperty({ example: 10, description: 'The number of items per page.' })
  perPage: number;

  @ApiProperty({ example: 5, description: 'The total number of pages available.' })
  totalPages: number;

  @ApiProperty({ example: 50, description: 'The total number of items across all pages.' })
  totalItems: number;

  @ApiProperty({
    example: true,
    description: 'Indicates whether there are more pages available after the current one.',
  })
  hasMore: boolean;

  constructor(
    currentPage: number,
    perPage: number,
    totalPages: number,
    totalItems: number,
    hasMore: boolean,
  ) {
    this.currentPage = currentPage;
    this.perPage = perPage;
    this.totalPages = totalPages;
    this.totalItems = totalItems;
    this.hasMore = hasMore;
  }

  static create(page: number, perPage: number, totalItems: number): PaginationMetadata {
    const totalPages = totalItems > 0 ? Math.ceil(totalItems / perPage) : 1;
    if (page > totalPages && totalPages > 0) {
      throw new DomainException(`Page ${page} is out of range`);
    }
    const hasMore = page < totalPages;
    return new PaginationMetadata(page, perPage, totalPages, totalItems, hasMore);
  }
}
