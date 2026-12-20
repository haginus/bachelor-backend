import { BadRequestException, ForbiddenException, Injectable, InternalServerErrorException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/services/users.service';
import { compareSync, hashSync } from 'bcrypt';
import { User } from '../users/entities/user.entity';
import { instanceToPlain } from 'class-transformer';
import { AuthResponse, UserArea } from '../lib/interfaces/auth-response.interface';
import { JwtPayload, RequestUser, SessionArea } from '../lib/interfaces/jwt-payload.interface';
import { UserType } from '../lib/enums/user-type.enum';
import { DataSource, EntityManager } from 'typeorm';
import { ActivationToken } from '../users/entities/activation-token.entity';
import { ChangePasswordWithActivationTokenDto } from './dto/change-password-with-activation-token.dto';
import { randomBytes } from 'crypto';
import { MailService } from '../mail/mail.service';
import { captureException } from '@sentry/nestjs';
import { RefreshTokensService } from './refresh-tokens.service';
import { IdentityClientService } from '../identity/identity-client.service';
import { IdentitySyncService } from '../identity/identity-sync.service';
import { SignInWithIdentityDto } from './dto/sign-in-with-identity.dto';
import { translate } from '../i18n/translate';
import { SudoService } from './sudo.service';
import { SudoDto } from './dto/sudo.dto';

/** FMI Identity asks for the password again if it was entered longer ago than this. */
const SUDO_MAX_AGE_SECONDS = 5 * 60;
/** Time to return from FMI Identity, also covering small differences between the clocks of the servers. */
const SUDO_RETURN_SECONDS = 60;

@Injectable()
export class AuthService {

  constructor(
    private readonly jwtService: JwtService,
    private readonly usersService: UsersService,
    private readonly refreshTokensService: RefreshTokensService,
    private readonly dataSource: DataSource,
    private readonly mailService: MailService,
    private readonly identityClient: IdentityClientService,
    private readonly identitySync: IdentitySyncService,
    private readonly sudoService: SudoService,
  ) {}

  async validateUser(email: string, pass: string): Promise<any> {
    const user = await this.usersService.findOneByEmailNullable(email);
    if(!user) {
      throw new UnauthorizedException(translate('errors.auth.emailNotFound'), 'EMAIL_NOT_FOUND');
    }
    if(!user.passwordHash && user.identityId) {
      throw new UnauthorizedException(translate('errors.auth.useIdentity'), 'USE_IDENTITY');
    }
    if(!user.passwordHash) {
      throw new UnauthorizedException(translate('errors.auth.notActivated'), 'NOT_ACTIVATED');
    }
    if(!compareSync(pass, user.passwordHash)) {
      throw new UnauthorizedException(translate('errors.auth.invalidPassword'), 'INVALID_PASSWORD');
    }
    return user;
  }

  signIn(user: User) {
    return this.createAuthResponse(user, this.resolveArea(user));
  }

  getIdentitySignInConfig() {
    return this.identityClient.getSignInConfig();
  }

  async signInWithIdentity({ code, codeVerifier }: SignInWithIdentityDto): Promise<AuthResponse> {
    const identityUser = await this.identityClient.signInWithCode(code, codeVerifier);
    const userId = await this.identitySync.syncSignedInUser(identityUser);
    if(!userId) {
      throw new ForbiddenException(translate('errors.auth.noAccess'), 'NO_ACCESS');
    }
    return this.signIn(await this.usersService.findOne(userId));
  }

  async refreshTokens(token: string): Promise<{ accessToken: string; refreshToken: string; }> {
    if(!token) {
      throw new BadRequestException(translate('errors.auth.refreshTokenRequired'));
    }
    const refreshToken = await this.refreshTokensService.rotate(token);
    const user = await this.usersService.findOne(refreshToken.userId);
    const { type = null, enrollmentId = null, ...additionalPayload } = refreshToken.additionalPayload || {};
    // The user may have lost access to the area since the session was created
    const area = this.resolveArea(user, { type, enrollmentId });
    return {
      accessToken: this.signAccessToken(refreshToken.id, user, area, additionalPayload),
      refreshToken: refreshToken.token,
    };
  }

  async signOut(user: JwtPayload) {
    await this.refreshTokensService.revoke(user.rti);
  }

  /**
   * Lists the areas a user can act in: one for each staff role and one for each enrollment. Graduates
   * can only see their results, so their enrollments come last.
   */
  getAreas(user: User): UserArea[] {
    if(user.disabledAt) {
      return [];
    }
    const staffAreas = [UserType.Admin, UserType.Secretary, UserType.Teacher]
      .filter(type => user.roles.includes(type))
      .map(type => ({ type, enrollmentId: null }));
    const studentAreas = user.enrollments
      .filter(enrollment => !enrollment.graduatedAt || enrollment.hasResults)
      .sort((a, b) => Number(!!a.graduatedAt) - Number(!!b.graduatedAt) || b.promotionYear - a.promotionYear || b.id - a.id)
      .map(enrollment => ({ type: UserType.Student, enrollmentId: enrollment.id, enrollment }));
    return [...staffAreas, ...studentAreas];
  }

  async findAreas(userId: number): Promise<UserArea[]> {
    return this.getAreas(await this.usersService.findOne(userId));
  }

  /**
   * Returns the requested area, if the user has access to it. If none is requested, the user enters
   * their only area, regardless of those where they graduated. With several or no areas, the session
   * starts without one.
   */
  private resolveArea(user: User, requestedArea?: SessionArea): SessionArea {
    const areas = this.getAreas(user);
    const withoutArea: SessionArea = { type: null, enrollmentId: null };
    if(!requestedArea) {
      const currentAreas = areas.filter(({ enrollment }) => !enrollment?.graduatedAt);
      requestedArea = [currentAreas, areas].find(({ length }) => length === 1)?.[0] ?? withoutArea;
    }
    const { type, enrollmentId } = requestedArea;
    const hasAccess = !user.disabledAt && (
      type === null || areas.some(area => area.type === type && area.enrollmentId === enrollmentId)
    );
    if(!hasAccess) {
      throw new ForbiddenException(translate('errors.auth.noAccess'), 'NO_ACCESS');
    }
    return { type, enrollmentId };
  }

  async switch(requestedArea: SessionArea, currentUser: JwtPayload) {
    const user = await this.usersService.findOne(currentUser.id);
    const area = this.resolveArea(user, requestedArea);
    const additionalPayload: Partial<JwtPayload> = {};
    if(currentUser._impersonatedBy) {
      additionalPayload._impersonatedBy = currentUser._impersonatedBy;
    }
    await this.refreshTokensService.revoke(currentUser.rti);
    return this.createAuthResponse(user, area, additionalPayload);
  }

  /** What the frontend needs to know to start sudo mode. `identity` is null if the password is needed instead. */
  async getSudoStatus(currentUser: RequestUser) {
    const user = await this.usersService.findOne(currentUser.id);
    return {
      expiresAt: await this.sudoService.getExpirationDate(currentUser),
      identity: this.usesIdentityForSudo(user) ? this.identityClient.getSignInConfig(SUDO_MAX_AGE_SECONDS) : null,
    };
  }

  async startSudo({ code, codeVerifier, password }: SudoDto, currentUser: RequestUser): Promise<{ expiresAt: Date }> {
    if(currentUser.type !== UserType.Admin || currentUser._impersonatedBy) {
      throw new ForbiddenException();
    }
    const user = await this.usersService.findOne(currentUser.id);
    if(this.usesIdentityForSudo(user)) {
      await this.confirmWithIdentity(user, code, codeVerifier);
    } else if(!password || !user.passwordHash || !compareSync(password, user.passwordHash)) {
      throw new ForbiddenException(translate('errors.auth.invalidPassword'), 'INVALID_PASSWORD');
    }
    return { expiresAt: await this.sudoService.start(currentUser) };
  }

  private usesIdentityForSudo(user: User): boolean {
    return !!user.identityId && this.identityClient.isConfigured;
  }

  private async confirmWithIdentity(user: User, code?: string, codeVerifier?: string) {
    if(!code) {
      throw new BadRequestException(translate('errors.identity.signInFailed'), 'IDENTITY_SIGN_IN_FAILED');
    }
    const { user: identityUser, authTime } = await this.identityClient.exchangeCode(code, codeVerifier);
    if(identityUser.id !== user.identityId) {
      throw new ForbiddenException(translate('errors.auth.sudoOtherUser'), 'SUDO_OTHER_USER');
    }
    // The requested age is part of the address opened by the user, who could have changed it.
    const maxAgeMs = (SUDO_MAX_AGE_SECONDS + SUDO_RETURN_SECONDS) * 1000;
    if(!authTime || Date.now() - authTime.getTime() > maxAgeMs) {
      throw new ForbiddenException(translate('errors.auth.sudoNotRecent'), 'SUDO_NOT_RECENT');
    }
  }

  async impersonate(userId: number, impersonator: JwtPayload, requestedArea?: SessionArea) {
    const user = await this.usersService.findOne(userId);
    const area = this.resolveArea(user, requestedArea);
    await this.refreshTokensService.revoke(impersonator.rti);
    return this.createAuthResponse(user, area, { _impersonatedBy: impersonator.id });
  }

  async releaseImpersonation(user: JwtPayload) {
    if(!user._impersonatedBy) {
      throw new UnauthorizedException();
    }
    const impersonator = await this.usersService.findOne(user._impersonatedBy);
    const area = this.resolveArea(impersonator, { type: UserType.Admin, enrollmentId: null });
    await this.refreshTokensService.revoke(user.rti);
    return this.createAuthResponse(impersonator, area);
  }

  private async _findActivationToken(token: string) {
    const activationToken = await this.dataSource.getRepository(ActivationToken).findOne({ 
      where: { token, used: false },
      relations: { user: true },
    });
    if(!activationToken) {
      throw new UnauthorizedException(translate('errors.auth.invalidActivationCode'), 'INVALID_ACTIVATION_CODE');
    }
    return activationToken;
  }

  async checkActivationToken(token: string): Promise<{ isSignUp: boolean; email: string; firstName: string; }> {
    const activationToken = await this._findActivationToken(token);
    return { 
      isSignUp: !activationToken.user.passwordHash,
      email: activationToken.user.email,
      firstName: activationToken.user.firstName 
    };
  }

  async requestPasswordReset(email: string, manager?: EntityManager) {
    manager = manager || this.dataSource.manager;
    const user = await this.usersService.findOneByEmailNullable(email, manager);
    if(!user) {
      throw new BadRequestException(translate('errors.auth.accountNotFound'));
    }
    const lastTokens = await manager.find(ActivationToken, { 
      where: { user: { id: user.id }, used: false },
      order: { createdAt: 'DESC' },
      take: 3,
    });
    if(lastTokens.length >= 3 && lastTokens[0].createdAt.getTime() + 60 * 60 * 1000 > Date.now()) {
      throw new BadRequestException(translate('errors.auth.tooManyPasswordResets'));
    }
    const activationToken = manager.create(ActivationToken, {
      token: randomBytes(64).toString('hex'),
      user,
    });
    try {
      await manager.save(activationToken);
      await this.mailService.sendResetPasswordEmail(user, activationToken.token).catch((err) => {
        captureException(err);
        throw new InternalServerErrorException(translate('errors.auth.passwordResetEmailFailed'));
      });
    } catch (error) {
      await manager.remove(activationToken).catch(() => {});
      throw error;
    }
  }

  async changePasswordWithActivationToken({ token, newPassword }: ChangePasswordWithActivationTokenDto): Promise<AuthResponse> {
    const activationToken = await this._findActivationToken(token);
    const user = activationToken.user;
    if(user.disabledAt) {
      throw new UnauthorizedException(translate('errors.auth.invalidActivationCode'), 'INVALID_ACTIVATION_CODE');
    }
    await this.dataSource.transaction(async manager => {
      activationToken.used = true;
      user.passwordHash = hashSync(newPassword, 10);
      await manager.save(activationToken);
      await manager.save(user);
    });
    return this.signIn(await this.usersService.findOne(user.id));
  }

  private signAccessToken(rti: number, user: User, area: SessionArea, additionalPayload?: Partial<JwtPayload>): string {
    const payload: JwtPayload = { ...additionalPayload, ...area, rti, id: user.id, email: user.email, tokenUse: 'access' };
    return this.jwtService.sign(payload);
  }

  private async createAuthResponse(user: User, area: SessionArea, additionalPayload?: Partial<JwtPayload>): Promise<AuthResponse> {
    user.type = area.type;
    user.enrollmentId = area.enrollmentId;
    if(additionalPayload?._impersonatedBy) {
      user._impersonatedBy = additionalPayload._impersonatedBy;
    }
    const refreshToken = await this.refreshTokensService.create(user.id, { ...area, ...additionalPayload });
    return {
      accessToken: this.signAccessToken(refreshToken.id, user, area, additionalPayload),
      refreshToken: refreshToken.token,
      user: instanceToPlain(user, { groups: ['full'] }) as User,
      areas: instanceToPlain(this.getAreas(user), { groups: ['full'] }) as UserArea[],
    };
  }
}
