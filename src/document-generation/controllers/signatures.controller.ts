import { Controller, Get, Param, ParseIntPipe, Put, StreamableFile, UploadedFile, UseInterceptors } from "@nestjs/common";
import { SignaturesService } from "../services/signatures.service";
import { CurrentUser } from "../../auth/decorators/current-user.decorator";
import { RequestUser } from "../../lib/interfaces/jwt-payload.interface";
import { FileInterceptor } from "@nestjs/platform-express";

@Controller('signatures')
export class SignaturesController {

  constructor(private readonly signaturesService: SignaturesService) {}

  @Get('user/:userId')
  async findByUserId(
    @Param('userId', ParseIntPipe) userId: number,
    @CurrentUser() user: RequestUser,
  ) {
    return this.signaturesService.findOneByUserId(userId, user);
  }

  @Get(':id')
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: RequestUser,
  ) {
    return this.signaturesService.findOne(id, user);
  }

  @Get(':id/sample')
  async findSample(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: RequestUser,
  ) {
    const sample = await this.signaturesService.getSignatureSample(id, user);
    return new StreamableFile(sample, { type: 'image/png' });
  }

  @UseInterceptors(FileInterceptor('sample'))
  @Put('user/:userId')
  async createOrUpdate(
    @Param('userId', ParseIntPipe) userId: number,
    @UploadedFile() sample: Express.Multer.File,
    @CurrentUser() user: RequestUser,
  ) {
    return this.signaturesService.createOrUpdate(userId, sample.buffer, user);
  }
}