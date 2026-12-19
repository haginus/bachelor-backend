import { DocumentCategory } from "./enums/document-category.enum";
import { DocumentUploadPerspective } from "./enums/document-upload-perspective.enum";
import { PaperType } from "./enums/paper-type.enum";
import { RequiredDocumentSpec } from "./interfaces/required-document-spec";
import { StudentDocumentGenerationProps } from "./interfaces/student-document-generation-props.interface";

const liquidationForm: RequiredDocumentSpec = {
  title: { ro: 'Formular de lichidare', en: 'Clearance form' },
  name: 'liquidation_form',
  category: DocumentCategory.SecretaryFiles,
  types: { generated: true, signed: true },
  acceptedMimeTypes: 'application/pdf',
  uploadBy: DocumentUploadPerspective.Student,
  getGenerationMetadata: ({ enrollment, paper }: StudentDocumentGenerationProps) => ({
    student: {
      lastName: enrollment.user.lastName,
      firstName: enrollment.user.firstName,
      email: enrollment.user.email,
      cnp: enrollment.user.cnp,
      studyProgram: {
        name: enrollment.studyProgram.name,
        studyForm: enrollment.studyProgram.studyForm,
        domain: {
          name: enrollment.studyProgram.domain.name,
          type: enrollment.studyProgram.domain.type,
        }
      },
      promotionYear: enrollment.promotionYear,
      fundingForm: enrollment.fundingForm,
      details: {
        dateOfBirth: enrollment.user.dateOfBirth,
        placeOfBirthCountry: enrollment.user.placeOfBirth.country,
        placeOfBirthRegion: enrollment.user.placeOfBirth.region,
        placeOfBirthLocality: enrollment.user.placeOfBirth.locality,
        address: {
          locality: enrollment.user.address.locality,
          region: enrollment.user.address.region,
          street: enrollment.user.address.street,
          number: enrollment.user.address.number,
          building: enrollment.user.address.building,
          stair: enrollment.user.address.stair,
          floor: enrollment.user.address.floor,
          apartment: enrollment.user.address.apartment,
        },
        mobile: enrollment.user.mobile,
        personalEmail: enrollment.user.personalEmail,
      },
    },
    paper: {
      type: paper.type,
    },
  }),
};

