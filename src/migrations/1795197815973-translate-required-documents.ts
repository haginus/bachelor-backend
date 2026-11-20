import { MigrationInterface, QueryRunner } from 'typeorm';

type LocalizedText = { ro: string; en: string };
type StoredDocument = Record<string, unknown> & { name: string };
type PaperRow = { id: number; type: string; requiredDocuments: string };

// Frozen values: this migration must not change when the live specs are edited.
const titles: Record<string, LocalizedText> = {
  sign_up_form: {
    ro: 'Cerere de înscriere',
    en: 'Registration form',
  },
  statutory_declaration: {
    ro: 'Declarație pe proprie răspundere',
    en: 'Statutory declaration',
  },
  liquidation_form: {
    ro: 'Formular de lichidare',
    en: 'Clearance form',
  },
  identity_card: {
    ro: 'Carte de identitate',
    en: 'Identity card',
  },
  birth_certificate: {
    ro: 'Certificat de naștere',
    en: 'Birth certificate',
  },
  marriage_certificate: {
    ro: 'Certificat de căsătorie',
    en: 'Marriage certificate',
  },
  language_certificate: {
    ro: 'Certificat de competență lingvistică',
    en: 'Language proficiency certificate',
  },
  bacalaureat_diploma: {
    ro: 'Diplomă de bacalaureat',
    en: 'Baccalaureate diploma',
  },
  bachelor_diploma: {
    ro: 'Diplomă de licență',
    en: 'Bachelor’s degree diploma',
  },
  graduate_form: {
    ro: 'Formular absolventi.unibuc.ro',
    en: 'absolventi.unibuc.ro form',
  },
  paper: {
    ro: 'Lucrare de licență',
    en: 'Bachelor’s thesis',
  },
  plagiarism_report: {
    ro: 'Referat coordonator științific',
    en: 'Supervisor’s report',
  },
  committee_report: {
    ro: 'Referat preliminar comisie',
    en: 'Preliminary committee report',
  },
  committee_turnitin: {
    ro: 'Raport Turnitin',
    en: 'Turnitin report',
  },
};

const paperTitles: Record<string, LocalizedText> = {
  bachelor: {
    ro: 'Lucrare de licență',
    en: 'Bachelor’s thesis',
  },
  diploma: {
    ro: 'Proiect de diplomă',
    en: 'Diploma project',
  },
  master: {
    ro: 'Lucrare de disertație',
    en: 'Master’s dissertation',
  },
};

const instructions: Record<string, LocalizedText> = {
  liquidation_form: {
    ro: 'Descărcați și listați șablonul generat. Semnați documentul, apoi obțineți semnăturile de la serviciile menționate în formular. Încărcați copia scanată a formularului în platformă.',
    en: 'Download and print the generated template. Sign the document, then obtain the signatures from the departments listed on the form. Upload a scanned copy of the form to the platform.',
  },
  graduate_form: {
    ro: 'Accesați pagina web absolventi.unibuc.ro, completați formularul și descărcați rezultatul în format PDF. Încărcați apoi documentul în platformă.',
    en: 'Visit absolventi.unibuc.ro, complete the form and download it as a PDF. Then upload the document to the platform.',
  },
};

export class TranslateRequiredDocuments1795197815973 implements MigrationInterface {
  name = 'TranslateRequiredDocuments1795197815973';

  async up(queryRunner: QueryRunner): Promise<void> {
    const papers: PaperRow[] = await queryRunner.query(
      'SELECT id, type, requiredDocuments FROM paper',
    );
    // Validate every snapshot before issuing any UPDATE, including soft-deleted papers.
    const updates = papers.map((paper) => {
      const documents = this.parseDocuments(paper).map((document) => {
        let title = titles[document.name];
        if (document.name === 'paper') {
          if (!Object.hasOwn(paperTitles, paper.type)) {
            throw new Error(
              `Cannot translate document "paper" for paper ${paper.id}: unknown paper type "${paper.type}".`,
            );
          }
          title = paperTitles[paper.type];
        }
        const result: StoredDocument = { ...document, title };
        if (document.name === 'graduate_form') {
          result.uploadInstructions = instructions.graduate_form;
        } else if (
          document.name === 'liquidation_form' &&
          typeof document.types === 'object' &&
          document.types !== null &&
          'copy' in document.types &&
          document.types.copy === true
        ) {
          result.uploadInstructions = instructions.liquidation_form;
        } else {
          delete result.uploadInstructions;
        }
        return result;
      });
      return { id: paper.id, json: JSON.stringify(documents) };
    });
    for (const update of updates) {
      await queryRunner.query(
        'UPDATE paper SET requiredDocuments = ? WHERE id = ?',
        [update.json, update.id],
      );
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    const papers: PaperRow[] = await queryRunner.query(
      'SELECT id, type, requiredDocuments FROM paper',
    );
    const updates = papers.map((paper) => {
      const documents = this.parseDocuments(paper).map((document) => {
        const result: StoredDocument = {
          ...document,
          title: this.romanian(document.title, paper.id, document.name),
        };
        if (document.uploadInstructions !== undefined) {
          result.uploadInstructions = this.romanian(
            document.uploadInstructions,
            paper.id,
            document.name,
          );
        }
        return result;
      });
      return { id: paper.id, json: JSON.stringify(documents) };
    });
    for (const update of updates) {
      await queryRunner.query(
        'UPDATE paper SET requiredDocuments = ? WHERE id = ?',
        [update.json, update.id],
      );
    }
  }

  private parseDocuments(paper: PaperRow): StoredDocument[] {
    let documents: unknown;
    try {
      documents = JSON.parse(paper.requiredDocuments);
    } catch {
      throw new Error(`Invalid requiredDocuments JSON for paper ${paper.id}.`);
    }
    if (!Array.isArray(documents)) {
      throw new Error(
        `Expected requiredDocuments to be an array for paper ${paper.id}.`,
      );
    }
    for (const document of documents) {
      if (
        typeof document !== 'object' ||
        document === null ||
        typeof document.name !== 'string'
      ) {
        throw new Error(
          `A required document has no valid name for paper ${paper.id}.`,
        );
      }
      if (!Object.hasOwn(titles, document.name)) {
        throw new Error(
          `Cannot match required document "${document.name}" for paper ${paper.id}.`,
        );
      }
    }
    return documents;
  }

  private romanian(
    value: unknown,
    paperId: number,
    documentName: string,
  ): string {
    if (typeof value === 'string') return value;
    if (
      typeof value === 'object' &&
      value !== null &&
      'ro' in value &&
      typeof value.ro === 'string'
    )
      return value.ro;
    throw new Error(
      `Missing Romanian text for document "${documentName}" on paper ${paperId}.`,
    );
  }
}
