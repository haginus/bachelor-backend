import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import React from "react";
import { Cell as _Cell, HeaderCell as _HeaderCell, Row } from "../components/table";
import { globalStyles } from "../global-styles";
import { DOMAIN_TYPES, FACULTY_DEAN_NAME, FACULTY_SECRETARY_CHIEF_NAME, PAPER_TYPES } from "../constants";
import { flattenStyles, getCatalogName, getStudyProgramName, getCatalogGrades, hasEquivalatedGrades, EQUIVALATED_NOTE } from "../utils";
import { Paper } from "../../papers/entities/paper.entity";
import { ExamSession } from "../../common/entities/exam-session.entity";
import { PeopleSignatureFooter } from "../components/people-signature-footer";

const styles = StyleSheet.create({
  footer: {
    position: 'absolute',
    left: globalStyles.page.paddingHorizontal,
    right: globalStyles.page.paddingHorizontal,
  }
});

function HeaderCell({ ...props }: React.ComponentProps<typeof _Cell>) {
  return <_HeaderCell {...props} style={{ paddingHorizontal: 6 }} />
}

function Cell({ style, ...props }: React.ComponentProps<typeof _Cell>) {
  return <_Cell {...props} style={[{ paddingHorizontal: 3, paddingVertical: 1, justifyContent: 'center' }, flattenStyles(style)]} />
}

interface FinalCatalogProps {
  mode: 'final' | 'centralizing';
  paperPromotionGroups: Paper[][][];
  sessionSettings: ExamSession;
}

