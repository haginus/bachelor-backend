import { Controller, Post } from "@nestjs/common";
import { Sudo } from "../auth/decorators/sudo.decorator";
import { UserTypes } from "../auth/decorators/user-types.decorator";
import { UserType } from "../lib/enums/user-type.enum";
import { SessionClosingService } from "./session-closing.service";
import { SessionIndependent } from "./decorators/session-independent.decorator";

@Controller('session')
@SessionIndependent()
export class SessionClosingController {

  constructor(private readonly sessionClosingService: SessionClosingService) {}

  @UserTypes(UserType.Admin)
  @Sudo()
  @Post('new')
  async beginNewSession() {
    return this.sessionClosingService.beginNewSession();
  }

}
