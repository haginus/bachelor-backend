import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Post, Req, SerializeOptions, UseGuards } from "@nestjs/common";
import { AuthService } from "./auth.service";
import { Public } from "./decorators/public.decorator";
import { LocalAuthGuard } from "./guards/local-auth.guard";
import { CurrentUser } from "./decorators/current-user.decorator";
import { User } from "../users/entities/user.entity";
import { RequestUser } from "../lib/interfaces/jwt-payload.interface";
import { SessionAreaDto } from "./dto/session-area.dto";
import { ImpersonateDto } from "./dto/impersonate.dto";
import { AllowWithoutArea } from "./decorators/allow-without-area.decorator";
import { HydrateUser } from "./decorators/hydrate-user.decorator";
import { Sudo } from "./decorators/sudo.decorator";
import { ChangePasswordWithActivationTokenDto } from "./dto/change-password-with-activation-token.dto";
import { SudoDto } from "./dto/sudo.dto";
import { UserTypes } from "./decorators/user-types.decorator";
import { UserType } from "../lib/enums/user-type.enum";
import { SignInWithIdentityDto } from "./dto/sign-in-with-identity.dto";
import { Recaptcha } from '@nestlab/google-recaptcha';
import { SessionIndependent } from "../sessions/decorators/session-independent.decorator";

@Controller('auth')
@SessionIndependent()
@AllowWithoutArea()
export class AuthController {

  constructor(
    private readonly authService: AuthService,
  ) {}

  @Public()
  @Recaptcha()
  @Post('request-password-reset')
  async requestPasswordReset(
    @Body('email') email: string,
  ) {
    return this.authService.requestPasswordReset(email);
  }

  @Public()
  @Post('check-activation-token')
  async checkActivationToken(
    @Body('token') token: string,
  ) {
    return this.authService.checkActivationToken(token);
  }

  @Public()
  @Post('sign-in/token')
  async changePasswordWithActivationToken(
    @Body() dto: ChangePasswordWithActivationTokenDto,
  ) {
    return this.authService.changePasswordWithActivationToken(dto);
  }

  @Public()
  @Post('refresh')
  async refreshTokens(@Body("refreshToken") refreshToken: string) {
    return this.authService.refreshTokens(refreshToken);
  }

  @Post('sign-out')
  @HttpCode(204)
  async signOut(@CurrentUser() user: any) {
    return this.authService.signOut(user);
  }

  @Public()
  @UseGuards(LocalAuthGuard)
  @Recaptcha()
  @Post('sign-in')
  async signIn(@Req() req: any) {
    return this.authService.signIn(req.localUser);
  }

  @Public()
  @Get('sign-in/fmi-identity')
  getIdentitySignInConfig() {
    return { config: this.authService.getIdentitySignInConfig() };
  }

  @Public()
  @Post('sign-in/fmi-identity')
  async signInWithIdentity(@Body() dto: SignInWithIdentityDto) {
    return this.authService.signInWithIdentity(dto);
  }

  @Get("user")
  @HydrateUser()
  @SerializeOptions({ groups: ['full'] })
  async user(@CurrentUser() user: User) {
    return user;
  }

  @Get("areas")
  @SerializeOptions({ groups: ['full'] })
  async areas(@CurrentUser() user: RequestUser) {
    return this.authService.findAreas(user.id);
  }

  @Post('switch')
  async switch(
    @Body() area: SessionAreaDto,
    @CurrentUser() user: any,
  ) {
    return this.authService.switch(area, user);
  }

  @UserTypes([UserType.Admin])
  @Post('sudo')
  @HttpCode(200)
  async startSudo(
    @Body() dto: SudoDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.authService.startSudo(dto, user);
  }

  @UserTypes([UserType.Admin])
  @Get('sudo')
  async getSudoStatus(@CurrentUser() user: RequestUser) {
    return this.authService.getSudoStatus(user);
  }

  @Sudo()
  @Post('impersonate/:userId')
  async impersonate(
    @Param('userId', ParseIntPipe) userId: number,
    @Body() { type, enrollmentId = null }: ImpersonateDto,
    @CurrentUser() user: any,
  ) {
    return this.authService.impersonate(userId, user, type ? { type, enrollmentId } : undefined);
  }

  @Post('release')
  async release(
    @CurrentUser() user: any,
  ) {
    return this.authService.releaseImpersonation(user);
  }


}