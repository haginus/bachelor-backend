import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { UserTypes } from '../auth/decorators/user-types.decorator';
import { SessionSettingsService } from '../common/services/session-settings.service';
import { UserType } from '../lib/enums/user-type.enum';
import { SessionIndependent } from './decorators/session-independent.decorator';

@Controller('sessions')
@SessionIndependent()
@UserTypes([UserType.Admin, UserType.Secretary])
export class SessionsController {

  constructor(private readonly sessionSettingsService: SessionSettingsService) {}

  @Get()
  findAll() {
    return this.sessionSettingsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.sessionSettingsService.findOne(id);
  }

}
