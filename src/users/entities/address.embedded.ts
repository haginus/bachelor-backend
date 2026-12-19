import { Column } from "typeorm";

/** Same shape as the FMI Identity address. `country` is an ISO 3166-1 alpha-2 code. */
export class Address {

  @Column({ type: 'varchar', length: 128, nullable: true })
  country!: string | null;

  @Column({ type: 'varchar', length: 128, nullable: true })
  region!: string | null;

  @Column({ type: 'varchar', length: 128, nullable: true })
  locality!: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  street!: string | null;

  @Column({ type: 'varchar', length: 32, nullable: true })
  number!: string | null;

  @Column({ type: 'varchar', length: 32, nullable: true })
  building!: string | null;

  @Column({ type: 'varchar', length: 32, nullable: true })
  stair!: string | null;

  @Column({ type: 'varchar', length: 32, nullable: true })
  floor!: string | null;

  @Column({ type: 'varchar', length: 32, nullable: true })
  apartment!: string | null;

}
