import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Paper } from "../entities/paper.entity";
import { Repository } from "typeorm";
import { SessionSettingsService } from "../../common/services/session-settings.service";
import { requiredDocumentSpecs } from "../../lib/required-document-specs";
import { plainToInstance } from "class-transformer";
import { RequiredDocumentDto } from "../../lib/dto/required-document.dto";
import { translate } from '../../i18n/translate';

@Injectable()
export class RequiredDocumentsService {

  constructor(
    @InjectRepository(Paper) private readonly papersRepository: Repository<Paper>,
    private readonly sessionSettingsService: SessionSettingsService,
  ) {}

  async getRequiredDocumentsByPaperId(paperId: number) {
    const paper = await this.papersRepository.findOne({
      where: { id: paperId },
      relations: {
        student: {
          extraData: true,
        }
      }
    });
    if(!paper) {
      throw new NotFoundException(translate('errors.papers.doesNotExist'));
    }
    return this.getRequiredDocumentsForPaper(paper);
  }

  async getRequiredDocumentsForPaper(paper: Paper) {
    const sessionSettings = await this.sessionSettingsService.getSettings();
    const specs = requiredDocumentSpecs.filter(spec => {
      if(!spec.onlyFor) {
        return true;
      }
      return spec.onlyFor({ paper, sessionSettings });
    });
    return plainToInstance(RequiredDocumentDto, specs, { excludeExtraneousValues: true });
  }

  async updateRequiredDocumentsForPaper(paperId: number) {
    const requiredDocuments = await this.getRequiredDocumentsByPaperId(paperId);
    await this.papersRepository.update(paperId, { requiredDocuments });
    return requiredDocuments;
  }

}