import React from 'react';
import { Page, Text, Document, StyleSheet } from '@react-pdf/renderer';
import { FormHeader } from '../components/form-header';
import { globalStyles } from '../global-styles';
import { DOMAIN_TYPES, PAPER_TYPES } from '../constants';
import { getCountryName } from '../utils';
import { DateAndSignature } from '../components/date-and-signature';
import { GdprPage } from '../components/gdpr-page';
import { PageCount } from '../components/page-count';
import { StudentDocumentGenerationProps } from '../../lib/interfaces/student-document-generation-props.interface';

const styles = StyleSheet.create({
  footerNote: {
    position: 'absolute',
    left: globalStyles.page.paddingHorizontal,
    right: globalStyles.page.paddingHorizontal,
    bottom: '3cm',
    fontSize: 10,
  },
});

export function LiquidationForm({ enrollment, paper, sessionSettings, signatureSample }: StudentDocumentGenerationProps) {
  const { user, studyProgram } = enrollment;
  const { address, placeOfBirth } = user;
  return (
    <Document title={`Formular de lichidare - ${user.lastName} ${user.firstName}`}>
      <Page size="A4" style={globalStyles.page}>
        <PageCount />
        <FormHeader enrollment={enrollment} />
        <Text style={{ textAlign: 'center', fontSize: 16, fontWeight: 'bold', marginBottom: '0.5cm' }}>
          Domnule rector,
        </Text>
        <Text>
          Subsemnatul (a) {user.lastName} {user.firstName}, născut(ă) în{' '}
          {new Date(user.dateOfBirth!).toLocaleDateString('ro-RO')} în localitatea {placeOfBirth.locality},
          județul/sectorul {placeOfBirth.region || '-'}, țara {getCountryName(placeOfBirth.country)},
          având codul numeric personal {user.cnp || '-'}, absolvent(ă) de studii universitare de{' '}
          {DOMAIN_TYPES[studyProgram.domain.type]}, programul de studii {studyProgram.name},
          cu examen de {PAPER_TYPES[paper.type]} promovat în sesiunea{' '}
          {sessionSettings.sessionName.toLocaleUpperCase()}, 
          vă rog să binevoiți a-mi aproba eliberarea diplomei de studii.
        </Text>
        <Text style={{ marginTop: 10 }}>
          Domiciliez în localitatea {address.locality}, sector/județ {address.region || '-'},
          strada {address.street}, numărul {address.number || '-'},
          {
            address.building 
              ? ` bloc ${address.building}, scara ${address.stair || '-'}, etaj ${address.floor || '-'}, apartament ${address.apartment || '-'},`
              : ''
          }
          {' '}telefon {user.mobile || '-'}, e-mail {user.personalEmail || '-'}.
        </Text>
        <DateAndSignature date={new Date()} signatureSample={signatureSample} />
        <Text style={{ textAlign: 'center', fontSize: 12, fontWeight: 'bold', marginVertical: '1cm' }}>
          ARE/NU ARE DEBITE{'\n'}
          (se completează de către serviciile menționate¹)
        </Text>
        <Text style={{ fontStyle: 'italic', lineHeight: 2.5 }}>
          Biblioteca _____________________________________________________________________
        </Text>
        <Text>{'\n'}</Text>
        <Text style={{ fontStyle: 'italic', lineHeight: 2.5 }}>
          Serviciul social _________________________________________________________________
          ______________________________________________________________________________
        </Text>
        <Text style={styles.footerNote}>
          __________________________
          {'\n'}
          ¹ Pentru promoția {sessionSettings.currentPromotion}, secretarul de an avizează fișa de lichidare, 
          pe baza tabelelor completate și asumate de către Bibliotecă și Servicul Social al Universității din București.
        </Text> 
      </Page>
      <GdprPage />
    </Document>
  );
}
