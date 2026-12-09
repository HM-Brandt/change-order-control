import type { Job } from '@/types';

// Gateway /api/v1/jobs shape, from the sample Carlos shared; names, addresses and contacts are fictitious.
// Covers jobId 7 from changeOrders.ts. jobId 8 (Change Order 7) is deliberately missing:
// it is the "Unknown job" case of the list (group 4, spec change-order-browsing).
export const jobs = [
  {
    jobsId: 1,
    number: '2402',
    type: 'Interior',
    name: 'Maple Street Offices',
    address: '100 Maple St, Springfield, IL 62701',
    contractor: 'Acme Builders',
    contact: 'Pat Jordan',
    status: 'Done',
    user: 'manager@example.com',
  },
  {
    jobsId: 7,
    number: '2408',
    type: 'Exterior',
    name: 'Riverside Warehouse',
    address: '742 River Rd, Springfield, IL 62702',
    contractor: 'Summit Construction',
    contact: 'Robin Hale',
    status: 'In Progress',
    user: 'manager@example.com',
  },
  {
    jobsId: 12,
    number: '2415',
    type: 'Interior',
    name: 'Oak Plaza Retail',
    address: null,
    contractor: 'Northline Contractors',
    contact: null,
    status: 'Active',
    user: 'SYSTEM',
  },
] satisfies Job[];

/** Job 7, number "2408": the job of Change Order 20 and of the spec scenarios. */
export const job2408 = jobs[1];
