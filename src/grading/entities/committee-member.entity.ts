import { CommitteeMemberRole } from "../../lib/enums/committee-member-role.enum";
import { Column, Entity, JoinColumn, ManyToOne, OneToMany, PrimaryColumn } from "typeorm";
import { Committee } from "./committee.entity";
import { User } from "../../users/entities/user.entity";
import { PaperGrade } from "./paper-grade.entity";

@Entity()
export class CommitteeMember {
  
  @PrimaryColumn()
  committeeId!: number;

  @PrimaryColumn()
  teacherId!: number;

  @Column({ type: 'enum', enum: CommitteeMemberRole })
  role!: CommitteeMemberRole;

  @ManyToOne(() => Committee, committee => committee.members, { onDelete: 'CASCADE', orphanedRowAction: 'delete' })
  committee!: Committee;

  @ManyToOne(() => User, teacher => teacher.committeeMemberships)
  @JoinColumn({ name: 'teacherId' })
  teacher!: User;

  @OneToMany(() => PaperGrade, paperGrade => paperGrade.committeeMember)
  paperGrades!: PaperGrade[];
}