export const requiredDocumentSpecs: RequiredDocumentSpec[] = [
  {
    title: { ro: 'Cerere de înscriere', en: 'Registration form' },
    name: 'sign_up_form',
    category: DocumentCategory.SecretaryFiles,
    types: { generated: true, signed: true },
    acceptedMimeTypes: 'application/pdf',
    uploadBy: DocumentUploadPerspective.Student,
    getGenerationMetadata: ({ enrollment, paper }: StudentDocumentGenerationProps) => ({
      student: {
        lastName: enrollment.user.lastName,
        firstName: enrollment.user.firstName,
        email: enrollment.user.email,
        cnp: enrollment.user.cnp,
        studyProgram: {
          name: enrollment.studyProgram.name,
          studyForm: enrollment.studyProgram.studyForm,
          domain: {
            name: enrollment.studyProgram.domain.name,
          }
        },
        promotionYear: enrollment.promotionYear,
        fundingForm: enrollment.fundingForm,
        enrollmentNumber: enrollment.enrollmentNumber,
        groupName: enrollment.groupName,
        generalAverage: enrollment.generalAverage,
        details: {
          birthLastName: enrollment.user.birthLastName,
          parentInitial: enrollment.user.parentInitial,
          fatherFirstName: enrollment.user.fatherFirstName,
          motherFirstName: enrollment.user.motherFirstName,
          dateOfBirth: enrollment.user.dateOfBirth,
          civilStatus: enrollment.user.civilStatus,
          citizenship: enrollment.user.citizenship,
          ethnicity: enrollment.user.ethnicity,
          placeOfBirthCountry: enrollment.user.placeOfBirth.country,
          placeOfBirthRegion: enrollment.user.placeOfBirth.region,
          placeOfBirthLocality: enrollment.user.placeOfBirth.locality,
          landline: enrollment.user.landline,
          mobile: enrollment.user.mobile,
        }
      },
      paper: {
        type: paper.type,
        title: paper.title,
        teacher: {
          lastName: paper.teacher.lastName,
          firstName: paper.teacher.firstName,
        }
      }
    })
  },
  {
    title: { ro: 'Declarație pe proprie răspundere', en: 'Statutory declaration' },
    name: 'statutory_declaration',
    category: DocumentCategory.SecretaryFiles,
    types: { generated: true, signed: true },
    acceptedMimeTypes: 'application/pdf',
    uploadBy: DocumentUploadPerspective.Student,
    getGenerationMetadata: ({ enrollment, paper }: StudentDocumentGenerationProps) => ({
      student: {
        lastName: enrollment.user.lastName,
        firstName: enrollment.user.firstName,
        email: enrollment.user.email,
        studyProgram: {
          name: enrollment.studyProgram.name,
        },
      },
      paper: {
        type: paper.type,
      },
    }),
  },
  {
    ...liquidationForm,
    onlyFor({ paper, sessionSettings }) {
      return paper.enrollment.promotionYear === Number(sessionSettings.currentPromotion);
    },
  },
  {
    ...liquidationForm,
    types: { generated: true, copy: true },
    uploadInstructions: {
      ro: 'Descărcați și listați șablonul generat. Semnați documentul, apoi obțineți semnăturile de la serviciile menționate în formular. Încărcați copia scanată a formularului în platformă.',
      en: 'Download and print the generated template. Sign the document, then obtain the signatures from the departments listed on the form. Upload a scanned copy of the form to the platform.',
    },
    onlyFor({ paper, sessionSettings }) {
      return paper.enrollment.promotionYear !== Number(sessionSettings.currentPromotion);
    },
  },
  {
    title: { ro: 'Carte de identitate', en: 'Identity card' },
    name: 'identity_card',
    category: DocumentCategory.SecretaryFiles,
    types: { copy: true },
    acceptedMimeTypes: 'application/pdf,image/png,image/jpeg',
    uploadBy: DocumentUploadPerspective.Student,
  },
  {
    title: { ro: 'Certificat de naștere', en: 'Birth certificate' },
    name: 'birth_certificate',
    category: DocumentCategory.SecretaryFiles,
    types: { copy: true },
    acceptedMimeTypes: 'application/pdf,image/png,image/jpeg',
    uploadBy: DocumentUploadPerspective.Student,
  },
  {
    title: { ro: 'Certificat de căsătorie', en: 'Marriage certificate' },
    name: 'marriage_certificate',
    category: DocumentCategory.SecretaryFiles,
    types: { copy: true },
    acceptedMimeTypes: 'application/pdf,image/png,image/jpeg',
    onlyFor: ({ paper }) => !!paper.enrollment.user.civilStatus && ['married', 're_married', 'widow'].includes(paper.enrollment.user.civilStatus),
    uploadBy: DocumentUploadPerspective.Student,
  },
  {
    title: { ro: 'Certificat de competență lingvistică', en: 'Language proficiency certificate' },
    name: 'language_certificate',
    category: DocumentCategory.SecretaryFiles,
    types: { copy: true },
    acceptedMimeTypes: 'application/pdf,image/png,image/jpeg',
    onlyFor: ({ paper }) => ['bachelor', 'diploma'].includes(paper.type),
    uploadBy: DocumentUploadPerspective.Student,
  },
  {
    title: { ro: 'Diplomă de bacalaureat', en: 'Baccalaureate diploma' },
    name: 'bacalaureat_diploma',
    category: DocumentCategory.SecretaryFiles,
    types: { copy: true },
    acceptedMimeTypes: 'application/pdf,image/png,image/jpeg',
    uploadBy: DocumentUploadPerspective.Student,
  },
  {
    title: { ro: 'Diplomă de licență', en: 'Bachelor’s degree diploma' },
    name: 'bachelor_diploma',
    category: DocumentCategory.SecretaryFiles,
    types: { copy: true },
    acceptedMimeTypes: 'application/pdf,image/png,image/jpeg',
    onlyFor: ({ paper }) => paper.type == PaperType.Master,
    uploadBy: DocumentUploadPerspective.Student,
  },
  {
    title: { ro: 'Formular absolventi.unibuc.ro', en: 'absolventi.unibuc.ro form' },
    name: 'graduate_form',
    category: DocumentCategory.SecretaryFiles,
    types: { copy: true },
    acceptedMimeTypes: 'application/pdf',
    uploadBy: DocumentUploadPerspective.Student,
    uploadInstructions: {
      ro: 'Accesați pagina web absolventi.unibuc.ro, completați formularul și descărcați rezultatul în format PDF. Încărcați apoi documentul în platformă.',
      en: 'Visit absolventi.unibuc.ro, complete the form and download it as a PDF. Then upload the document to the platform.',
    },
  },
  {
    title: { ro: 'Lucrare de licență', en: 'Bachelor’s thesis' },
    name: 'paper',
    category: DocumentCategory.PaperFiles,
    types: { copy: true },
    acceptedMimeTypes: 'application/pdf',
    onlyFor: ({ paper }) => paper.type == PaperType.Bachelor,
    uploadBy: DocumentUploadPerspective.Student,
  },
  {
    title: { ro: 'Proiect de diplomă', en: 'Diploma project' },
    name: 'paper',
    category: DocumentCategory.PaperFiles,
    types: { copy: true },
    acceptedMimeTypes: 'application/pdf',
    onlyFor: ({ paper }) => paper.type == PaperType.Diploma,
    uploadBy: DocumentUploadPerspective.Student,
  },
  {
    title: { ro: 'Lucrare de disertație', en: 'Master’s dissertation' },
    name: 'paper',
    category: DocumentCategory.PaperFiles,
    types: { copy: true },
    acceptedMimeTypes: 'application/pdf',
    onlyFor: ({ paper }) => paper.type == PaperType.Master,
    uploadBy: DocumentUploadPerspective.Student,
  },
  {
    title: { ro: 'Referat coordonator științific', en: 'Supervisor’s report' },
    name: 'plagiarism_report',
    category: DocumentCategory.PaperFiles,
    types: { copy: true },
    acceptedMimeTypes: 'application/pdf,image/png,image/jpeg',
    uploadBy: DocumentUploadPerspective.Teacher,
  },
  {
    title: { ro: 'Referat preliminar comisie', en: 'Preliminary committee report' },
    name: 'committee_report',
    category: DocumentCategory.PaperFiles,
    types: { copy: true },
    acceptedMimeTypes: 'application/pdf,image/png,image/jpeg',
    uploadBy: DocumentUploadPerspective.Committee,
  },
  {
    title: { ro: 'Raport Turnitin', en: 'Turnitin report' },
    name: 'committee_turnitin',
    category: DocumentCategory.PaperFiles,
    types: { copy: true },
    acceptedMimeTypes: 'application/pdf,image/png,image/jpeg,text/plain',
    uploadBy: DocumentUploadPerspective.Committee,
  }
];
