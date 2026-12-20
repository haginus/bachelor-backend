import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Paper } from "../entities/paper.entity";
import { DataSource, Repository } from "typeorm";
import { Submission } from "../../grading/entities/submission.entity";
import { SessionSettingsService } from "../../common/services/session-settings.service";
import { requiredDocumentSpecs } from "../../lib/required-document-specs";
import { plainToInstance } from "class-transformer";
import { RequiredDocumentDto } from "../../lib/dto/required-document.dto";
import { translate } from '../../i18n/translate';

@Injectable()
export class RequiredDocumentsService {

  constructor(
    @InjectRepository(Paper) private readonly papersRepository: Repository<Paper>,
    private readonly dataSource: DataSource,
    private readonly sessionSettingsService: SessionSettingsService,
  ) {}

  private async findPaper(paperId: number) {
    const paper = await this.papersRepository.findOne({
      where: { id: paperId },
      relations: {
        enrollment: {
          user: true,
        }
      }
    });
    if(!paper) {
      throw new NotFoundException(translate('errors.papers.doesNotExist'));
    }
    return paper;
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
    const paper = await this.findPaper(paperId);
    const requiredDocuments = await this.getRequiredDocumentsForPaper(paper);
    await this.dataSource.getRepository(Submission).update(paper.submissionId, { requiredDocuments });
    return requiredDocuments;
  }

}