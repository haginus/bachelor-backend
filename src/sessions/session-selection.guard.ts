import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { IS_PUBLIC_KEY } from '../auth/decorators/public.decorator';
import { ExamSession } from '../common/entities/exam-session.entity';
import { SessionSettingsService } from '../common/services/session-settings.service';
import { translate } from '../i18n/translate';
import { UserType } from '../lib/enums/user-type.enum';
import { RequestUser } from '../lib/interfaces/jwt-payload.interface';
import { ALLOW_IN_CLOSED_SESSION_KEY } from './decorators/allow-in-closed-session.decorator';
import { SESSION_INDEPENDENT_KEY } from './decorators/session-independent.decorator';

/** Header with the ID of the examination session to read from. Without it, the active one is used. */
const SESSION_HEADER = 'x-exam-session';

export interface SessionRequest extends Request {
  user?: RequestUser;
  /** The closed session that the request reads from */
  closedSession?: ExamSession;
}

/** Administrators and secretaries can look at closed sessions, but nobody can change them. */
@Injectable()
export class SessionSelectionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessionSettingsService: SessionSettingsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const hasMetadata = (key: string) => !!this.reflector.getAllAndOverride<boolean>(key, [context.getHandler(), context.getClass()]);
    const request: SessionRequest = context.switchToHttp().getRequest();
    const header = request.headers[SESSION_HEADER];
    if(!header || hasMetadata(IS_PUBLIC_KEY) || hasMetadata(SESSION_INDEPENDENT_KEY)) {
      return true;
    }
    if(request.user?.type !== UserType.Admin && request.user?.type !== UserType.Secretary) {
      return false;
    }
    const session = await this.sessionSettingsService.findOne(Number(header));
    if(!session.closedAt) {
      return true;
    }
    if(!['GET', 'HEAD'].includes(request.method) && !hasMetadata(ALLOW_IN_CLOSED_SESSION_KEY)) {
      throw new ForbiddenException(translate('errors.sessionSettings.readOnly'), 'SESSION_READ_ONLY');
    }
    request.closedSession = session;
    return true;
  }
}
