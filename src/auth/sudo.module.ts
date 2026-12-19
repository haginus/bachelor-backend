import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { RefreshToken } from "./entities/refresh-token.entity";
import { SudoService } from "./sudo.service";

/** Separate from the authentication module, which depends on the modules that need this one. */
@Module({
  imports: [TypeOrmModule.forFeature([RefreshToken])],
  providers: [SudoService],
  exports: [SudoService],
})
export class SudoModule {}
