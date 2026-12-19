import { Column } from "typeorm";

/** Same shape as the FMI Identity place of birth. `country` is an ISO 3166-1 alpha-2 code. */
export class PlaceOfBirth {

  @Column({ type: 'varchar', length: 128, nullable: true })
  country!: string | null;

  @Column({ type: 'varchar', length: 128, nullable: true })
  region!: string | null;

  @Column({ type: 'varchar', length: 128, nullable: true })
  locality!: string | null;

}
