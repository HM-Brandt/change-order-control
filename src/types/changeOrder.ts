export type ChangeOrderStatus = 'DRAFT' | 'FINALIZED' | (string & {});
export type SignatureRole = 'CONTRACTOR' | 'SUBCONTRACTOR' | (string & {});

export interface Equipment {
  id: number;
  equipmentName: string;
  quantity: number;
}

export interface Tool {
  id: number;
  toolName: string;
  quantity: number;
}

export interface Dumpster {
  id: number;
  materialType: string;
  dumpsterSize: string;
  quantity: number;
}

export interface Signature {
  id: number;
  signatureRole: SignatureRole;
  filePath: string | null;
  signatureName: string | null;
}

export interface ChangeOrderTask {
  id: number;
  taskName: string;
  taskDescription: string | null;
  foreman: number;
  labor: number;
  other: number;
  totalHours: number;
  comments: string | null;
  equipmentComments: string | null;
  toolComments: string | null;
  dumpsterComments: string | null;
  equipments: Equipment[];
  tools: Tool[];
  dumpsters: Dumpster[];
}

export interface ChangeOrderResponseDTO {
  id: number;
  /** Same value as `Job.jobsId`. */
  jobId: number;
  /** Same value as `Employee.employeesId`. */
  employeeId: number;
  /** `'YYYY-MM-DD'`, no time zone: format it with `formatDate`. */
  orderDate: string;
  orderNumber: number;
  /** Money: operate only through `toBig()`. Includes the adjustment. */
  amount: number;
  /** 0–100; 0 = no adjustment (D7). */
  adjustmentPercent: number;
  adjustmentLabel: string | null;
  orderStatus: ChangeOrderStatus;
  createdBy: string;
  /** `'YYYY-MM-DDTHH:mm:ss'`, no time zone. */
  createdAt: string;
  tasks: ChangeOrderTask[];
  signatures: Signature[];
}

/** D4: summary per job, reduced from `/all` on the client (group 4). */
export interface ChangeOrderJobSummary {
  jobId: number;
  /** Number of change orders of the job (a count, not money). */
  total: number;
  /** `FINALIZED` orders with `amount` 0 (D4 heuristic). */
  uncostedFinalized: number;
}

/** Cost cell of a report in the list (D4 rule). */
export type ReportCost =
  | { state: 'pending' }
  | { state: 'costed'; amount: number }
  | { state: 'none' };
