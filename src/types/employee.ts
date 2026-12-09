export type EmployeeStatus = 'Active' | 'Terminated' | (string & {});

// Text fields are nullable: the full gateway catalog has not been observed yet.
export interface Employee {
  employeesId: number;
  legalName: string | null;
  employeeNumber: string | null;
  firstName: string | null;
  lastName: string | null;
  title: string | null;
  user: string | null;
  status: EmployeeStatus;
}
