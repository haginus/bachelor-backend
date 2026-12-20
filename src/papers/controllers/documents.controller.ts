import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Query, UploadedFile, UseInterceptors } from "@nestjs/common";
import { DocumentsService } from "../services/documents.service";
import { UploadDocumentDto } from "../dto/upload-document.dto";
import { CurrentUser } from "../../auth/decorators/current-user.decorator";
import { RequestUser } from "../../lib/interfaces/jwt-payload.interface";
import { FileInterceptor } from "@nestjs/platform-express";
import { SignDocumentDto } from "../dto/sign-document.dto";

@Controller('documents')
export class DocumentsController {

  constructor(private readonly documentsService: DocumentsService) {}

  @Post('upload')
  @UseInterceptors(FileInterceptor('file'))
  async uploadDocument(
    @Body() body: UploadDocumentDto,
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: RequestUser,
  ) {
    body.file = file;
    return this.documentsService.upload(body, user);
  }

  @Post('sign')
  async signDocument(
    @Body() body: SignDocumentDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.documentsService.sign(body, user);
  }

  @Get('history')
  async getUploadHistory(
    @Query('submissionId', ParseIntPipe) submissionId: number,
    @Query('name') name: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.documentsService.findUploadHistory(submissionId, name, user);
  }

  @Get(':id')
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: RequestUser,
  ) {
    return this.documentsService.findOne(id, user);
  }

  @Get(':id/content')
  async getDocumentContent(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: RequestUser,
  ) {
    return this.documentsService.getDocumentContentStream(id, user);
  }

  @Delete(':id')
  async delete(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: RequestUser,
  ) {
    return this.documentsService.delete(id, user);
  }
}