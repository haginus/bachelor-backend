import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Signature } from "../entities/signature.entity";
import { DataSource, Repository } from "typeorm";
import { RequestUser } from "../../lib/interfaces/jwt-payload.interface";
import { UserType } from "../../lib/enums/user-type.enum";
import { readFile, writeFile } from "fs/promises";
import { safePath } from "../../lib/utils";
import sharp from "sharp";
import { translate } from '../../i18n/translate';

@Injectable()
export class SignaturesService {

  constructor(
    @InjectRepository(Signature) private readonly signaturesRepository: Repository<Signature>,
    private readonly dataSource: DataSource,
  ) {}

  async findOneByUserId(userId: number, user?: RequestUser): Promise<Signature | null> {
    if(user && user.type !== UserType.Admin && user.type !== UserType.Secretary && userId !== user.id) {
      throw new ForbiddenException();
    }
    return this.signaturesRepository.findOne({ 
      where: {
        userId,
      }
    });
  }

  async findOne(id: number, user?: RequestUser): Promise<Signature | null> {
    const signature = await this.signaturesRepository.findOne({ where: { id } });
    if(user && user.type !== UserType.Admin && user.type !== UserType.Secretary && signature?.userId !== user.id) {
      throw new ForbiddenException();
    }
    return signature;
  }

  async getSignatureSample(id: number, user?: RequestUser): Promise<Buffer> {
    const signature = await this.findOne(id, user);
    if(!signature) {
      throw new NotFoundException(translate('errors.signatures.notFound'));
    }
    try {
      const buffer = await readFile(this._getStoragePath(`${signature.id}.png`));
      return buffer;
    } catch (err) {
      throw new NotFoundException(translate('errors.signatures.sampleNotFound'));
    }
  }

  async getSignatureSampleBase64URI(id: number, user?: RequestUser): Promise<string> {
    const buffer = await this.getSignatureSample(id, user);
    return `data:image/png;base64,${buffer.toString('base64')}`;
  }

  async createOrUpdate(userId: number, sample: Buffer, user?: RequestUser): Promise<Signature> {
    if(user && user.type !== UserType.Admin && user.type !== UserType.Secretary && userId !== user.id) {
      throw new ForbiddenException();
    }
    try {
      const image = sharp(sample);
      const metadata = await image.metadata();
      if(
        metadata.format !== 'png' || 
        metadata.width !== 270 || 
        metadata.height !== 130 || 
        metadata.size! > 1024 * 100
      ) {
        throw '';
      }
    } catch(err) {
      throw new BadRequestException(translate('errors.signatures.invalidImage'));
    }
    let signature = await this.signaturesRepository.findOne({ where: { userId } });
    if(!signature) {
      signature = this.signaturesRepository.create({ userId });
    }
    return this.dataSource.transaction(async manager => {
      const savedSignature = await manager.save(signature);
      await writeFile(this._getStoragePath(`${savedSignature.id}.png`), sample);
      return savedSignature;
    });
  }

  private _getStoragePath(fileName: string): string {
    return safePath(process.cwd(), 'storage', 'signature-samples', fileName);
  }
}