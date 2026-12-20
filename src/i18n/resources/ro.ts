export default {
  errors: {
    auth: {
      emailNotFound: 'E-mailul nu a fost găsit.',
      notActivated: 'Verificați-vă e-mailul pentru a activa acest cont.',
      invalidPassword: 'Parola este incorectă.',
      refreshTokenRequired: 'Prezentați un refresh token.',
      noAccess: 'Nu aveți acces la această zonă.',
      useIdentity: 'Contul dvs. nu are parolă. Autentificați-vă cu FMI Identity.',
      sudoRequired: 'Confirmați-vă identitatea pentru a continua.',
      sudoOtherUser:
        'V-ați confirmat identitatea cu alt cont FMI Identity. Folosiți contul cu care sunteți autentificat aici.',
      sudoNotRecent:
        'Parola nu a fost introdusă recent în FMI Identity. Încercați din nou.',
      invalidActivationCode: 'Cod de activare invalid sau expirat.',
      accountNotFound: 'Contul nu există.',
      tooManyPasswordResets:
        'Ați trimis prea multe cereri de resetare a parolei. Încercați din nou mai târziu.',
      passwordResetEmailFailed:
        'Eroare la trimiterea e-mailului de resetare a parolei.',
    },
    identity: {
      notConfigured: 'Autentificarea cu FMI Identity nu este disponibilă.',
      unavailable:
        'FMI Identity nu este disponibil momentan. Încercați din nou mai târziu.',
      signInFailed:
        'Autentificarea cu FMI Identity a eșuat. Încercați din nou.',
      conflict:
        'Contul din FMI Identity nu a putut fi asociat, deoarece datele acestuia coincid cu ale altui utilizator (ID {userId}). Contactați administratorul.',
    },
    imports: {
      jobNotFound: 'Importul cu ID-ul {jobId} nu a fost găsit.',
    },
    equivalations: {
      graduated:
        'Studentul a promovat deja examenul de finalizare a studiilor.',
      notApplicable:
        'Probele se pot echivala doar la domeniile care au probă scrisă.',
      deadlinePassed:
        'Perioada în care puteați cere echivalarea s-a încheiat.',
      partNotPassed:
        'Puteți cere echivalarea doar pentru o probă promovată în sesiunea aleasă.',
      registrationValidated:
        'Dosarul a fost deja verificat, deci nu mai puteți cere echivalarea.',
      undoValidationFirst:
        'Dosarul studentului a fost deja verificat. Anulați întâi validarea.',
      alreadyRequested:
        'Există deja o cerere de echivalare pentru această sesiune. Se poate echivala o singură probă.',
      alreadyReviewed:
        'Starea cererii s-a schimbat între timp. Reîncărcați pagina.',
      alreadyGraded:
        'Studentul a fost deja notat la această probă în sesiunea curentă.',
      paperRequired:
        'Studentul trebuie să aibă o lucrare pentru ca aceasta să poată fi echivalată.',
    },
    sessionSettings: {
      notFound: 'Sesiunea nu a fost găsită.',
      readOnly:
        'Sesiunea este închisă, deci datele acesteia nu mai pot fi modificate.',
      alreadyClosed: 'Sesiunea a fost deja închisă.',
      applicationEndBeforeStart:
        'Data încheierii sesiunii de cereri nu poate fi mai devreme de cea a începerii!',
      documentStartBeforeApplicationStart:
        'Data începerii depunerilor de documente nu poate fi mai devreme de cea a începerii asocierilor!',
      documentEndBeforeStart:
        'Data încheierii depunerilor de documente nu poate fi mai devreme de cea a începerii depunerilor!',
      thesisDeadlineBeforeDocumentStart:
        'Termenul limită pentru depunerea lucrărilor nu poate fi mai devreme de data începerii depunerilor de documente!',
      thesisDeadlineAfterDocumentEnd:
        'Termenul limită pentru depunerea lucrărilor nu poate fi mai târziu de data încheierii depunerilor de documente!',
      writtenExamBeforeDocumentStart:
        'Data probei scrise nu poate fi mai devreme de cea a începerii depunerilor de documente!',
      examDateRequiredForPublishing:
        'Nu puteți face notele probei scrise publice înainte de a seta data probei scrise!',
      examDateRequiredForAppeals:
        'Nu puteți seta data încheierii contestațiilor probei scrise înainte de a seta data probei scrise!',
      appealDeadlineBeforeExam:
        'Data încheierii contestațiilor probei scrise nu poate fi mai devreme de cea a probei scrise!',
    },
    topics: {
      sortRequiresDetails:
        "Sortarea după '{sortBy}' necesită detalierea răspunsului.",
      someNotFound: 'Una sau mai multe teme nu au fost găsite.',
      nameExists: "Tema cu numele '{name}' există deja.",
      namesExist: 'Următoarele teme există deja: {names}.',
      moveTargetRequired:
        "Tema '{name}' are studenți/oferte/lucrări asociate. Specificați o temă de mutare.",
      sameMoveTarget: 'Tema de mutare nu poate fi aceeași cu tema ștersă.',
      moveTargetNotFound: "Tema de mutare cu id '{id}' nu a fost găsită.",
      bulkMoveTargetRequired:
        'Una sau mai multe teme au studenți/oferte/lucrări asociate. Specificați o temă de mutare.',
      moveTargetBeingDeleted:
        'Tema de mutare nu poate fi aceeași cu temele șterse.',
    },
    csv: {
      fileRequired: 'Prezentați un fișier CSV.',
      headerLengthMismatch: 'Lungimea antetului nu coincide cu cea așteptată.',
      headerMismatch:
        'Eroare pe coloana {column}: se aștepta "{expected}", dar s-a găsit "{actual}".',
      processingFailed: 'A apărut o eroare la procesarea fișierului CSV.',
    },
    signatures: {
      required: 'Înregistrați o semnătură înainte de a semna documente.',
      notFound: 'Semnătura nu a fost găsită.',
      sampleNotFound: 'Specimenul semnăturii nu a fost găsit.',
      invalidImage: 'Încărcați o imagine PNG 270x130 de maximum 100KB.',
    },
    papers: {
      equivalated:
        'Lucrarea este echivalată dintr-o sesiune anterioară, deci nu poate fi modificată. Anulați întâi echivalarea.',
      idNotFound: 'Lucrarea cu ID-ul {paperId} nu a fost găsită.',
      notFound: 'Lucrarea nu a fost găsită.',
      outsideAllocationPeriod:
        'Nu se pot crea lucrări în afara perioadei de asociere.',
      studentNotFound: 'Studentul specificat nu există.',
      studentAlreadyAssigned:
        'Studentul specificat are deja o lucrare asociată.',
      teacherNotFound: 'Profesorul specificat nu există.',
      validatedPaperReadOnly:
        'Nu se pot face modificări după verificarea dosarului.',
      submissionDeadlinePassed:
        'Nu se pot face modificări asupra lucrării după data limită de depunere a lucrărilor.',
      initialModificationRestriction:
        'Nu se pot face modificări asupra lucrării în primele 7 zile de la creare.',
      doesNotExist: 'Lucrarea nu există.',
      paperTypeNotSet:
        'Tipul lucrării nu este stabilit pentru acest domeniu. Contactați administratorul.',
    },
    documents: {
      generationTemplateNotFound:
        'Nu a fost găsit un șablon de generare pentru documentul: {name}.',
      noneForSelectedPapers: 'Nu există documente pentru lucrările selectate.',
      invalidGroupStrategy: 'Strategie de grupare invalidă: {groupStrategy}.',
      onlyCopiesAllowed: 'Puteți încărca doar documente de tip copie.',
      fileRequired: 'Fișierul este obligatoriu pentru acest tip de document.',
      invalidMimeType:
        'MIME Type-ul fișierului este invalid. Tipuri acceptate: {mimeTypes}',
      generatedDocumentReadOnly:
        'Nu puteți modifica un document de tip generat.',
      invalidPaper: 'Nu puteți încărca documente într-un dosar respins.',
      invalidDocument: 'Document invalid.',
      invalidDocumentType: 'Tip de document invalid.',
      outsideModificationPeriod:
        'Nu suntem în termenul în care puteți modifica acest document.',
      generatedDocumentNotFound: 'Documentul generat nu există.',
      alreadySigned: 'Documentul este deja semnat.',
      alreadyUploaded: 'Documentul este deja încărcat.',
      uploadPeriodExpired: 'Perioada de încărcare a documentelor a expirat.',
      missingUserDetails:
        'Documentele nu pot fi generate deoarece lipsesc unele date personale: {details}. Contactați secretariatul pentru completarea lor.',
    },
    feedback: {
      nameRequired:
        'Precizați numele și prenumele în cazul în care nu sunteți autentificat.',
    },
    committees: {
      equivalatedPapers:
        'Cel puțin una dintre lucrări este echivalată dintr-o sesiune anterioară, deci nu mai trebuie susținută.',
      invalidComposition:
        'O comisie trebuie să aibă exact un președinte și un secretar și cel puțin doi membri.',
      mixedDomainTypes: 'Domeniile unei comisii trebuie să fie de același tip.',
      teacherCannotReopenGrading:
        'Profesorii nu pot demarca finalizarea notelor. Contactați administratorul sau secretariatul.',
      gradingStateUnchanged:
        'Starea notelor finale este deja setată la valoarea specificată.',
      papersNotFound: 'Unele lucrări specificate nu există.',
      papersNotRegistered: 'Una sau mai multe lucrări nu sunt înscrise.',
      paperDomainMismatch:
        'Toate lucrările trebuie să aparțină domeniilor comisiei.',
      invalidPapers: 'Nu se pot adăuga lucrări invalide în comisie.',
      paperIdNotAssigned: 'Lucrarea cu ID-ul {paperId} nu aparține comisiei.',
      scheduleOutsideActivityDays:
        'Data și ora programate pentru lucrarea cu ID-ul {paperId} nu se încadrează în zilele de activitate ale comisiei.',
      paperNotAssigned: 'Lucrarea specificată nu aparține comisiei.',
      gradingFinalised:
        'Notarea lucrărilor este finalizată pentru această comisie.',
      noCompatibleCommittee:
        'Nu a fost găsită nicio comisie compatibilă pentru această lucrare.',
    },
    files: {
      invalidName: 'Numele fișierului specificat nu este valid.',
    },
    submissions: {
      alreadyValidated:
        'Dosarul a fost deja verificat.',
      insufficientAverage:
        'Media generală trebuie să fie cel puțin 5 pentru ca dosarul să fie validat.',
      missingRequiredDocuments:
        'Dosarul nu conține toate documentele necesare. Validarea poate fi făcută prin ignorarea expresă a acestui fapt. Lipsesc: {documents}.',
      notValidated:
        'Dosarul nu a fost verificat.',
      alreadyRegistered: 'Înscrierea s-a făcut deja.',
      notFinalYear:
        'Vă puteți înscrie începând cu anul în care finalizați studiile. Promoția sesiunii curente este {promotion}.',
      signedFormRequired:
        'Semnarea cererii de înscriere este obligatorie în vederea înscrierii.',
      thesisUploadRequired:
        'Încărcarea lucrării este obligatorie în vederea înscrierii.',
      notRegistered: 'Înscrierea nu s-a făcut.',
    },
    writtenExam: {
      equivalated:
        'Proba scrisă a studentului a fost echivalată, deci nu mai poate fi notată.',
      gradingUnavailable: 'Nu puteți nota proba scrisă momentan.',
      studentNotRegistered: 'Acest student nu este înscris.',
      notApplicable: 'Această înscriere nu suportă proba scrisă.',
      initialGradeRequired: 'Specificați o notă inițială.',
      appealRequiredForGrade:
        'Nu puteți specifica nota după contestație fără o contestație depusă.',
      absentStudentAppealGrade:
        'Nu puteți specifica nota după contestație pentru un student absent.',
      appealsNotAccepted: 'Nu se acceptă contestații.',
      appealsUnavailable: 'Nu se acceptă contestații momentan.',
      maximumGradeAppeal:
        'Nu se poate depune contestație dacă nota inițială este maximă.',
      alreadyAppealed: 'Ați depus deja o contestație pentru această înscriere.',
      absentStudentAppeal:
        'Nu puteți depune o contestație pentru un student absent.',
    },
    mail: {
      previewContextNotFound:
        'Nu au fost găsite date de previzualizare pentru șablonul de e-mail {templateName}.',
    },
    applications: {
      graduated: 'Ați promovat deja examenul de finalizare a studiilor.',
      outsideApplicationPeriod:
        'Nu puteți trimite cereri în afara perioadei de aplicare.',
      thesisAlreadyAssigned:
        'Nu puteți trimite cereri deoarece aveți deja o lucrare atribuită.',
      offerNotEligible: 'Oferta nu vă este adresată.',
      offerFull: 'Limita de locuri ofertei a fost deja atinsă.',
      alreadyApplied: 'Ați aplicat deja la această ofertă.',
      alreadyAnswered: 'Cererea a primit deja un răspuns.',
      increaseOfferLimit:
        'Limita ofertei a fost deja atinsă. Creșteți limita și reîncercați.',
    },
    offers: {
      acceptedStudentsPreventDeletion:
        'Ofertele cu studenți acceptați nu pot fi șterse.',
    },
    documentReuploads: {
      notFound: 'Cererea de reîncărcare cu id-ul {id} nu a fost găsită.',
      paperAlreadyValidated:
        'Nu se pot crea cereri de reîncărcare după verificarea dosarului.',
    },
    reports: {
      archiveNotFound:
        'Raportul acestei sesiuni nu a fost încă salvat. Încercați din nou mai târziu.',
      alreadyGenerating: 'Raportul final este deja în curs de generare.',
      notGenerated: 'Raportul final nu a fost încă generat.',
    },
    enrollments: {
      alreadyEnrolled:
        'Studentul este deja înmatriculat la acest program de studii.',
      hasPaper:
        'Înmatricularea nu poate fi ștearsă, deoarece studentul are o lucrare. Rupeți întâi asocierea cu profesorul coordonator.',
      hasHistory:
        'Înmatricularea nu poate fi ștearsă, deoarece studentul are o lucrare într-o sesiune anterioară.',
      studyProgramRequired: 'Programul de studii este obligatoriu.',
      validatedPaperReadOnly:
        'Studentul nu poate fi modificat după verificarea dosarului acestuia.',
    },
    users: {
      notFound: 'Utilizatorul nu a fost găsit.',
      emailExists: 'E-mailul există deja.',
      activationEmailFailed: 'Eroare la trimiterea email-ului de activare.',
      topicRequired: 'Precizați cel puțin o temă.',
      someNotFound: 'Unul sau mai mulți utilizatori nu au fost găsiți.',
      roleRequired: 'Alegeți cel puțin un rol.',
      enrollmentRequired: 'Adăugați cel puțin o înmatriculare pentru student.',
      studentRoleRequired: 'Doar studenții pot avea înmatriculări.',
      ownAccount: 'Nu vă puteți șterge propriul cont.',
      staffDeletion:
        'Doar un administrator poate șterge utilizatori care au și alte roluri în afară de student.',
      hasPapers:
        'Acest profesor nu poate fi șters, deoarece coordonează lucrări. Mutați întâi lucrările la alt profesor.',
      hasCommittees:
        'Acest profesor nu poate fi șters, deoarece face parte din comisii.',
      staffDetailsReadOnly:
        'Doar un administrator poate modifica datele unui membru al personalului.',
      managedByIdentity:
        'Datele acestui utilizator sunt gestionate în FMI Identity și nu pot fi modificate aici.',
      searchOutsideAllocationPeriod:
        'Nu puteți căuta studenți în afara perioadei de asociere.',
      emailUsedByNonStudent:
        'Adresa de e-mail este deja utilizată, dar nu de un student.',
    },
    domains: {
      someNotFound: 'Unul sau mai multe domenii nu au fost găsite.',
      hasStudents: 'Acest domeniu nu poate fi șters, deoarece are studenți.',
      managedByIdentity:
        'Numele, tipul și programele de studii ale acestui domeniu sunt gestionate în FMI Identity și nu pot fi modificate aici.',
    },
    signUpRequests: {
      emailAlreadyRegistered:
        'Acest e-mail este deja înregistrat sau cererea este în curs de procesare.',
      specializationRequired: 'Specializarea este obligatorie.',
    },
  },
  common: {
    validation: {
      _default: 'Câmpul „{property}” este invalid.',
      arrayUnique: 'Câmpul „{property}” trebuie să conțină valori unice.',
      isArray: 'Câmpul „{property}” trebuie să fie o listă.',
      isBoolean: 'Câmpul „{property}” trebuie să fie o valoare booleană.',
      isDateString: 'Câmpul „{property}” trebuie să conțină o dată validă.',
      isEmail:
        'Câmpul „{property}” trebuie să conțină o adresă de e-mail validă.',
      isEnum: 'Câmpul „{property}” trebuie să conțină o valoare acceptată.',
      isIn: 'Câmpul „{property}” trebuie să conțină o valoare acceptată.',
      isInt: 'Câmpul „{property}” trebuie să conțină un număr întreg.',
      isNotEmpty: 'Câmpul „{property}” nu poate fi gol.',
      isNumber: 'Câmpul „{property}” trebuie să conțină un număr.',
      isObject: 'Câmpul „{property}” trebuie să fie un obiect.',
      isString: 'Câmpul „{property}” trebuie să conțină text.',
      isUuid: 'Câmpul „{property}” trebuie să conțină un UUID valid.',
      isUrl: 'Câmpul „{property}” trebuie să conțină un URL valid.',
      matches: 'Câmpul „{property}” trebuie să respecte formatul cerut.',
      max: 'Valoarea câmpului „{property}” nu poate depăși {constraints.0}.',
      min: 'Valoarea câmpului „{property}” trebuie să fie cel puțin {constraints.0}.',
      maxLength:
        'Câmpul „{property}” poate conține cel mult {constraints.0} caractere.',
      minLength:
        'Câmpul „{property}” trebuie să conțină cel puțin {constraints.0} caractere.',
      nestedValidation:
        'Câmpul „{property}” trebuie să conțină date structurate valide.',
      whitelistValidation: 'Câmpul „{property}” nu este permis.',
      unknownValue: 'Datele trimise sunt invalide.',
      arrayMinSize:
        'Câmpul „{property}” trebuie să conțină cel puțin {constraints.0} elemente.',
      isDate: 'Câmpul „{property}” trebuie să conțină o dată validă.',
      isNumberString: 'Câmpul „{property}” trebuie să conțină numai numere.',
      isCnp: 'Câmpul „{property}” trebuie să conțină un CNP valid.',
      isClauseValidator:
        'Câmpul „{property}” conține una sau mai multe valori incorecte.',
      fundingForm: 'Forma de finanțare trebuie să fie buget/taxă.',
      submissionIdRequired: 'ID-ul înscrierii este obligatoriu.',
      initialGradeRange:
        'Nota inițială trebuie să fie un număr întreg între 0 și 10.',
      disputeGradeRange:
        'Nota după contestație trebuie să fie un număr întreg între 1 și 10.',
      csvInvalid: 'Fișierul CSV conține erori de validare.',
    },
    property: {
      address: 'Domiciliu',
      placeOfBirth: 'Locul nașterii',
      country: 'Țară',
      region: 'Județ/Sector',
      locality: 'Localitate',
      street: 'Stradă',
      number: 'Număr',
      building: 'Bloc',
      stair: 'Scară',
      floor: 'Etaj',
      apartment: 'Apartament',
      civilStatus: 'Stare civilă',
      ethnicity: 'Etnie',
      landline: 'Telefon fix',
      mobile: 'Telefon mobil',
      personalEmail: 'E-mail personal',
      fatherFirstName: 'Prenumele tatălui',
      motherFirstName: 'Prenumele mamei',
      parentInitial: 'Inițiala părintelui',
      birthLastName: 'Numele de familie la naștere',
      position: 'Funcție',
      identityCardNumber: 'Serie și număr carte de identitate',
      passportNumber: 'Număr pașaport',
      residencePermitNumber: 'Număr permis de ședere',
      enrollments: 'Înmatriculări',
      acceptedMimeTypes: 'Tipuri de fișiere acceptate',
      activityDays: 'Zilele de activitate ale comisiei',
      addressLocality: 'Localitatea de domiciliu',
      addressStreet: 'Strada de domiciliu',
      allowPaperGrading: 'Permisiune de notare a lucrărilor',
      applyEndDate: 'Data încheierii cererilor de asociere',
      applyStartDate: 'Data începerii cererilor de asociere',
      assigned: 'Starea atribuirii',
      assignedTo: 'Atribuit către',
      bio: 'Biografie',
      byUserId: 'Utilizator care a efectuat acțiunea',
      catalogName: 'Denumire în catalog',
      category: 'Categorie',
      citizenship: 'Cetățenie',
      CNP: 'CNP',
      cnp: 'CNP',
      comment: 'Comentariu',
      currentPromotion: 'Promoția curentă',
      dateOfBirth: 'Data nașterii',
      deadline: 'Termen limită',
      description: 'Descriere',
      detailed: 'Rezultate detaliate',
      disputeGrade: 'Notă după contestație',
      documentId: 'Document',
      documentName: 'Identificator document',
      documentNames: 'Identificatori documente',
      documentReuploadRequestId: 'Solicitare de reîncărcare document',
      domain: 'Domeniu',
      domainId: 'Domeniu',
      domainIds: 'Domenii',
      email: 'E-mail',
      enrollment: 'Înmatriculare',
      enrollmentId: 'Student',
      enrollmentNumber: 'Număr matricol',
      enrollmentYear: 'An înmatriculare',
      fileSubmissionEndDate: 'Data încheierii depunerii documentelor',
      fileSubmissionStartDate: 'Data începerii depunerii documentelor',
      firstName: 'Prenume',
      forCommittee: 'Pentru comisie',
      forPaper: 'Pentru lucrare',
      forPresentation: 'Pentru prezentare',
      fullName: 'Nume complet',
      fundingForm: 'Formă de finanțare',
      generalAverage: 'Medie generală',
      group: 'Grupă',
      groupName: 'Grupă',
      groupStrategy: 'Mod de grupare',
      hasApplied: 'Starea cererii',
      hasWrittenExam: 'Probă scrisă',
      id: 'ID',
      ids: 'ID-uri',
      identificationCode: 'Număr matricol',
      ignoreRequiredDocuments: 'Ignorarea documentelor obligatorii',
      impersonatedByUserId: 'Utilizator care impersonifică',
      initialGrade: 'Notă inițială',
      isSubmitted: 'Starea înscrierii',
      isSuggested: 'Oferte sugerate',
      isValid: 'Starea validării',
      lastName: 'Nume',
      limit: 'Elemente pe pagină',
      location: 'Locație',
      matriculationYear: 'Anul înmatriculării',
      members: 'Membri',
      merge: 'Comasare',
      minified: 'Rezultate compacte',
      name: 'Denumire',
      newPassword: 'Parolă nouă',
      offerId: 'Ofertă',
      offers: 'Oferte',
      offset: 'Poziție de început',
      onlyActive: 'Doar oferte active',
      onlyMissingPlagiarismReports: 'Doar rapoarte de similitudine lipsă',
      onlySubmitted: 'Doar dosare înscrise',
      paperFilters: 'Filtre lucrări',
      paperId: 'Lucrare',
      paperPresentationTime: 'Durata prezentării lucrării',
      papers: 'Lucrări',
      paperSubmissionEndDate: 'Termenul de depunere a lucrării',
      paperType: 'Tip lucrare',
      password: 'Parolă',
      pendingApplicationCount: 'Cereri în așteptare',
      picture: 'Fotografie de profil',
      placeOfBirthCountry: 'Țara nașterii',
      placeOfBirthLocality: 'Localitatea nașterii',
      profile: 'Profil',
      promotion: 'Promoție',
      promotionYear: 'Promoție',
      publicScheduling: 'Programare publică',
      replyToEmail: 'Adresă de e-mail pentru răspuns',
      requests: 'Cereri',
      role: 'Rol',
      roles: 'Roluri',
      scheduledGrading: 'Data programată a susținerii',
      search: 'Căutare',
      secretaryId: 'Secretar',
      sessionName: 'Numele sesiunii',
      severity: 'Severitate',
      sortBy: 'Câmp de sortare',
      sortDirection: 'Direcție de sortare',
      specializationId: 'Program de studii',
      startTime: 'Ora de începere',
      state: 'Stare',
      studentIdentificationCode: 'Număr matricol',
      studentName: 'Nume student',
      studyForm: 'Formă de învățământ',
      studyProgramId: 'Program de studii',
      studyPrograms: 'Programe de studii',
      studyYears: 'Ani de studiu',
      submissionId: 'ID înscriere',
      submitted: 'Starea înscrierii',
      takenSeats: 'Locuri ocupate',
      teacher: 'Profesor',
      teacherId: 'Profesor',
      title: 'Titlu',
      token: 'Token',
      topicIds: 'Teme',
      topics: 'Teme',
      type: 'Tip',
      types: 'Tipuri',
      uploadBy: 'Persoana care încarcă documentul',
      uploadInstructions: 'Instrucțiuni de încărcare',
      usedTechnologies: 'Tehnologii utilizate',
      user: 'Utilizator',
      userId: 'Utilizator',
      validity: 'Validitate',
      website: 'Site web',
      writtenExamDate: 'Data probei scrise',
      writtenExamDisputedGradesPublic: 'Publicarea notelor după contestații',
      writtenExamDisputeEndDate: 'Termenul contestațiilor la proba scrisă',
      writtenExamGradesPublic: 'Publicarea notelor inițiale',
      writtenExamState: 'Starea probei scrise',
    },
    http: {
      badRequest: 'Cerere invalidă',
      unauthorized: 'Autentificare necesară',
      forbidden: 'Acces interzis',
      notFound: 'Resursa nu a fost găsită',
      conflict: 'Conflict',
      tooManyRequests: 'Prea multe cereri. Încercați din nou mai târziu.',
      internal: 'Eroare internă a serverului',
      invalidUuid: 'Validarea a eșuat: este necesar un UUID valid.',
      methodNotAllowed: 'Metodă nepermisă',
      payloadTooLarge: 'Cererea este prea mare.',
      unsupportedMediaType: 'Tip de fișier sau conținut neacceptat.',
      unprocessableEntity: 'Cererea nu a putut fi procesată.',
      serviceUnavailable: 'Serviciul este temporar indisponibil.',
      invalidInteger: 'Validarea a eșuat: este necesar un număr întreg.',
      invalidBoolean: 'Validarea a eșuat: este necesară o valoare booleană.',
      invalidArray: 'Validarea a eșuat: este necesară o listă validă.',
      invalidNumberItem: 'Elementul {index} trebuie să fie un număr.',
      invalidBooleanItem:
        'Elementul {index} trebuie să fie o valoare booleană.',
      invalidStringItem: 'Elementul {index} trebuie să conțină text.',
    },
  },
};
