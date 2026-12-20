import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { SessionSettingsService } from '../common/services/session-settings.service';
import type { SessionRequest } from './session-selection.guard';

/** Runs the request in the session that was selected. It has to be the first interceptor. */
@Injectable()
export class SessionSelectionInterceptor implements NestInterceptor {

  constructor(private readonly sessionSettingsService: SessionSettingsService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const { closedSession } = context.switchToHttp().getRequest<SessionRequest>();
    if(!closedSession) {
      return next.handle();
    }
    return new Observable(subscriber => (
      this.sessionSettingsService.runInSession(closedSession, () => next.handle().subscribe(subscriber))
    ));
  }
}
