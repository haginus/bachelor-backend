import React from "react";
import { Text, View } from "@react-pdf/renderer";
import { globalStyles } from "../global-styles";
import { Checkboxes } from "./checkboxes";
import { Enrollment } from "../../users/entities/enrollment.entity";

interface FormHeaderProps {
  enrollment: Enrollment;
  showIdentificationCode?: boolean;
  showMG?: boolean;
}

export function FormHeader({ enrollment, showIdentificationCode, showMG }: FormHeaderProps) {
  return (
    <View style={[globalStyles.header, globalStyles.section]}>
      <View style={globalStyles.sectionColumn}>
        <Text>UNIVERSITATEA DIN BUCUREȘTI</Text>
        <Text>Facultatea de Matematică și Informatică</Text>
        <Text>Domeniul: {enrollment.studyProgram.domain.name}</Text>
        <Text>Programul de studii: {enrollment.studyProgram.name}</Text>
        <Text>Promoția: {enrollment.promotionYear}</Text>
      </View>
      <View
        style={[
          globalStyles.sectionColumn,
          { flexDirection: "column", alignItems: "flex-end" },
        ]}
      >
        <Checkboxes
          label="Forma de finanțare"
          value={enrollment.fundingForm || ''}
          options={[
            { label: "Buget", value: "budget" },
            { label: "Taxă", value: "tax" },
          ]}
        />
        <Checkboxes
          label="Forma de învățământ"
          value={enrollment.studyProgram.studyForm}
          options={[
            { label: "IF", value: "if" },
            { label: "IFR", value: "ifr" },
            { label: "ID", value: "id" },
          ]}
        />
        {showIdentificationCode && (
          <Text>
            {"\n"}
            Număr matricol: {enrollment.enrollmentNumber}
            {"    "}
            Grupa: {enrollment.groupName}
          </Text>
        )}
        {showMG && (
          <Text>
            {"\n"}
            M.G.{" "}
            {enrollment.generalAverage
              ? enrollment.generalAverage.toFixed(2)
              : "........."}
          </Text>
        )}
      </View>
    </View>
  );
}
