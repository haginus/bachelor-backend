import { Topic } from "../../common/entities/topic.entity";
import { Domain } from "../../users/entities/domain.entity";
import { User } from "../../users/entities/user.entity";
import { Column, Entity, JoinColumn, JoinTable, ManyToMany, ManyToOne, OneToMany, PrimaryGeneratedColumn, VirtualColumn } from "typeorm";
import { Application } from "./application.entity";
import { ExamSession } from "../../common/entities/exam-session.entity";

@Entity()
export class Offer {

  @PrimaryGeneratedColumn()
  id!: number;

  @Column('int')
  sessionId!: number;

  @ManyToOne(() => ExamSession)
  @JoinColumn({ name: 'sessionId' })
  session!: ExamSession;

  @Column({ type: 'varchar', length: 1024, nullable: true })
  description!: string;

  @Column('int')
  limit!: number;

  @Column({ type: 'int', default: 0 })
  takenSeats!: number;

  get availableSeats(): number {
    return this.limit - this.takenSeats;
  }

  @ManyToOne(() => User, (teacher) => teacher.offers)
  teacher!: User;

  @ManyToOne(() => Domain, (domain) => domain.offers, { onDelete: 'CASCADE' })
  domain!: Domain;

  @ManyToMany(() => Topic, { onDelete: 'CASCADE' })
  @JoinTable({ name: 'offer_topics' })
  topics!: Topic[];

  @OneToMany(() => Application, (application) => application.offer)
  applications!: Application[];

  @VirtualColumn({
    query: (alias) => `
      SELECT COUNT(application.id)
      FROM application
      WHERE application.offerId = ${alias}.id AND application.accepted IS NULL
    `,
    select: false,
  })
  pendingApplicationCount!: number;

}