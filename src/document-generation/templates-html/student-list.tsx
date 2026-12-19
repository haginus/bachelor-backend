import React from 'react';
import { getStudentDirectoryName } from '../utils';
import { Domain } from '../../users/entities/domain.entity';
import { Enrollment } from '../../users/entities/enrollment.entity';

interface StudentListProps {
  domain: Domain;
  enrollments: Enrollment[];
}

export function StudentList({ domain, enrollments }: StudentListProps) {
  return (
    <html>
      <head>
        <title>{`Listă studenți - ${domain.name}`}</title>
      </head>
      <body>
        <h1 style={styles.header}>Listă studenți</h1>
        <h1 style={styles.header}>Domeniul {domain.name}</h1>
        <table style={styles.table}>
          <tr style={styles.tableBorder}>
            <th style={styles.tableBorder}>Nr. crt.</th>
            <th style={styles.tableBorder}>Nume</th>
            <th style={styles.tableBorder}>Prenume</th>
            <th style={styles.tableBorder}>Specializare</th>
            <th style={styles.tableBorder}>Grupă</th>
            <th style={styles.tableBorder}>Titlu lucrare</th>
            <th style={styles.tableBorder}>Profesor coordonator</th>
            <th style={styles.tableBorder}>Comisie</th>
            <th style={styles.tableBorder}>Notă lucrare</th>
            <th style={styles.tableBorder}>Documente</th>
          </tr>
          {enrollments.map((enrollment, i) => {
            let dataLink = getStudentDirectoryName(enrollment);
            return (
              <tr key={enrollment.id} style={styles.tableBorder}>
                <td style={styles.tableCell}>{i + 1}.</td>
                <td style={styles.tableCell}>{enrollment.user.lastName}</td>
                <td style={styles.tableCell}>{enrollment.user.firstName}</td>
                <td style={styles.tableCell}>{enrollment.studyProgram.name}</td>
                <td style={styles.tableCell}>{enrollment.groupName}</td>
                <td style={styles.tableCell}>{enrollment.paper?.title}</td>
                <td style={styles.tableCell}>{enrollment.paper?.teacher?.fullName}</td>
                <td style={styles.tableCell}>{enrollment.paper?.committee?.name}</td>
                <td style={styles.tableCell}>{enrollment.paper?.gradeAverage}</td>
                <td style={styles.tableCell}>
                  <a href={dataLink} target="_blank">
                    Vezi documentele
                  </a>
                </td>
              </tr>
            );
          })}
        </table>
      </body>
    </html>
  );
}

const styles: Record<string, React.CSSProperties> = {
  header: {
    fontSize: '18pt',
    textAlign: 'center'
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: '10pt'
  },
  tableBorder: {
    border: '1px solid black'
  },
  tableCell: {
    border: '1px solid black',
    textAlign: 'center'
  }
};
