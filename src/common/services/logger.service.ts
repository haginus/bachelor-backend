import { Injectable } from "@nestjs/common";
import { DataSource, EntityManager } from "typeorm";
import { Log } from "../entities/log.entity";
import { RequestUser } from "../../lib/interfaces/jwt-payload.interface";
import { LogSeverity } from "../../lib/enums/log-severity.enum";
import { SessionSettingsService } from "./session-settings.service";

@Injectable()
export class LoggerService {

  constructor(
    private readonly dataSource: DataSource,
    private readonly sessionSettingsService: SessionSettingsService,
  ) {}

  async log(logInput: LogInput, options: LogOptions = {}): Promise<Log> {
    const manager = options.manager || this.dataSource.manager;
    const log = manager.create(Log, {
      ...logInput,
      sessionId: await this.sessionSettingsService.getSessionId(),
      byUserId: options.user?.id || null,
      impersonatedByUserId: options.user?._impersonatedBy || null,
      severity: logInput.severity || LogSeverity.Info,
    });
    return manager.save(log);
  }
}

type LogInput = Partial<Omit<Log, 'id' | 'sessionId' | 'timestamp' | 'byUserId' | 'impersonatedByUserId'>> & {
  name: Log['name'];
};
type LogOptions = {
  manager?: EntityManager;
  user?: RequestUser;
};