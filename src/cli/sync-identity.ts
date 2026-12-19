import "../load-env";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "../app.module";
import { IdentityClientService } from "../identity/identity-client.service";
import { IdentitySyncService } from "../identity/identity-sync.service";

/** Copies the current data from FMI Identity. With --dry-run, it only shows what would change. */
async function syncIdentity() {
  const dryRun = process.argv.includes('--dry-run');
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  try {
    if(!app.get(IdentityClientService).isConfigured) {
      throw new Error('Set FMI_IDENTITY_CLIENT_ID and FMI_IDENTITY_CLIENT_SECRET first.');
    }
    const { domains, users, errors } = await app.get(IdentitySyncService).syncAll({ dryRun });
    console.log(dryRun ? 'Dry run. Nothing was saved. These changes would be made:' : 'Synchronized.');
    console.log(`Domains linked to existing ones: ${domains.linked.join(', ') || '-'}`);
    console.log(`Domains added: ${domains.created.join(', ') || '-'}`);
    console.log(`Users: ${Object.entries(users).map(([action, count]) => `${count} ${action}`).join(', ')}`);
    errors.forEach(({ identityId, message }) => console.log(`Not synchronized: FMI Identity user ${identityId}. ${message}`));
  } finally {
    await app.close();
  }
}

syncIdentity().then(() => process.exit(0), error => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
