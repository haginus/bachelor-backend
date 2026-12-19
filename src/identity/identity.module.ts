import { Module } from "@nestjs/common";
import { ScheduleModule } from "@nestjs/schedule";
import { UsersModule } from "../users/users.module";
import { CommonModule } from "../common/common.module";
import { IdentityClientService } from "./identity-client.service";
import { IdentityDataService } from "./identity-data.service";
import { IdentityLockService } from "./identity-lock.service";
import { IdentitySyncService } from "./identity-sync.service";
import { IdentityWebhooksController } from "./identity-webhooks.controller";

@Module({
  imports: [
    CommonModule,
    UsersModule,
    ScheduleModule.forRoot(),
  ],
  controllers: [IdentityWebhooksController],
  providers: [
    IdentityClientService,
    IdentityDataService,
    IdentityLockService,
    IdentitySyncService,
  ],
  exports: [
    IdentityClientService,
    IdentitySyncService,
  ],
})
export class IdentityModule {}