export function FinalCatalog({ mode, paperPromotionGroups, sessionSettings }: FinalCatalogProps) {
  const footerMarginBottom = 40;
  const footerMarginTop = 30;
  const footerRows = 5;
  const pagePaddingBottom = footerRows * 10 + footerMarginBottom + footerMarginTop;

  const catalogName = {
    final: 'Catalog final',
    centralizing: 'Catalog centralizator'
  }[mode];

  return (
    <Document title={`${catalogName} - Sesiunea ${sessionSettings.sessionName}`}>
      {paperPromotionGroups.map((pageGroup, index) => {
        const referencePromotion = pageGroup[0];
        const referencePaper = referencePromotion[0];
        const referenceEnrollment = referencePaper.enrollment;
        const referenceStudyProgram = referenceEnrollment.studyProgram;
        const referenceDomain = referenceStudyProgram.domain;
        const studyYears = referenceStudyProgram.studyYears;
        const paperTypeString = PAPER_TYPES[referencePaper.type];
        const secretary = referenceStudyProgram.secretary;

        const rowWidth = 535;
        const numberingColumnWidth = 35;
        const matriculationYearColumnWidth = referenceDomain.hasWrittenExam ? 90 : 110;
        const examPart1ColumnWidth = referenceDomain.hasWrittenExam ? 65 : 0;
        const examPart2ColumnWidth = referenceDomain.hasWrittenExam ? 65 : 0;
        const averageColumnWidth = referenceDomain.hasWrittenExam ? 80 : 140;
        const leftSpace = rowWidth - numberingColumnWidth - matriculationYearColumnWidth - examPart1ColumnWidth - examPart2ColumnWidth - averageColumnWidth;
      
        return (
          <Page 
            key={index}
            size="A4" 
            style={[globalStyles.page, { paddingHorizontal: '1cm', paddingBottom: pagePaddingBottom }]}
          >
            <View style={[globalStyles.section, { fontWeight: 'bold', marginBottom: 16 }]}>
              <View style={[globalStyles.sectionColumn, { width: '60%' }]}>
                <Text>ROMÂNIA</Text>
                <Text>MINISTERUL EDUCAȚIEI ȘI CERCETĂRII</Text>
                <Text>UNIVERSITATEA DIN BUCUREȘTI</Text>
                <Text>Facultatea de Matematică și Informatică</Text>
                <Text>Domeniul de {DOMAIN_TYPES[referenceDomain.type]}: {referenceDomain.name}</Text>
                <Text>Programul de studii/specializarea: {getStudyProgramName(referenceStudyProgram)}</Text>
                <Text>Durata studiilor: {studyYears} ani ({studyYears * 2} semestre)</Text>
                <Text>Număr credite: {60 * studyYears}</Text>
                <Text>Forma de învățământ: {referenceStudyProgram.studyForm.toLocaleUpperCase()}</Text>
              </View>
              <View 
                  style={[
                    globalStyles.sectionColumn, 
                    { flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'flex-end' }
                  ]}
                >
                  <Text>Sesiunea {sessionSettings.sessionName.toLocaleUpperCase()}</Text>
                  <Text style={{ maxWidth: 180, textAlign: 'right' }}>
                    {
                      referenceDomain.hasWrittenExam
                        ? `Proba 1: Cunoștințe fundamentale și de specialitate - Credite 5\nProba 2: Prezentarea și susținerea lucrării de ${paperTypeString} - Credite 5\nTotal credite: 10`
                        : `Proba: Prezentarea și susținerea lucrării de ${paperTypeString} - Credite 10`
                    }
                  </Text>
                </View>
            </View>
            <Text style={{ fontSize: 18, fontWeight: 'bold', textAlign: 'center', marginBottom: 16 }}>
              {catalogName.toLocaleUpperCase()}{'\n'}
              EXAMEN DE {paperTypeString.toLocaleUpperCase()}
            </Text>
            {pageGroup.map((promotionGroup, index) => (
              <View key={index} style={{ marginBottom: 10 }}>
                <Text style={{ fontWeight: 'bold', marginBottom: 4 }}>
                  Promoția {promotionGroup[0].enrollment.promotionYear}
                </Text>
                <Row width={rowWidth} borderBottom>
                  <HeaderCell value="Nr. crt." width={numberingColumnWidth} borderLeft />
                  <HeaderCell value="Numele, inițiala tatălui și prenumele absolventului" width={leftSpace} />
                  <HeaderCell value="Anul înmatriculării" width={matriculationYearColumnWidth} />
                  {referenceDomain.hasWrittenExam ? (
                    <>
                      <HeaderCell value="Proba 1" width={examPart1ColumnWidth} />
                      <HeaderCell value="Proba 2" width={examPart2ColumnWidth} />
                      <HeaderCell value="Media finală" width={averageColumnWidth} />
                    </>
                  ) : (
                    <HeaderCell value={`Media examenului de ${paperTypeString}`} width={averageColumnWidth} />
                  )}
                </Row>
                {promotionGroup.map((paper, index) => (
                  <Row key={index} width={rowWidth} borderBottom style={{ marginTop: -1 }}>
                    <Cell value={index + 1 + '.'} width={numberingColumnWidth} borderLeft />
                    <Cell 
                      value={getCatalogName(paper.enrollment.user)}
                      width={leftSpace}
                      style={{ justifyContent: 'flex-start' }}
                      textStyle={{ textAlign: 'left' }}
                    />
                    <Cell value={paper.enrollment.enrollmentYear.toString()} width={matriculationYearColumnWidth} />
                    {referenceDomain.hasWrittenExam && (
                      <>
                        <Cell value={getCatalogGrades(paper).writtenExam} width={examPart1ColumnWidth} />
                        <Cell value={getCatalogGrades(paper).paper} width={examPart2ColumnWidth} />
                      </>
                    )}
                    <Cell value={getCatalogGrades(paper).average} width={averageColumnWidth} />
                  </Row>
                ))}
                {hasEquivalatedGrades(promotionGroup) && (
                  <Text style={{ fontSize: 9, marginTop: 2 }}>{EQUIVALATED_NOTE}</Text>
                )}
              </View>
            ))}
            <View fixed style={[styles.footer, { bottom: footerMarginBottom }]}>
              <PeopleSignatureFooter
                people={[
                  { column: 'left', position: 'DECAN', name: FACULTY_DEAN_NAME, stamp: true },
                  { column: 'right', position: 'SECRETAR ȘEF', name: FACULTY_SECRETARY_CHIEF_NAME },
                  { column: 'right', position: 'Întocmit', name: secretary ? ['Secretar,', secretary.firstName, secretary.lastName].join(' ') : '' },
                ]}
              />
            </View>
          </Page>
        );
      })}
    </Document>
  );
}