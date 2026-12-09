import type { ReactNode } from 'react';
import { act, screen, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { FormProvider, useForm, type UseFormReturn } from 'react-hook-form';
import { afterEach, describe, expect, it } from 'vitest';
import {
  emptyCostLine,
  TaskCostEditor,
  type CostFormLine,
  type CostFormValues,
} from '@/components/organisms';
import { mockMatchMedia } from '@/test/mockMatchMedia';
import { renderWithTheme } from '@/test/renderWithTheme';

// Spec change-order-costing: FOREMAN 1 × 6 × 117 = $702.00 and LABOR 2 × 6 × 85 = $1,020.00.
const savedLines: CostFormLine[] = [
  {
    lineId: 5,
    category: 'FOREMAN',
    description: 'Night shift lead',
    quantity: '1',
    hours: '6',
    rate: '117',
  },
  {
    lineId: 6,
    category: 'LABOR',
    description: 'Concrete crew',
    quantity: '2',
    hours: '6',
    rate: '85',
  },
];

interface FormHarnessProps {
  tasks: CostFormValues['tasks'];
  children: ReactNode;
  onReady?: (methods: UseFormReturn<CostFormValues>) => void;
}

/** The test FormProvider: a form of its own, as the detail page will have (11.1). */
function FormHarness({ tasks, children, onReady }: FormHarnessProps) {
  const methods = useForm<CostFormValues>({ defaultValues: { tasks } });
  onReady?.(methods);
  return <FormProvider {...methods}>{children}</FormProvider>;
}

function renderEditor(options: { lines?: CostFormLine[]; readOnly?: boolean } = {}): {
  methods: () => UseFormReturn<CostFormValues>;
} {
  let methods: UseFormReturn<CostFormValues> | undefined;
  renderWithTheme(
    <FormHarness
      tasks={[{ taskId: 19, lines: options.lines ?? [] }]}
      onReady={(value) => {
        methods = value;
      }}
    >
      <TaskCostEditor taskIndex={0} taskId={19} taskName="Excavation" readOnly={options.readOnly} />
    </FormHarness>,
  );
  return { methods: () => methods! };
}

const line = (n: number, scope: HTMLElement = document.body) =>
  within(scope).getByRole('group', { name: `Line ${n}` });

/** The amount next to the "Subtotal" label (TotalRow). */
function subtotalOf(scope: HTMLElement = document.body): string {
  const label = within(scope).getByText('Subtotal');
  return label.parentElement?.textContent?.replace('Subtotal', '') ?? '';
}

async function fillLine(
  user: UserEvent,
  group: HTMLElement,
  values: { quantity: string; hours: string; rate: string },
) {
  await user.type(within(group).getByRole('textbox', { name: 'Quantity' }), values.quantity);
  await user.type(within(group).getByRole('textbox', { name: 'Hours' }), values.hours);
  await user.type(within(group).getByRole('textbox', { name: 'Rate' }), values.rate);
}

// Every keystroke re-renders the editor (useWatch) inside MUI inputs: in jsdom, with the whole suite
// in parallel, the tests that type full lines can pass the default 5 s.
const TYPING_TIMEOUT = 15_000;

let restoreMatchMedia: (() => void) | undefined;

afterEach(() => {
  restoreMatchMedia?.();
  restoreMatchMedia = undefined;
});

describe.each([
  ['table (1280 px)', 1280],
  ['cards (375 px)', 375],
])('TaskCostEditor (7.4), %s', (_label, width) => {
  it(
    'adding two lines and typing 1×6×117 and 2×6×85 shows $702.00, $1,020.00 and subtotal $1,722.00',
    async () => {
      restoreMatchMedia = mockMatchMedia(width);
      const user = userEvent.setup({ delay: null });
      renderEditor();

      const addLine = screen.getByRole('button', { name: 'Add line' });
      await user.click(addLine);
      await user.click(addLine);

      await fillLine(user, line(1), { quantity: '1', hours: '6', rate: '117' });
      await fillLine(user, line(2), { quantity: '2', hours: '6', rate: '85' });

      expect(within(line(1)).getByText('$702.00')).toBeInTheDocument();
      expect(within(line(2)).getByText('$1,020.00')).toBeInTheDocument();
      expect(subtotalOf()).toBe('$1,722.00');
    },
    TYPING_TIMEOUT,
  );

  it('removing a line updates the subtotal', async () => {
    restoreMatchMedia = mockMatchMedia(width);
    const user = userEvent.setup({ delay: null });
    renderEditor({ lines: savedLines });

    expect(subtotalOf()).toBe('$1,722.00');

    await user.click(within(line(1)).getByRole('button', { name: 'Remove line' }));

    expect(screen.getAllByRole('group')).toHaveLength(1);
    expect(within(line(1)).getByText('$1,020.00')).toBeInTheDocument();
    expect(subtotalOf()).toBe('$1,020.00');
  });

  it('without lines shows the empty text, the "Add line" button and subtotal $0.00', () => {
    restoreMatchMedia = mockMatchMedia(width);
    renderEditor();

    expect(
      screen.getByText('No cost lines yet. Add one for each crew member, machine or dumpster.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add line' })).toBeInTheDocument();
    expect(screen.queryAllByRole('group')).toEqual([]);
    expect(subtotalOf()).toBe('$0.00');
  });

  it('readOnly has no "Add line", no inputs and no "Remove line", and keeps the subtotal', () => {
    restoreMatchMedia = mockMatchMedia(width);
    renderEditor({ lines: savedLines, readOnly: true });

    expect(screen.queryByRole('button', { name: 'Add line' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Remove line' })).toBeNull();
    expect(screen.queryAllByRole('textbox')).toEqual([]);
    expect(screen.queryAllByRole('combobox')).toEqual([]);
    expect(document.querySelectorAll('input, textarea, select')).toHaveLength(0);
    expect(within(line(1)).getByText('$702.00')).toBeInTheDocument();
    expect(within(line(2)).getByText('$1,020.00')).toBeInTheDocument();
    expect(subtotalOf()).toBe('$1,722.00');
  });
});

describe('TaskCostEditor (7.4), form wiring', () => {
  it('is a section named by the task name', () => {
    restoreMatchMedia = mockMatchMedia(1280);
    renderEditor();

    expect(screen.getByRole('region', { name: 'Excavation' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Excavation' })).toBeInTheDocument();
  });

  it('at 1280 px shows one column header row and the lines are rows', () => {
    restoreMatchMedia = mockMatchMedia(1280);
    renderEditor({ lines: savedLines });

    for (const header of ['Category', 'Description', 'Quantity', 'Hours', 'Rate', 'Line total']) {
      expect(screen.getByText(header, { selector: 'span' })).toBeInTheDocument();
    }
    expect(screen.getAllByRole('group').map((group) => group.dataset.variant)).toEqual([
      'row',
      'row',
    ]);
  });

  it('at 375 px the lines are cards, without the header row', () => {
    restoreMatchMedia = mockMatchMedia(375);
    renderEditor({ lines: savedLines });

    // In cards each line labels its own total, so "Line total" appears once per line, not as a header.
    expect(screen.getAllByText('Line total')).toHaveLength(2);
    for (const group of screen.getAllByRole('group')) {
      expect(within(group).getByText('Line total')).toBeInTheDocument();
    }
    expect(screen.getAllByRole('group').map((group) => group.dataset.variant)).toEqual([
      'card',
      'card',
    ]);
  });

  it('shows the saved lines from the form values with subtotal $1,722.00', () => {
    restoreMatchMedia = mockMatchMedia(1280);
    renderEditor({ lines: savedLines });

    expect(within(line(1)).getByRole('textbox', { name: 'Quantity' })).toHaveValue('1');
    expect(within(line(1)).getByRole('textbox', { name: 'Rate' })).toHaveValue('117');
    expect(within(line(2)).getByRole('textbox', { name: 'Quantity' })).toHaveValue('2');
    expect(within(line(2)).getByRole('textbox', { name: 'Rate' })).toHaveValue('85');
    expect(subtotalOf()).toBe('$1,722.00');
  });

  it(
    'keeps the typed text in the form as strings and new lines with lineId null',
    async () => {
      restoreMatchMedia = mockMatchMedia(1280);
      const user = userEvent.setup({ delay: null });
      const { methods } = renderEditor();

      await user.click(screen.getByRole('button', { name: 'Add line' }));
      await fillLine(user, line(1), { quantity: '1', hours: '6', rate: '117.50' });

      expect(methods().getValues('tasks.0.lines')).toEqual([
        { ...emptyCostLine(), quantity: '1', hours: '6', rate: '117.50' },
      ]);
      expect(methods().getValues('tasks.0.lines.0.lineId')).toBeNull();
    },
    TYPING_TIMEOUT,
  );

  it('removing a saved line removes it from the form values', async () => {
    restoreMatchMedia = mockMatchMedia(1280);
    const user = userEvent.setup({ delay: null });
    const { methods } = renderEditor({ lines: savedLines });

    await user.click(within(line(1)).getByRole('button', { name: 'Remove line' }));

    expect(methods().getValues('tasks.0.lines')).toEqual([savedLines[1]]);
  });

  it('shows an error set with setError on tasks.0.lines.0.quantity in that line', () => {
    restoreMatchMedia = mockMatchMedia(1280);
    const { methods } = renderEditor({ lines: savedLines });

    act(() => {
      methods().setError('tasks.0.lines.0.quantity', {
        type: 'manual',
        message: 'Enter a quantity',
      });
    });

    const quantity = within(line(1)).getByRole('textbox', { name: 'Quantity' });
    expect(within(line(1)).getByText('Enter a quantity')).toBeInTheDocument();
    expect(quantity).toHaveAttribute('aria-invalid', 'true');
    expect(within(line(2)).queryByText('Enter a quantity')).toBeNull();
    expect(within(line(2)).getByRole('textbox', { name: 'Quantity' })).not.toHaveAttribute(
      'aria-invalid',
      'true',
    );
  });
});

describe('TaskCostEditor (7.4), two editors in the same form', () => {
  function renderTwoEditors() {
    let methods: UseFormReturn<CostFormValues> | undefined;
    renderWithTheme(
      <FormHarness
        tasks={[
          { taskId: 19, lines: [] },
          { taskId: 21, lines: [savedLines[1]] },
        ]}
        onReady={(value) => {
          methods = value;
        }}
      >
        <TaskCostEditor taskIndex={0} taskId={19} taskName="Excavation" />
        <TaskCostEditor taskIndex={1} taskId={21} taskName="Backfill" />
      </FormHarness>,
    );
    return {
      first: screen.getByRole('region', { name: 'Excavation' }),
      second: screen.getByRole('region', { name: 'Backfill' }),
      methods: () => methods!,
    };
  }

  it(
    'typing in the first editor does not change the second',
    async () => {
      restoreMatchMedia = mockMatchMedia(1280);
      const user = userEvent.setup({ delay: null });
      const { first, second, methods } = renderTwoEditors();

      expect(subtotalOf(second)).toBe('$1,020.00');

      await user.click(within(first).getByRole('button', { name: 'Add line' }));
      await fillLine(user, line(1, first), { quantity: '1', hours: '6', rate: '117' });

      expect(subtotalOf(first)).toBe('$702.00');
      expect(subtotalOf(second)).toBe('$1,020.00');
      expect(within(second).getAllByRole('group')).toHaveLength(1);
      expect(methods().getValues('tasks.1.lines')).toEqual([savedLines[1]]);
    },
    TYPING_TIMEOUT,
  );

  it('adding and removing in the second editor does not change the first', async () => {
    restoreMatchMedia = mockMatchMedia(1280);
    const user = userEvent.setup({ delay: null });
    const { first, second, methods } = renderTwoEditors();

    await user.click(within(second).getByRole('button', { name: 'Add line' }));
    expect(within(second).getAllByRole('group')).toHaveLength(2);
    expect(within(first).queryAllByRole('group')).toEqual([]);

    await user.click(within(line(1, second)).getByRole('button', { name: 'Remove line' }));

    expect(subtotalOf(second)).toBe('$0.00');
    expect(subtotalOf(first)).toBe('$0.00');
    expect(within(first).queryAllByRole('group')).toEqual([]);
    expect(methods().getValues('tasks.0.lines')).toEqual([]);
    expect(methods().getValues('tasks.1.lines')).toEqual([emptyCostLine()]);
  });

  it('each editor keeps its taskId on the section', () => {
    restoreMatchMedia = mockMatchMedia(1280);
    const { first, second } = renderTwoEditors();

    expect(first).toHaveAttribute('data-task-id', '19');
    expect(second).toHaveAttribute('data-task-id', '21');
  });
});

describe('TaskCostEditor (7.4), read only without lines', () => {
  it('shows "No cost lines." and no button', () => {
    restoreMatchMedia = mockMatchMedia(1280);
    renderEditor({ readOnly: true });

    expect(screen.getByText('No cost lines.')).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
    expect(subtotalOf()).toBe('$0.00');
  });
});
