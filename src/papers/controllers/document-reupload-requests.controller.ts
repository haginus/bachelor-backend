import { Body, Controller, Delete, Param, Post } from "@nestjs/common";
import { DocumentReuploadRequestsService } from "../services/document-reupload-requests.service";
import { DocumentReuploadRequestBulkCreateDto } from "../dto/reupload-request-bulk-create.dto";
import { UserTypes } from "../../auth/decorators/user-types.decorator";
import { UserType } from "../../lib/enums/user-type.enum";
import { CurrentUser } from "../../auth/decorators/current-user.decorator";
import { RequestUser } from "../../lib/interfaces/jwt-payload.interface";

@Controller('document-reupload-requests')
@UserTypes([UserType.Admin, UserType.Secretary])
export class DocumentReuploadRequestsController {
  
  constructor(
    private readonly documentReuploadRequestsService: DocumentReuploadRequestsService,
  ) {}

  @Post()
  async bulkCreate(
    @Body() dto: DocumentReuploadRequestBulkCreateDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.documentReuploadRequestsService.bulkCreate(dto, user);
  }

  @Delete(':id')
  async cancel(
    @Param('id') id: number,
    @CurrentUser() user: RequestUser,
  ) {
    return this.documentReuploadRequestsService.cancel(id, user);
  }
}