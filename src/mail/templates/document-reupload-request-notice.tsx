import * as React from 'react';
import { Button, Section, Text } from '@react-email/components';
import { MailScreen } from '../partials/mail-screen';
import { styles } from "../styles";
import { User } from '../../users/entities/user.entity';
import { DocumentReuploadRequest } from '../../papers/entities/document-reupload-request.entity';
import { RequiredDocumentDto } from '../../lib/dto/required-document.dto';
import { indexArray } from '../../lib/utils';

interface EmailProps {
  user: User;
  requests: DocumentReuploadRequest[];
  requiredDocuments: RequiredDocumentDto[];
  url: string;
}

export default function DocumentReuploadRequestNotice({ user, requests, url, requiredDocuments }: EmailProps) {
  const documentsByName = indexArray(requiredDocuments, (doc) => doc.name);
  const formatDate = (date: Date) => new Date(date).toLocaleDateString('ro-RO', { year: 'numeric', month: 'long', day: 'numeric' });
  return (
    <MailScreen heading={`Solicitare de reîncărcare a documentelor`}>
      <Text style={styles.paragraph}>
        Salutare, {user.firstName} {user.lastName}! A fost emisă o solicitare de reîncărcare a
        unora dintre documentele lucrării dumneavoastră. Asigurați-vă că încărcați documentele corecte
        până la data limită.
      </Text>
      <Section>
        <Text style={styles.paragraph}>Aveți de încărcat următoarele documente:</Text>
        <ul>
          {requests.map((request, index) => (
            <li key={index}>
              <Text style={{ ...styles.paragraph, margin: '0', marginBottom: '8px' }}>
                {documentsByName[request.documentName].title.ro} – până pe {formatDate(request.deadline)}
                {'\n'}
                <i style={{ fontSize: '13px' }}>{request.comment}</i>
              </Text>
            </li>
          ))}
        </ul>
      </Section>
      <Text style={styles.paragraph}>
        În cazul în care aveți întrebări suplimentare legate de cererea de reîncărcare, puteți da reply la acest e-mail.
      </Text>
      <Text style={styles.paragraph}>
        Accesați următorul link pentru a gestiona documentele lucrării dumneavoastră:
      </Text>
      <Section style={styles.buttonContainer}>
        <Button style={styles.button} href={url}>
          Lucrarea mea
        </Button>
      </Section>
    </MailScreen>
  );
}
