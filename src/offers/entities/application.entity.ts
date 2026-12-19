import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { Offer } from "./offer.entity";
import { Enrollment } from "../../users/entities/enrollment.entity";

@Entity()
export class Application {

  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  title!: string;

  @Column({ type: 'varchar', length: 1024 })
  description!: string;

  @Column({ nullable: true })
  usedTechnologies!: string;

  @Column({ nullable: true })
  accepted!: boolean;

  @Column('int')
  offerId!: number;

  @ManyToOne(() => Offer, (offer) => offer.applications, { onDelete: 'CASCADE' })
  offer!: Offer;

  @Column('int')
  enrollmentId!: number;

  @ManyToOne(() => Enrollment, (enrollment) => enrollment.applications, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'enrollmentId' })
  enrollment!: Enrollment;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}