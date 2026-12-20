import { Body, Controller, Post, UnauthorizedException, UseGuards } from "@nestjs/common";
import { Public } from "../auth/decorators/public.decorator";
import { OptionalJwtAuthGuard } from "../auth/guards/optional-jwt-auth.guard";
import { FeedbackDto } from "./feedback.dto";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import { User } from "../users/entities/user.entity";
import { FeedbackService } from "./feedback.service";
import { HydrateUser } from "../auth/decorators/hydrate-user.decorator";
import { translate } from '../i18n/translate';
import { SessionIndependent } from "../sessions/decorators/session-independent.decorator";

@Controller('feedback')
@SessionIndependent()
@Public()
@UseGuards(OptionalJwtAuthGuard)
export class FeedbackController {

  constructor(private readonly feedbackService: FeedbackService) {}

  @Post()
  @HydrateUser()
  sendFeedback(
    @Body() dto: FeedbackDto,
    @CurrentUser() user?: User,
  ) {
    if(user) {
      dto.user = user;
    } else if(!dto.user) {
      throw new UnauthorizedException(translate('errors.feedback.nameRequired'));
    }
    return this.feedbackService.sendFeedback(dto);
  }
}