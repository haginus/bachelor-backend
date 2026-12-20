import { Button, Section, Text } from '@react-email/components';
import * as React from 'react';
import { MailScreen } from '../partials/mail-screen';
import { styles } from "../styles";
import { User } from '../../users/entities/user.entity';
import { EquivalationRequest } from '../../grading/entities/equivalation-request.entity';
import { EquivalationStatus } from '../../lib/enums/equivalation-status.enum';
import { ExamPart } from '../../lib/enums/exam-part.enum';

interface EmailProps {
  student: User;
  request: EquivalationRequest;
  url: string;
}

export default function EquivalationReviewed({ student, request, url }: EmailProps) {
  const part = request.part === ExamPart.Paper ? 'prezentarea și susținerea lucrării' : 'proba scrisă';
  const grade = request.grade.toFixed(2);
  const isRejected = request.status === EquivalationStatus.Rejected;
  return (
    <MailScreen heading={`Salutare, ${student.firstName} ${student.lastName}!`}>
      {request.status === EquivalationStatus.Approved ? (
        <Text style={styles.paragraph}>
          Nota {grade}, obținută la {part} în sesiunea {request.sourceSessionName}, a fost echivalată.
          Nu mai trebuie să susțineți această probă, dar trebuie să vă înscrieți în sesiunea curentă.
        </Text>
      ) : (
        <Text style={styles.paragraph}>
          {isRejected ? 'Cererea dvs. de echivalare a notei' : 'Echivalarea notei'} {grade}, obținută la {part} în
          sesiunea {request.sourceSessionName}, a fost {isRejected ? 'respinsă' : 'anulată'}.
          {request.comment ? ` Motiv: ${request.comment}` : ''}
          {'\n\n'}
          {request.status === EquivalationStatus.Pending
            ? 'Cererea va fi verificată din nou. Dacă nu este aprobată, va trebui să susțineți din nou această probă.'
            : 'Va trebui să susțineți din nou această probă.'}
        </Text>
      )}
      <Section style={styles.buttonContainer}>
        <Button style={styles.button} href={url}>
          Vedeți rezultatele
        </Button>
      </Section>
    </MailScreen>
  );
}
