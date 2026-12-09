import type { CostFormLine, JobAccordionItem, ReportListItem } from '@/components/organisms';
import { changeOrder20, changeOrders } from '@/mocks/fixtures/changeOrders';
import type { ChangeOrderTask } from '@/types';
import { catalogText } from '../text';

// Dummy data for the Organisms section, shared by organisms.tsx and organismDemos.tsx.

const { dummy } = catalogText.organisms;

export const demoReports: ReportListItem[] = dummy.reports.map((report, index) => ({
  ...report,
  managerName: index === 2 ? dummy.otherManagerName : dummy.managerName,
  href: dummy.href(report.id),
}));

export const unknownManagerReports: ReportListItem[] = [
  { ...demoReports[0], managerName: dummy.unknownManager, managerUnknown: true },
];

export const demoJobs: JobAccordionItem[] = dummy.jobs.map((item) => ({ ...item }));

export const demoSignatures = dummy.signatures.map((signature) => ({ ...signature }));

function findTask(changeOrderId: number, taskId: number): ChangeOrderTask {
  const task = changeOrders
    .find((order) => order.id === changeOrderId)
    ?.tasks.find((item) => item.id === taskId);
  if (!task) throw new Error(`Fixture task ${taskId} of change order ${changeOrderId} not found`);
  return task;
}

export const fixtureTasks = {
  task19: findTask(20, 19),
  task21: findTask(20, 21),
  complete: findTask(12, 11),
  empty: findTask(18, 17),
};

export { changeOrder20 };

/** The saved lines of the plan: 1 × 6 × 117 and 2 × 6 × 85 (subtotal $1,722.00). */
export const savedLines: CostFormLine[] = [
  {
    lineId: 5,
    category: 'FOREMAN',
    description: dummy.foremanDescription,
    quantity: '1',
    hours: '6',
    rate: '117',
  },
  {
    lineId: 6,
    category: 'LABOR',
    description: dummy.laborDescription,
    quantity: '2',
    hours: '6',
    rate: '85',
  },
];
