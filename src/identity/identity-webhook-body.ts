import type { RawBodyRequest } from "@nestjs/common";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { raw } from "express";
import type { NextFunction, Request, Response } from "express";

/**
 * Keeps the original bytes of webhook requests, which are needed to verify their signature.
 * Has to be called before the application starts listening, when the default body parser is added.
 */
export function useIdentityWebhookBody(app: NestExpressApplication): void {
  app.use(
    '/webhooks/fmi-identity',
    raw({ type: 'application/json', limit: '1mb', inflate: false }),
    (request: RawBodyRequest<Request>, _response: Response, next: NextFunction) => {
      if(Buffer.isBuffer(request.body)) request.rawBody = request.body;
      next();
    },
  );
}
