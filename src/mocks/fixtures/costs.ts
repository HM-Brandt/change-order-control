import type { ChangeOrderCosts, SaveCostsRequest } from '@/types';

// D7 example for Change Order 20. Totals follow round(quantity × (hours ?? 1) × rate, 2) half-up.
// No adjustment (0 %): subtotal and amount are the same.
export const changeOrder20Costs = {
  changeOrderId: 20,
  subtotal: 2782.0,
  adjustmentPercent: 0,
  adjustmentLabel: null,
  adjustmentAmount: 0,
  amount: 2782.0,
  tasks: [
    {
      taskId: 19,
      subtotal: 2022.0,
      lines: [
        // 1 × 6 × 117.00 = 702.00
        {
          id: 5,
          category: 'FOREMAN',
          description: null,
          quantity: 1,
          hours: 6,
          rate: 117.0,
          total: 702.0,
        },
        // 2 × 6 × 85.00 = 1020.00
        {
          id: 6,
          category: 'LABOR',
          description: null,
          quantity: 2,
          hours: 6,
          rate: 85.0,
          total: 1020.0,
        },
        // 1 × (no hours) × 300.00 = 300.00
        {
          id: 7,
          category: 'EQUIPMENT',
          description: 'Backhoe',
          quantity: 1,
          hours: null,
          rate: 300.0,
          total: 300.0,
        },
      ],
    },
    {
      taskId: 21,
      subtotal: 760.0,
      lines: [
        // 1 × 4 × 117.00 = 468.00
        {
          id: 8,
          category: 'FOREMAN',
          description: null,
          quantity: 1,
          hours: 4,
          rate: 117.0,
          total: 468.0,
        },
        // 1 × (no hours) × 292.00 = 292.00
        {
          id: 9,
          category: 'EQUIPMENT',
          description: 'Generator',
          quantity: 1,
          hours: null,
          rate: 292.0,
          total: 292.0,
        },
      ],
    },
  ],
} satisfies ChangeOrderCosts;

// PUT body for Change Order 20: keeps the existing lines and adds a new DUMPSTER line (id null, no hours).
export const saveChangeOrder20Costs = {
  adjustmentPercent: 0,
  adjustmentLabel: null,
  tasks: [
    {
      taskId: 19,
      lines: [
        { id: 5, category: 'FOREMAN', description: null, quantity: 1, hours: 6, rate: 117.0 },
        { id: 6, category: 'LABOR', description: null, quantity: 2, hours: 6, rate: 85.0 },
        {
          id: 7,
          category: 'EQUIPMENT',
          description: 'Backhoe',
          quantity: 1,
          hours: null,
          rate: 300.0,
        },
        {
          id: null,
          category: 'DUMPSTER',
          description: '1/2 load',
          quantity: 1,
          hours: null,
          rate: 300.0,
        },
      ],
    },
    {
      taskId: 21,
      lines: [
        { id: 8, category: 'FOREMAN', description: null, quantity: 1, hours: 4, rate: 117.0 },
        {
          id: 9,
          category: 'EQUIPMENT',
          description: 'Generator',
          quantity: 1,
          hours: null,
          rate: 292.0,
        },
      ],
    },
  ],
} satisfies SaveCostsRequest;
