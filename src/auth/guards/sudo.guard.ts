import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SUDO_KEY } from '../decorators/sudo.decorator';
import { Request } from 'express';
import { RequestUser } from '../../lib/interfaces/jwt-payload.interface';
import { UserType } from '../../lib/enums/user-type.enum';
import { SudoService } from '../sudo.service';

@Injectable()
export class SudoGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sudoService: SudoService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiresSudo = this.reflector.getAllAndOverride<boolean>(SUDO_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiresSudo) {
      return true;
    }
    const user = (context.switchToHttp().getRequest() as Request).user as RequestUser | undefined;
    if (user?.type !== UserType.Admin) {
      return false;
    }
    await this.sudoService.check(user);
    return true;
  }
}
