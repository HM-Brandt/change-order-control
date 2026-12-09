// Text fields are nullable: the full gateway catalog has not been observed yet.
export interface Job {
  jobsId: number;
  number: string | null;
  type: string | null;
  name: string | null;
  address: string | null;
  contractor: string | null;
  contact: string | null;
  status: string | null;
  user: string | null;
}
