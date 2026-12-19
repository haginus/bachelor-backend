import { Body, Controller, Delete, ForbiddenException, Get, Param, ParseIntPipe, Post, Put, Query, SerializeOptions, StreamableFile, UseInterceptors } from "@nestjs/common";
import { PapersService } from "../services/papers.service";
import { Paper } from "../entities/paper.entity";
import { CurrentUser } from "../../auth/decorators/current-user.decorator";
import { UserTypes } from "../../auth/decorators/user-types.decorator";
import { UserType } from "../../lib/enums/user-type.enum";
import { PaperQueryDto } from "../dto/paper-query.dto";
import { Paginated } from "../../lib/interfaces/paginated.interface";
import { ValidatePaperDto } from "../dto/validate-paper.dto";
import { DocumentGenerationService } from "../../document-generation/services/document-generation.service";
import { RequestUser } from "../../lib/interfaces/jwt-payload.interface";
import { PaperExportQueryDto } from "../dto/paper-export-query.dto";
import { PaperInterceptor } from "../../auth/interceptors/paper-serializer.interceptor";
import { CreatePaperDto } from "../dto/create-paper.dto";
import { UpdatePaperDto } from "../dto/update-paper.dto";
import { PaperDocumentArchiveQueryDto } from "../dto/paper-document-archive-query.dto";
import { getContentDispositionHeader } from "../../lib/utils";

@Controller('papers')
export class PapersController {

  constructor(
    private readonly papersService: PapersService,
    private readonly documentGenerationService: DocumentGenerationService,
  ) {}

  @UserTypes([UserType.Student, UserType.Teacher])
  @UseInterceptors(PaperInterceptor({ stripGrades: true }))
  @Get('me')
  async findMine(
    @CurrentUser() user: RequestUser,
  ) {
    return user.type === UserType.Student
      ? this.papersService.findOneByEnrollment(user.enrollmentId!)
      : this.papersService.findAllByTeacher(user.id);
  }

  @UserTypes([UserType.Admin, UserType.Secretary, UserType.Teacher])
  @Get('export/xlsx')
  async exportXlsx(
    @Query() query: PaperExportQueryDto,
    @CurrentUser() user: RequestUser,
  ) {
    if(user.type === UserType.Teacher && (!query.teacherId || query.teacherId !== user.id)) {
      throw new ForbiddenException();
    }
    const buffer = await this.documentGenerationService.generatePapersXlsx({ 
      onlySubmitted: query.onlySubmitted,
      teacherId: query.teacherId,
      fullStudent: user.type !== UserType.Teacher,
    });
    return new StreamableFile(buffer, { 
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      disposition: getContentDispositionHeader('Lista lucrărilor.xlsx'),
    });
  }

  @UserTypes([UserType.Admin, UserType.Secretary])
  @Get('export/zip')
  async exportDocumentsArchive(@Query() query: PaperDocumentArchiveQueryDto) {
    const buffer = await this.papersService.exportDocumentsArchive(query);
    return new StreamableFile(buffer, {
      type: 'application/zip',
      disposition: getContentDispositionHeader('Arhivă documente.zip')
    });
  }

  @Get(':id')
  @UseInterceptors(PaperInterceptor())
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: RequestUser,
  ): Promise<Paper> {
    return this.papersService.findOne(id, user);
  }

  @SerializeOptions({ groups: ['full'] })
  @UserTypes([UserType.Admin, UserType.Secretary])
  @Get()
  async findAll(@Query() query: PaperQueryDto): Promise<Paginated<Paper>> {
    return this.papersService.findAll(query);
  }

  @Post()
  @UserTypes([UserType.Admin, UserType.Secretary, UserType.Teacher])
  @UseInterceptors(PaperInterceptor())
  async create(
    @Body() dto: CreatePaperDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.papersService.create(dto, user);
  }

  @Put(':id')
  @UseInterceptors(PaperInterceptor({ extractor: (data) => data.result }))
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePaperDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.papersService.update(id, dto, user);
  }

  @UserTypes([UserType.Admin, UserType.Secretary, UserType.Student])
  @Post(':id/generate-documents')
  @UseInterceptors(PaperInterceptor())
  async generateDocuments(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: RequestUser,
  ) {
    return this.papersService.generateDocuments(id, user);
  }

  @UserTypes([UserType.Admin, UserType.Secretary])
  @Post(':id/validate')
  async validate(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ValidatePaperDto,
    @CurrentUser() user: RequestUser,
  ) {
    dto.paperId = id;
    return this.papersService.validate(dto, user);
  }

  @UserTypes([UserType.Admin, UserType.Secretary])
  @Post(':id/undo-validation')
  async undoValidation(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: RequestUser,
  ) {
    return this.papersService.undoValidation(id, user);
  }

  @UserTypes([UserType.Admin, UserType.Secretary, UserType.Teacher])
  @Delete(':id')
  async delete(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: RequestUser,
  ) {
    return this.papersService.delete(id, user);
  }

}