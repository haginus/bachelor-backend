import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { FindManyOptions, Repository } from "typeorm";
import { StudyProgram } from "../entities/study-program.entity";

@Injectable()
export class StudyProgramsService {

  constructor(
    @InjectRepository(StudyProgram) private studyProgramsRepository: Repository<StudyProgram>,
  ) {}

  private getFindOptions(detailed: boolean): FindManyOptions<StudyProgram> {
    return {
      relations: { domain: detailed },
      select: {
        id: true,
        catalogName: detailed,
        name: true,
        studyYears: true,
        studyForm: true,
        secretary: detailed,
        studentCount: detailed,
      }
    }
  }

  async findAll(detailed = false): Promise<StudyProgram[]> {
    return this.studyProgramsRepository.find(this.getFindOptions(detailed));
  }

  async findOne(id: number, detailed = false): Promise<StudyProgram> {
    const studyProgram = await this.studyProgramsRepository.findOne({ 
      where: { id }, 
      ...this.getFindOptions(detailed)
    });
    if(!studyProgram) {
      throw new NotFoundException();
    }
    return studyProgram;
  }

}