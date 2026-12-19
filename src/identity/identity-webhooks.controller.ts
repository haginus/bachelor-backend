import { BadRequestException, Controller, HttpCode, Logger, Post, Req, ServiceUnavailableException, UnauthorizedException } from "@nestjs/common";
import type { RawBodyRequest } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Request } from "express";
import { FmiIdentityWebhookError, WebhookVerifier } from "@fmi-identity/sdk/node";
import type { WebhookMessage } from "@fmi-identity/sdk/node";
import { Public } from "../auth/decorators/public.decorator";
import { IdentityClientService } from "./identity-client.service";
import { IdentitySyncService } from "./identity-sync.service";

/**
 * Receives the changes announced by FMI Identity. A message only tells what changed: the current data
 * is read again from FMI Identity, so messages can be repeated or arrive in any order.
 */
@Controller('webhooks/fmi-identity')
export class IdentityWebhooksController {

  constructor(
    configService: ConfigService,
    private readonly client: IdentityClientService,
    private readonly sync: IdentitySyncService,
  ) {
    const secret = configService.get<string>('FMI_IDENTITY_WEBHOOK_SECRET')?.trim();
    this.verifier = secret ? new WebhookVerifier(secret) : null;
  }

  private readonly logger = new Logger(IdentityWebhooksController.name);
  private readonly verifier: WebhookVerifier | null;

  @Public()
  @Post()
  @HttpCode(204)
  async receive(@Req() request: RawBodyRequest<Request>): Promise<void> {
    const message = this.verify(request);
    if(message.type.startsWith('domain.')) {
      await this.sync.syncDomains();
    } else if(message.data.id) {
      await this.sync.syncUser(message.data.id);
    } else {
      this.logger.warn(`Ignored message ${message.id}: the granted scopes do not include the user ID.`);
    }
  }

  private verify(request: RawBodyRequest<Request>): WebhookMessage {
    if(!this.verifier || !this.client.isConfigured) {
      // FMI Identity tries again later
      throw new ServiceUnavailableException('FMI Identity webhooks are not configured.');
    }
    if(!request.rawBody) {
      throw new BadRequestException('A JSON body is required.');
    }
    try {
      return this.verifier.verifyAndParse(request.rawBody, request.headers);
    } catch(error) {
      if(!(error instanceof FmiIdentityWebhookError)) throw error;
      if(error.code === 'INVALID_WEBHOOK_PAYLOAD') {
        throw new BadRequestException(error.message, error.code);
      }
      throw new UnauthorizedException(error.message, error.code);
    }
  }

}
