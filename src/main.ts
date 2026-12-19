import './load-env';
import './instrument';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { useIdentityWebhookBody } from './identity/identity-webhook-body';
import { NestExpressApplication } from '@nestjs/platform-express';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.enableCors({
    exposedHeaders: ['Content-Disposition'],
  });
  useIdentityWebhookBody(app);
  app.set('query parser', 'extended');
  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
