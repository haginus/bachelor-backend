import { Injectable, ServiceUnavailableException, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ClientApplication, FmiIdentityError } from "@fmi-identity/sdk/node";
import type { Domain as IdentityDomain, Paginated, User as IdentityUser } from "@fmi-identity/sdk/node";
import { translate } from "../i18n/translate";

/** Scopes requested at sign-in. Everything else is read with the application's own scopes. */
const SIGN_IN_SCOPES = ['openid', 'profile.basic.read'] as const;

/** Reads data from FMI Identity */
@Injectable()
export class IdentityClientService {

  private readonly clientId?: string;
  private readonly clientSecret?: string;
  private readonly authority?: string;
  private readonly redirectUri: string;
  private readonly application?: ClientApplication;

  constructor(configService: ConfigService) {
    // Empty values in the environment mean that the setting is missing
    const getSetting = (name: string) => configService.get<string>(name)?.trim() || undefined;
    this.clientId = getSetting('FMI_IDENTITY_CLIENT_ID');
    this.clientSecret = getSetting('FMI_IDENTITY_CLIENT_SECRET');
    this.authority = getSetting('FMI_IDENTITY_AUTHORITY');
    this.redirectUri = getSetting('FMI_IDENTITY_REDIRECT_URI')
      || `${(getSetting('FRONTEND_URL') || '').replace(/\/+$/, '')}/callbacks/fmi-identity`;
    if(this.isConfigured) {
      this.application = this.createApplication();
    }
  }

  get isConfigured(): boolean {
    return !!this.clientId && !!this.clientSecret;
  }

  private createApplication(): ClientApplication {
    return new ClientApplication({ clientId: this.clientId!, clientSecret: this.clientSecret, authority: this.authority });
  }

  private getApplication(): ClientApplication {
    if(!this.application) {
      throw new ServiceUnavailableException(translate('errors.identity.notConfigured'), 'IDENTITY_NOT_CONFIGURED');
    }
    return this.application;
  }

  /**
   * What the frontend needs to open the sign-in page. Null if signing in with FMI Identity is not available.
   * If `maxAge` is given, the password is asked again if it was entered more than that many seconds ago.
   */
  getSignInConfig(maxAge?: number) {
    if(!this.application) {
      return null;
    }
    return {
      clientId: this.clientId!,
      authority: this.application.authority,
      redirectUri: this.redirectUri,
      scopes: SIGN_IN_SCOPES,
      maxAge,
    };
  }

  async signInWithCode(code: string, codeVerifier?: string): Promise<IdentityUser> {
    return (await this.exchangeCode(code, codeVerifier)).user;
  }

  /** Also returns when the user last entered their password, if FMI Identity knows it. */
  async exchangeCode(code: string, codeVerifier?: string): Promise<{ user: IdentityUser; authTime?: Date; }> {
    this.getApplication();
    try {
      // The client caches the tokens it receives. Those of users are not needed, so it is discarded.
      const { user, authTime } = await this.createApplication().acquireTokenByCode({ code, codeVerifier, redirectUri: this.redirectUri });
      if(user?.id) {
        return { user, authTime };
      }
    } catch(error) {
      if(!(error instanceof FmiIdentityError)) {
        throw new ServiceUnavailableException(translate('errors.identity.unavailable'), 'IDENTITY_UNAVAILABLE');
      }
    }
    throw new UnauthorizedException(translate('errors.identity.signInFailed'), 'IDENTITY_SIGN_IN_FAILED');
  }

  async getDomains(): Promise<IdentityDomain[]> {
    return (await this.request<IdentityDomain[]>('/domains'))!;
  }

  async getUsers(limit: number, offset: number): Promise<Paginated<IdentityUser>> {
    return (await this.request<Paginated<IdentityUser>>(`/users?limit=${limit}&offset=${offset}`))!;
  }

  /** Returns null if the user does not exist anymore. */
  async getUser(id: string): Promise<IdentityUser | null> {
    return this.request<IdentityUser>(`/users/${encodeURIComponent(id)}`, true);
  }

  // The SDK's API client does not expose the response status, without which a deleted
  // user cannot be told apart from a failed request.
  private async request<T>(path: string, nullable = false): Promise<T | null> {
    const application = this.getApplication();
    if(!await application.getAccount(null)) {
      await application.acquireTokenByClientCredentials();
    }
    const { accessToken } = await application.acquireTokenSilent({ userId: null });
    const response = await fetch(`${application.authority}/api${path}`, {
      headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(10_000),
    });
    // A proxy can also answer with 404 while the API is down, so check who is answering
    const isJson = !!response.headers.get('content-type')?.includes('application/json');
    if(nullable && response.status === 404 && isJson) {
      return null;
    }
    if(!response.ok || !isJson) {
      throw new Error(`FMI Identity request failed: ${path} (HTTP ${response.status})`);
    }
    return await response.json() as T;
  }

}
