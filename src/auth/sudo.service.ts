import { ForbiddenException, Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { RefreshToken } from "./entities/refresh-token.entity";
import { RequestUser } from "../lib/interfaces/jwt-payload.interface";
import { UserType } from "../lib/enums/user-type.enum";
import { translate } from "../i18n/translate";

/**
 * Sudo mode protects the most sensitive actions of administrators. It starts after they confirm their
 * identity, and it belongs to their session: it ends when they sign out, change area or impersonate someone.
 */
@Injectable()
export class SudoService {

  constructor(
    @InjectRepository(RefreshToken) private readonly refreshTokensRepository: Repository<RefreshToken>,
  ) {}

  /** 15 minutes, regardless of activity */
  private readonly durationMs = 1000 * 60 * 15;

  /** Call this only after confirming the identity of the user. */
  async start(user: RequestUser): Promise<Date> {
    // Stored without milliseconds
    const sudoExpiresAt = new Date(Math.floor((Date.now() + this.durationMs) / 1000) * 1000);
    // A refresh token is only valid together with its update date, so the date has to stay the same.
    await this.refreshTokensRepository.update({ id: user.rti, userId: user.id }, { sudoExpiresAt, updatedAt: () => 'updatedAt' });
    return sudoExpiresAt;
  }

  async getExpirationDate(user: RequestUser): Promise<Date | null> {
    if(user.type !== UserType.Admin || user._impersonatedBy || !user.rti) {
      return null;
    }
    const session = await this.refreshTokensRepository.findOneBy({ id: user.rti, userId: user.id });
    return session?.isAvailable() && session.sudoExpiresAt && session.sudoExpiresAt > new Date() ? session.sudoExpiresAt : null;
  }

  async check(user: RequestUser): Promise<void> {
    if(!await this.getExpirationDate(user)) {
      throw new ForbiddenException(translate('errors.auth.sudoRequired'), 'SUDO_REQUIRED');
    }
  }

}
