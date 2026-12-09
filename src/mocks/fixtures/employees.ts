import type { Employee } from '@/types';

// Gateway /api/v1/employee shape, from the sample Carlos shared; names are fictitious.
// Covers every employeeId in changeOrders.ts: 1, 7, 9, 11, 15, 31 and 41.
// Employee 41 is "Terminated" and still manages orders 13, 14 and 21 (spec: the name still shows).
export const employees = [
  {
    employeesId: 1,
    legalName: 'Chris Walker',
    employeeNumber: 'H1',
    firstName: 'Chris',
    lastName: 'Walker',
    status: 'Active',
    title: 'Supervisor',
    user: 'SYSTEM',
  },
  {
    employeesId: 7,
    legalName: 'Dana Holt',
    employeeNumber: 'H7',
    firstName: 'Dana',
    lastName: 'Holt',
    status: 'Active',
    title: 'Foreman',
    user: 'SYSTEM',
  },
  {
    employeesId: 9,
    legalName: 'Elliot Banks',
    employeeNumber: 'H9',
    firstName: 'Elliot',
    lastName: 'Banks',
    status: 'Active',
    title: 'Project Manager',
    user: 'SYSTEM',
  },
  {
    employeesId: 11,
    legalName: 'Frankie Moss',
    employeeNumber: 'H11',
    firstName: 'Frankie',
    lastName: 'Moss',
    status: 'Active',
    title: 'Supervisor',
    user: 'SYSTEM',
  },
  {
    employeesId: 15,
    legalName: 'Glen Harper',
    employeeNumber: 'H15',
    firstName: 'Glen',
    lastName: 'Harper',
    status: 'Active',
    title: 'Project Manager',
    user: 'SYSTEM',
  },
  {
    employeesId: 31,
    legalName: 'Harley Stone',
    employeeNumber: 'H31',
    firstName: 'Harley',
    lastName: 'Stone',
    status: 'Active',
    title: 'Superintendent',
    user: 'SYSTEM',
  },
  {
    employeesId: 41,
    legalName: 'Indy Vaughn',
    employeeNumber: 'H41',
    firstName: 'Indy',
    lastName: 'Vaughn',
    status: 'Terminated',
    title: 'Supervisor',
    user: 'SYSTEM',
  },
] satisfies Employee[];

/** Employee 15: manager of Change Order 20. */
export const manager15 = employees[4];

/** Employee 41: "Terminated", manager of orders 13, 14 and 21. */
export const terminatedEmployee = employees[6];
