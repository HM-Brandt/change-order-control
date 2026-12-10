import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import {
  AppHeader,
  ChangeOrderHeader,
  CostActionsBar,
  ReportList,
  SignatureList,
  TaskDetailsCard,
} from '@/components/organisms';
import { catalogText } from '../text';
import type { CatalogEntry } from '../types';
import {
  CostAdjustmentEditorDemo,
  DevLoginFormDemo,
  JobAccordionListDemo,
  ReportListRetryDemo,
  ReportListSelectionDemo,
  TaskCostEditorDemo,
} from './organismDemos';
import {
  changeOrder20,
  demoReports,
  demoSignatures,
  fixtureTasks,
  savedLines,
} from './organismData';

const { states, dummy } = catalogText.organisms;

const noop = () => {};

// Organisms pick `row` or `card` from the window width, but the catalog column is narrower than
// the page. This keeps a wide `row` layout scrolling inside its state instead of widening the page.
const fit = (node: ReactNode) => (
  <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)' }}>
    <Box sx={{ overflowX: 'auto', position: 'relative' }}>{node}</Box>
  </Box>
);

const headerActions = <Chip size="small" variant="outlined" label={dummy.mockCosts} />;

export const entries: CatalogEntry[] = [
  {
    name: 'AppHeader',
    states: [
      { label: states.default, render: () => <AppHeader /> },
      {
        label: states.withUser,
        render: () => <AppHeader userName={dummy.userName} onSignOut={noop} />,
      },
      {
        label: states.withActionsAndUser,
        render: () => (
          <AppHeader actions={headerActions} userName={dummy.userName} onSignOut={noop} />
        ),
      },
    ],
  },
  {
    name: 'DevLoginForm',
    states: [
      { label: states.emptyInteractive, render: () => <DevLoginFormDemo /> },
      { label: states.withError, render: () => <DevLoginFormDemo error={dummy.loginError} /> },
      { label: states.submitting, render: () => <DevLoginFormDemo submitting /> },
    ],
  },
  {
    name: 'JobAccordionList',
    states: [{ label: states.interactive, render: () => fit(<JobAccordionListDemo />) }],
  },
  {
    name: 'ReportList',
    states: [
      {
        label: states.success,
        render: () => fit(<ReportList status="success" reports={demoReports} />),
      },
      { label: states.loading, render: () => <ReportList status="loading" /> },
      { label: states.errorWithRetry, render: () => fit(<ReportListRetryDemo />) },
      { label: states.empty, render: () => <ReportList status="success" reports={[]} /> },
      {
        label: states.withSelection,
        render: () => fit(<ReportListSelectionDemo initialIds={[20, 19]} />),
      },
      {
        label: states.selectionOverLimit,
        render: () => fit(<ReportListSelectionDemo initialIds={[20, 19]} maxSelection={1} />),
      },
    ],
  },
  {
    name: 'ChangeOrderHeader',
    states: [
      {
        label: states.changeOrder20,
        render: () => (
          <ChangeOrderHeader
            changeOrderId={changeOrder20.id}
            orderNumber={changeOrder20.orderNumber}
            status={changeOrder20.orderStatus}
            jobId={changeOrder20.jobId}
            job={dummy.job}
            managerName={dummy.managerName}
            orderDate={changeOrder20.orderDate}
            createdBy={changeOrder20.createdBy}
            createdAt={changeOrder20.createdAt}
            amount={changeOrder20.amount}
          />
        ),
      },
      {
        label: states.unknownJobAndManager,
        render: () => (
          <ChangeOrderHeader
            changeOrderId={changeOrder20.id}
            orderNumber={changeOrder20.orderNumber}
            status={changeOrder20.orderStatus}
            jobId={changeOrder20.jobId}
            job={null}
            managerName={dummy.unknownManager}
            managerUnknown
            orderDate={changeOrder20.orderDate}
            createdBy={dummy.createdBy}
            createdAt={changeOrder20.createdAt}
            amount={dummy.amount}
          />
        ),
      },
    ],
  },
  {
    name: 'TaskDetailsCard',
    states: [
      { label: states.task19, render: () => <TaskDetailsCard task={fixtureTasks.task19} /> },
      { label: states.task21, render: () => <TaskDetailsCard task={fixtureTasks.task21} /> },
      { label: states.complete, render: () => <TaskDetailsCard task={fixtureTasks.complete} /> },
      { label: states.emptyTask, render: () => <TaskDetailsCard task={fixtureTasks.empty} /> },
    ],
  },
  {
    name: 'SignatureList',
    states: [
      { label: states.withSignatures, render: () => <SignatureList signatures={demoSignatures} /> },
      { label: states.empty, render: () => <SignatureList signatures={[]} /> },
    ],
  },
  {
    name: 'TaskCostEditor',
    states: [
      { label: states.editable, render: () => fit(<TaskCostEditorDemo lines={savedLines} />) },
      { label: states.noLines, render: () => fit(<TaskCostEditorDemo />) },
      {
        label: states.readOnly,
        render: () => fit(<TaskCostEditorDemo lines={savedLines} readOnly />),
      },
    ],
  },
  {
    name: 'CostAdjustmentEditor',
    states: [
      {
        label: states.withAdjustment,
        render: () =>
          fit(
            <CostAdjustmentEditorDemo
              lines={savedLines}
              adjustmentPercent="5"
              adjustmentLabel={dummy.adjustmentLabel}
            />,
          ),
      },
      {
        label: states.noAdjustment,
        render: () => fit(<CostAdjustmentEditorDemo lines={savedLines} />),
      },
      {
        label: states.readOnly,
        render: () =>
          fit(
            <CostAdjustmentEditorDemo
              lines={savedLines}
              adjustmentPercent="5"
              adjustmentLabel={dummy.adjustmentLabel}
              readOnly
            />,
          ),
      },
    ],
  },
  {
    name: 'CostActionsBar',
    states: [
      {
        label: states.noChanges,
        render: () => (
          <CostActionsBar total={dummy.amount} dirty={false} onSave={noop} onDiscard={noop} />
        ),
      },
      {
        label: states.withChanges,
        render: () => <CostActionsBar total={dummy.amount} dirty onSave={noop} onDiscard={noop} />,
      },
      {
        label: states.saving,
        render: () => (
          <CostActionsBar total={dummy.amount} dirty saving onSave={noop} onDiscard={noop} />
        ),
      },
      {
        label: states.readOnly,
        render: () => (
          <CostActionsBar
            total={dummy.amount}
            dirty={false}
            readOnly
            onSave={noop}
            onDiscard={noop}
          />
        ),
      },
    ],
  },
];
