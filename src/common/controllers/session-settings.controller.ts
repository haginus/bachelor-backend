import { Body, Controller, Get, Patch } from "@nestjs/common";
import { SessionSettingsService } from "../services/session-settings.service";
import { Public } from "../../auth/decorators/public.decorator";
import { UserTypes } from "../../auth/decorators/user-types.decorator";
import { UserType } from "../../lib/enums/user-type.enum";
import { SessionSettingsDto } from "../dto/session-settings.dto";
import { Sudo } from "../../auth/decorators/sudo.decorator";
import { SessionIndependent } from "../../sessions/decorators/session-independent.decorator";

@Controller("session")
@SessionIndependent()
export class SessionSettingsController {
  constructor(
    private readonly sessionSettingsService: SessionSettingsService,
  ) {}

  @Public()
  @Get()
  async getSettings() {
    return this.sessionSettingsService.getSettings();
  }

  @UserTypes(UserType.Admin)
  @Sudo()
  @Patch()
  async updateSettings(@Body() dto: SessionSettingsDto) {
    return this.sessionSettingsService.updateSettings(dto);
  }
}
