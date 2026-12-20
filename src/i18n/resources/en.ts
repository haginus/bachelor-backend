export default {
  errors: {
    auth: {
      emailNotFound: 'Email address not found.',
      notActivated: 'Check your email to activate this account.',
      invalidPassword: 'The password is incorrect.',
      refreshTokenRequired: 'Provide a refresh token.',
      noAccess: 'You do not have access to this area.',
      useIdentity: 'Your account has no password. Sign in with FMI Identity.',
      sudoRequired: 'Confirm your identity to continue.',
      sudoOtherUser:
        'You confirmed your identity with another FMI Identity account. Use the account you are signed in with here.',
      sudoNotRecent:
        'The password was not entered recently in FMI Identity. Try again.',
      invalidActivationCode: 'The activation code is invalid or has expired.',
      accountNotFound: 'The account does not exist.',
      tooManyPasswordResets:
        'You have made too many password reset requests. Please try again later.',
      passwordResetEmailFailed: 'The password reset email could not be sent.',
    },
    identity: {
      notConfigured: 'Signing in with FMI Identity is not available.',
      unavailable: 'FMI Identity is currently unavailable. Try again later.',
      signInFailed: 'Signing in with FMI Identity failed. Try again.',
      conflict:
        'The FMI Identity account could not be linked because its details match another user (ID {userId}). Contact the administrator.',
    },
    imports: {
      jobNotFound: 'Import job with ID {jobId} not found.',
    },
    equivalations: {
      graduated:
        'The student has already passed the final examination.',
      notApplicable:
        'Only domains that have a written exam have parts that can be recognised.',
      deadlinePassed:
        'The period in which you could ask for recognition has ended.',
      partNotPassed:
        'You can only ask for the recognition of a part that you passed in the chosen session.',
      registrationValidated:
        'Your registration has already been checked, so you can no longer ask for recognition.',
      undoValidationFirst:
        'The registration of the student has already been checked. Undo the validation first.',
      alreadyRequested:
        'There is already a recognition request for this session. Only one part can be recognised.',
      alreadyReviewed:
        'The status of the request has changed in the meantime. Reload the page.',
      alreadyGraded:
        'The student has already been graded for this part in the current session.',
      paperRequired:
        'The student needs a thesis before it can be recognised.',
    },
    sessionSettings: {
      notFound: 'The session was not found.',
      readOnly:
        'The session is closed, so its data can no longer be changed.',
      alreadyClosed: 'The session has already been closed.',
      applicationEndBeforeStart:
        'The application end date cannot be earlier than the start date.',
      documentStartBeforeApplicationStart:
        'Document submissions cannot open before the thesis allocation period starts.',
      documentEndBeforeStart:
        'The document submission end date cannot be earlier than the start date.',
      thesisDeadlineBeforeDocumentStart:
        'The thesis submission deadline cannot be earlier than the document submission start date.',
      thesisDeadlineAfterDocumentEnd:
        'The thesis submission deadline cannot be later than the document submission end date.',
      writtenExamBeforeDocumentStart:
        'The written examination date cannot be earlier than the document submission start date.',
      examDateRequiredForPublishing:
        'Set the written examination date before publishing its grades.',
      examDateRequiredForAppeals:
        'Set the written examination date before setting the appeal deadline.',
      appealDeadlineBeforeExam:
        'The written examination appeal deadline cannot be earlier than the examination date.',
    },
    topics: {
      sortRequiresDetails:
        "Sorting by '{sortBy}' requires a detailed response.",
      someNotFound: 'One or more topics were not found.',
      nameExists: "A topic named '{name}' already exists.",
      namesExist: 'The following topics already exist: {names}.',
      moveTargetRequired:
        "The topic '{name}' has associated students, offers or theses. Specify a topic to move them to.",
      sameMoveTarget:
        'The destination topic cannot be the topic being deleted.',
      moveTargetNotFound: "The destination topic with ID '{id}' was not found.",
      bulkMoveTargetRequired:
        'One or more topics have associated students, offers or theses. Specify a topic to move them to.',
      moveTargetBeingDeleted:
        'The destination topic cannot be one of the topics being deleted.',
    },
    csv: {
      fileRequired: 'Provide a CSV file.',
      headerLengthMismatch:
        'The number of header columns does not match the expected number.',
      headerMismatch:
        'Error in column {column}: expected "{expected}", but found "{actual}".',
      processingFailed: 'An error occurred while processing the CSV file.',
    },
    signatures: {
      required: 'Register a signature before signing documents.',
      notFound: 'The signature was not found.',
      sampleNotFound: 'The signature sample was not found.',
      invalidImage: 'Upload a 270×130 PNG image no larger than 100 KB.',
    },
    papers: {
      equivalated:
        'The thesis is recognised from a previous session, so it cannot be changed. Undo the recognition first.',
      idNotFound: 'The thesis with ID {paperId} was not found.',
      notFound: 'The thesis was not found.',
      outsideAllocationPeriod:
        'Theses cannot be created outside the allocation period.',
      studentNotFound: 'The specified student does not exist.',
      studentAlreadyAssigned:
        'The specified student already has an assigned thesis.',
      teacherNotFound: 'The specified teacher does not exist.',
      validatedPaperReadOnly:
        'The thesis cannot be modified after the registration has been checked.',
      submissionDeadlinePassed:
        'The thesis cannot be modified after the submission deadline.',
      initialModificationRestriction:
        'The thesis cannot be modified during the first 7 days after its creation.',
      doesNotExist: 'The thesis does not exist.',
      paperTypeNotSet:
        'The thesis type is not set for this field of study. Contact the administrator.',
    },
    documents: {
      generationTemplateNotFound:
        'No generation template was found for document: {name}.',
      noneForSelectedPapers: 'There are no documents for the selected theses.',
      invalidGroupStrategy: 'Invalid grouping strategy: {groupStrategy}.',
      onlyCopiesAllowed: 'Only documents of type copy can be uploaded.',
      fileRequired: 'A file is required for this document type.',
      invalidMimeType:
        'The file’s MIME type is invalid. Accepted types: {mimeTypes}',
      generatedDocumentReadOnly: 'A generated document cannot be modified.',
      invalidPaper: 'Documents cannot be uploaded to a rejected registration.',
      invalidDocument: 'Invalid document.',
      invalidDocumentType: 'Invalid document type.',
      outsideModificationPeriod:
        'This document cannot be modified outside the permitted period.',
      generatedDocumentNotFound: 'The generated document does not exist.',
      alreadySigned: 'The document has already been signed.',
      alreadyUploaded: 'The document has already been uploaded.',
      uploadPeriodExpired: 'The document upload period has ended.',
      missingUserDetails:
        'The documents cannot be generated because some personal details are missing: {details}. Contact the secretary’s office to have them completed.',
    },
    feedback: {
      nameRequired:
        'Provide your first and last name if you are not signed in.',
    },
    committees: {
      equivalatedPapers:
        'At least one of the theses is recognised from a previous session, so it does not have to be presented again.',
      invalidComposition:
        'A committee must have exactly one chair, one secretary and at least two members.',
      mixedDomainTypes:
        'All fields of study assigned to a committee must be of the same type.',
      teacherCannotReopenGrading:
        'Teachers cannot reopen finalised grading. Contact the administrator or the secretary’s office.',
      gradingStateUnchanged:
        'The final grading status is already set to the specified value.',
      papersNotFound: 'Some of the specified theses do not exist.',
      papersNotRegistered: 'One or more theses have not been registered.',
      paperDomainMismatch:
        'All theses must belong to the committee’s fields of study.',
      invalidPapers: 'Invalid theses cannot be added to the committee.',
      paperIdNotAssigned:
        'The thesis with ID {paperId} does not belong to the committee.',
      scheduleOutsideActivityDays:
        'The scheduled date and time for the thesis with ID {paperId} fall outside the committee’s activity days.',
      paperNotAssigned:
        'The specified thesis does not belong to the committee.',
      gradingFinalised: 'Thesis grading has been finalised for this committee.',
      noCompatibleCommittee:
        'No compatible committee was found for this thesis.',
    },
    files: {
      invalidName: 'The specified file name is invalid.',
    },
    submissions: {
      alreadyValidated:
        'The registration has already been checked.',
      insufficientAverage:
        'The overall average must be at least 5 for the registration to be validated.',
      missingRequiredDocuments:
        'The registration does not include all required documents. Validation can proceed if this requirement is explicitly overridden. Missing: {documents}.',
      notValidated:
        'The registration has not been checked.',
      alreadyRegistered: 'Registration has already been completed.',
      notFinalYear:
        'You can register starting with the year in which you finish your studies. The current session is for the class of {promotion}.',
      signedFormRequired: 'You must sign the registration form to register.',
      thesisUploadRequired: 'You must upload the thesis to register.',
      notRegistered: 'Registration has not been completed.',
    },
    writtenExam: {
      equivalated:
        'The written exam of the student was recognised from a previous session, so it cannot be graded.',
      gradingUnavailable:
        'Written examination grades cannot be entered at this time.',
      studentNotRegistered: 'This student is not registered.',
      notApplicable:
        'This registration does not include a written examination.',
      initialGradeRequired: 'Specify an initial grade.',
      appealRequiredForGrade:
        'A grade after appeal cannot be entered unless an appeal has been submitted.',
      absentStudentAppealGrade:
        'A grade after appeal cannot be entered for an absent student.',
      appealsNotAccepted: 'Appeals are not accepted.',
      appealsUnavailable: 'Appeals are not being accepted at this time.',
      maximumGradeAppeal:
        'An appeal cannot be submitted if the initial grade is the maximum grade.',
      alreadyAppealed:
        'You have already submitted an appeal for this registration.',
      absentStudentAppeal:
        'An appeal cannot be submitted for an absent student.',
    },
    mail: {
      previewContextNotFound:
        'No preview data was found for email template {templateName}.',
    },
    applications: {
      graduated: 'You have already passed the final examination.',
      outsideApplicationPeriod:
        'Applications cannot be submitted outside the application period.',
      thesisAlreadyAssigned:
        'You cannot apply because you have already been assigned a thesis.',
      offerNotEligible: 'This offer is not available to you.',
      offerFull: 'All places for this offer have already been taken.',
      alreadyApplied: 'You have already applied for this offer.',
      alreadyAnswered: 'This application has already received a response.',
      increaseOfferLimit:
        'The offer limit has already been reached. Increase the limit and try again.',
    },
    offers: {
      acceptedStudentsPreventDeletion:
        'Offers with accepted students cannot be deleted.',
    },
    documentReuploads: {
      notFound: 'The re-upload request with ID {id} was not found.',
      paperAlreadyValidated:
        'Re-upload requests cannot be created after the registration has been checked.',
    },
    reports: {
      archiveNotFound:
        'The report of this session has not been saved yet. Try again later.',
      alreadyGenerating: 'The final report is already being generated.',
      notGenerated: 'The final report has not been generated yet.',
    },
    enrollments: {
      alreadyEnrolled:
        'The student is already enrolled in this study programme.',
      hasPaper:
        'The enrolment cannot be deleted because the student has a thesis. Remove the thesis from its supervisor first.',
      hasHistory:
        'The enrolment cannot be deleted because the student has a thesis in a previous session.',
      studyProgramRequired: 'A study programme is required.',
      validatedPaperReadOnly:
        'The student cannot be modified after their registration has been checked.',
    },
    users: {
      notFound: 'The user was not found.',
      emailExists: 'This email address already exists.',
      activationEmailFailed: 'The activation email could not be sent.',
      topicRequired: 'Specify at least one topic.',
      someNotFound: 'One or more users were not found.',
      roleRequired: 'Choose at least one role.',
      enrollmentRequired: 'Add at least one enrolment for the student.',
      studentRoleRequired: 'Only students can have enrolments.',
      ownAccount: 'You cannot delete your own account.',
      staffDeletion:
        'Only an administrator can delete users that have other roles besides student.',
      hasPapers:
        'This teacher cannot be deleted because they supervise theses. Move the theses to another teacher first.',
      hasCommittees:
        'This teacher cannot be deleted because they are part of committees.',
      staffDetailsReadOnly:
        'Only an administrator can modify the details of a staff member.',
      managedByIdentity:
        'The data of this user is managed in FMI Identity and cannot be modified here.',
      searchOutsideAllocationPeriod:
        'Students cannot be searched for outside the allocation period.',
      emailUsedByNonStudent:
        'This email address is already in use by a user who is not a student.',
    },
    domains: {
      someNotFound: 'One or more fields of study were not found.',
      hasStudents:
        'This field of study cannot be deleted because it has students.',
      managedByIdentity:
        'The name, type and study programmes of this field of study are managed in FMI Identity and cannot be modified here.',
    },
    signUpRequests: {
      emailAlreadyRegistered:
        'This email address is already registered or its request is being processed.',
      specializationRequired: 'A study programme is required.',
    },
  },
  common: {
    validation: {
      _default: '{property} is invalid.',
      arrayUnique: '{property} must contain unique values.',
      isArray: '{property} must be an array.',
      isBoolean: '{property} must be a boolean.',
      isDateString: '{property} must be a valid date.',
      isEmail: '{property} must be a valid email address.',
      isEnum: '{property} must contain a supported value.',
      isIn: '{property} must contain a supported value.',
      isInt: '{property} must be an integer.',
      isNotEmpty: '{property} must not be empty.',
      isNumber: '{property} must be a number.',
      isObject: '{property} must be an object.',
      isString: '{property} must be text.',
      isUuid: '{property} must be a valid UUID.',
      isUrl: '{property} must be a valid URL.',
      matches: '{property} must match the required format.',
      max: '{property} must not exceed {constraints.0}.',
      min: '{property} must be at least {constraints.0}.',
      maxLength: '{property} must contain at most {constraints.0} characters.',
      minLength: '{property} must contain at least {constraints.0} characters.',
      nestedValidation: '{property} must contain valid nested data.',
      whitelistValidation: '{property} is not allowed.',
      unknownValue: 'The submitted data is invalid.',
      arrayMinSize: '{property} must contain at least {constraints.0} items.',
      isDate: '{property} must be a valid date.',
      isNumberString: '{property} must contain only numbers.',
      isCnp: '{property} must be a valid CNP.',
      isClauseValidator: '{property} contains one or more invalid values.',
      fundingForm: 'Funding type must be state-funded or fee-paying.',
      submissionIdRequired: 'The submission ID is required.',
      initialGradeRange:
        'The initial grade must be an integer between 0 and 10.',
      disputeGradeRange:
        'The grade after appeal must be an integer between 1 and 10.',
      csvInvalid: 'The CSV file contains validation errors.',
    },
    property: {
      address: 'Address',
      placeOfBirth: 'Place of birth',
      country: 'Country',
      region: 'County/Sector',
      locality: 'Locality',
      street: 'Street',
      number: 'Number',
      building: 'Building',
      stair: 'Stair',
      floor: 'Floor',
      apartment: 'Apartment',
      civilStatus: 'Civil status',
      ethnicity: 'Ethnicity',
      landline: 'Landline',
      mobile: 'Mobile phone',
      personalEmail: 'Personal email',
      fatherFirstName: 'Father’s first name',
      motherFirstName: 'Mother’s first name',
      parentInitial: 'Parent’s initial',
      birthLastName: 'Surname at birth',
      position: 'Position',
      identityCardNumber: 'Identity card number',
      passportNumber: 'Passport number',
      residencePermitNumber: 'Residence permit number',
      enrollments: 'Enrolments',
      acceptedMimeTypes: 'Accepted file types',
      activityDays: 'Committee activity days',
      addressLocality: 'Home locality',
      addressStreet: 'Home street',
      allowPaperGrading: 'Thesis grading permission',
      applyEndDate: 'Application end date',
      applyStartDate: 'Application start date',
      assigned: 'Assignment status',
      assignedTo: 'Assigned to',
      bio: 'Biography',
      byUserId: 'Acting user',
      catalogName: 'Name in the grade register',
      category: 'Category',
      citizenship: 'Citizenship',
      CNP: 'CNP',
      cnp: 'CNP',
      comment: 'Comment',
      currentPromotion: 'Current graduating cohort',
      dateOfBirth: 'Date of birth',
      deadline: 'Deadline',
      description: 'Description',
      detailed: 'Detailed results',
      disputeGrade: 'Grade after appeal',
      documentId: 'Document',
      documentName: 'Document identifier',
      documentNames: 'Document identifiers',
      documentReuploadRequestId: 'Document re-upload request',
      domain: 'Field of study',
      domainId: 'Field of study',
      domainIds: 'Fields of study',
      email: 'Email',
      enrollment: 'Enrolment',
      enrollmentId: 'Student',
      enrollmentNumber: 'Student registration number',
      enrollmentYear: 'Enrolment year',
      fileSubmissionEndDate: 'Document submission end date',
      fileSubmissionStartDate: 'Document submission start date',
      firstName: 'First name',
      forCommittee: 'For the committee',
      forPaper: 'For the thesis',
      forPresentation: 'For the presentation',
      fullName: 'Full name',
      fundingForm: 'Funding type',
      generalAverage: 'Overall average',
      group: 'Study group',
      groupName: 'Study group',
      groupStrategy: 'Grouping strategy',
      hasApplied: 'Application status',
      hasWrittenExam: 'Written examination',
      id: 'ID',
      ids: 'IDs',
      identificationCode: 'Student registration number',
      ignoreRequiredDocuments: 'Ignore required documents',
      impersonatedByUserId: 'Impersonating user',
      initialGrade: 'Initial grade',
      isSubmitted: 'Submission status',
      isSuggested: 'Suggested offers',
      isValid: 'Validation status',
      lastName: 'Last name',
      limit: 'Items per page',
      location: 'Location',
      matriculationYear: 'Enrolment year',
      members: 'Members',
      merge: 'Merge',
      minified: 'Compact results',
      name: 'Name',
      newPassword: 'New password',
      offerId: 'Offer',
      offers: 'Offers',
      offset: 'Offset',
      onlyActive: 'Active offers only',
      onlyMissingPlagiarismReports: 'Missing plagiarism reports only',
      onlySubmitted: 'Submitted applications only',
      paperFilters: 'Thesis filters',
      paperId: 'Thesis',
      paperPresentationTime: 'Thesis presentation duration',
      papers: 'Theses',
      paperSubmissionEndDate: 'Thesis submission deadline',
      paperType: 'Thesis type',
      password: 'Password',
      pendingApplicationCount: 'Pending applications',
      picture: 'Profile picture',
      placeOfBirthCountry: 'Country of birth',
      placeOfBirthLocality: 'Place of birth',
      profile: 'Profile',
      promotion: 'Graduating cohort',
      promotionYear: 'Graduating cohort',
      publicScheduling: 'Public scheduling',
      replyToEmail: 'Reply email address',
      requests: 'Requests',
      role: 'Role',
      roles: 'Roles',
      scheduledGrading: 'Scheduled examination time',
      search: 'Search',
      secretaryId: 'Secretary',
      sessionName: 'Session name',
      severity: 'Severity',
      sortBy: 'Sort field',
      sortDirection: 'Sort direction',
      specializationId: 'Study programme',
      startTime: 'Start time',
      state: 'Status',
      studentIdentificationCode: 'Student registration number',
      studentName: 'Student name',
      studyForm: 'Study form',
      studyProgramId: 'Study programme',
      studyPrograms: 'Study programmes',
      studyYears: 'Study years',
      submissionId: 'Submission ID',
      submitted: 'Submission status',
      takenSeats: 'Places taken',
      teacher: 'Teacher',
      teacherId: 'Teacher',
      title: 'Title',
      token: 'Token',
      topicIds: 'Topics',
      topics: 'Topics',
      type: 'Type',
      types: 'Types',
      uploadBy: 'Uploader',
      uploadInstructions: 'Upload instructions',
      usedTechnologies: 'Technologies used',
      user: 'User',
      userId: 'User',
      validity: 'Validity',
      website: 'Website',
      writtenExamDate: 'Written examination date',
      writtenExamDisputedGradesPublic: 'Publish grades after appeals',
      writtenExamDisputeEndDate: 'Written examination appeal deadline',
      writtenExamGradesPublic: 'Publish initial grades',
      writtenExamState: 'Written examination status',
    },
    http: {
      badRequest: 'Bad Request',
      unauthorized: 'Unauthorized',
      forbidden: 'Forbidden',
      notFound: 'Not Found',
      conflict: 'Conflict',
      tooManyRequests: 'Too many requests. Please try again later.',
      internal: 'Internal server error',
      invalidUuid: 'Validation failed (uuid is expected)',
      methodNotAllowed: 'Method not allowed',
      payloadTooLarge: 'The request is too large.',
      unsupportedMediaType: 'Unsupported file or content type.',
      unprocessableEntity: 'The request could not be processed.',
      serviceUnavailable: 'The service is temporarily unavailable.',
      invalidInteger: 'Validation failed: an integer is required.',
      invalidBoolean: 'Validation failed: a boolean is required.',
      invalidArray: 'Validation failed: a valid array is required.',
      invalidNumberItem: 'Item {index} must be a number.',
      invalidBooleanItem: 'Item {index} must be a boolean.',
      invalidStringItem: 'Item {index} must be text.',
    },
  },
};
