import { changeOrder20, changeOrders } from '@/mocks/fixtures/changeOrders';
import { manager15 } from '@/mocks/fixtures/employees';
import { job2408 } from '@/mocks/fixtures/jobs';
import type { ChangeOrderResponseDTO, ChangeOrderTask } from '@/types';

// Component tests use the real fixtures (D14), but organisms may not import src/mocks (D15):
// their tests go through here, the same way renderWithTheme brings in the app theme.

export { changeOrder20, job2408, manager15 };

/** A real change order of the fixture; throws if the fixture changed. */
export function fixtureChangeOrder(changeOrderId: number): ChangeOrderResponseDTO {
  const order = changeOrders.find((item) => item.id === changeOrderId);
  if (!order) throw new Error(`Fixture change order ${changeOrderId} not found`);
  return order;
}

/** A task of a real change order of the fixture; throws if the fixture changed. */
export function fixtureTask(changeOrderId: number, taskId: number): ChangeOrderTask {
  const task = fixtureChangeOrder(changeOrderId).tasks.find((item) => item.id === taskId);
  if (!task) throw new Error(`Fixture task ${taskId} of change order ${changeOrderId} not found`);
  return task;
}
