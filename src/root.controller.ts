import { Controller, Get, Redirect } from '@nestjs/common';
import { Public } from './common/decorators/public.decorator';

@Public()
@Controller()
export class RootController {
  @Get()
  @Redirect('doc')
  root() {}
}
