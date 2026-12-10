import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Checkbox from '@mui/material/Checkbox';
import Stack from '@mui/material/Stack';
import {
  ActionAlert,
  CostLineRow,
  IdField,
  JobSummary,
  LabeledValue,
  ReportSummary,
  SignatureItem,
  StateMessage,
  TotalRow,
  UserMenu,
  type CostLineValues,
} from '@/components/molecules';
import { catalogText } from '../text';
import type { CatalogEntry } from '../types';
import { ConfirmDialogDemo, CostLineRowDemo, IdFieldDemo, SearchFieldDemo } from './moleculeDemos';

const { states, dummy } = catalogText.molecules;

const noop = () => {};

// `row` variants are designed for ≥ md, so they scroll here instead of squashing. The
// minmax(0, 1fr) grid keeps the 880px content from widening the catalog page on phones, and
// `position: relative` clips absolutely positioned descendants (MaskedText's hidden label).
const row = (node: ReactNode) => (
  <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)' }}>
    <Box sx={{ overflowX: 'auto', position: 'relative' }}>
      <Box sx={{ minWidth: 880 }}>{node}</Box>
    </Box>
  </Box>
);

// `card` variants are shown at phone width.
const card = (node: ReactNode) => <Box sx={{ maxWidth: 375 }}>{node}</Box>;

const field = (node: ReactNode) => <Box sx={{ maxWidth: 360 }}>{node}</Box>;

const foremanLine: CostLineValues = {
  category: 'FOREMAN',
  description: dummy.lineDescription,
  quantity: '1',
  hours: '6',
  rate: '117',
};

const dumpsterLine: CostLineValues = {
  category: 'DUMPSTER',
  description: '',
  quantity: '1',
  hours: '',
  rate: '300',
};

const invalidLine: CostLineValues = {
  category: '',
  description: '',
  quantity: 'abc',
  hours: '',
  rate: '0',
};

const lineErrors = {
  category: dummy.categoryError,
  quantity: dummy.quantityError,
  rate: dummy.rateError,
};

const idSlot = (value: number) => <IdField value={value} />;

const selectSlot = (checked: boolean, size: 'small' | 'medium') => (
  <Checkbox
    size={size}
    checked={checked}
    onChange={noop}
    slotProps={{ input: { 'aria-label': dummy.selectLabel } }}
  />
);

export const entries: CatalogEntry[] = [
  {
    name: 'SearchField',
    states: [
      {
        label: states.empty,
        render: () =>
          field(
            <SearchFieldDemo label={dummy.searchLabel} placeholder={dummy.searchPlaceholder} />,
          ),
      },
      {
        label: states.withText,
        render: () =>
          field(
            <SearchFieldDemo
              label={dummy.searchLabel}
              placeholder={dummy.searchPlaceholder}
              initialValue={dummy.searchValue}
            />,
          ),
      },
    ],
  },
  {
    name: 'IdField',
    states: [
      {
        label: states.revealableTwo,
        render: () => (
          <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
            <IdField value={dummy.idA} />
            <IdField value={dummy.idB} />
          </Stack>
        ),
      },
      {
        label: states.notRevealable,
        render: () => <IdField value={dummy.idA} revealable={false} />,
      },
      { label: states.copied, render: () => <IdFieldDemo value={dummy.idA} /> },
    ],
  },
  {
    name: 'LabeledValue',
    states: [
      {
        label: states.withValue,
        render: () => (
          <Box component="dl" sx={{ m: 0 }}>
            <LabeledValue label={dummy.manager}>{dummy.managerName}</LabeledValue>
          </Box>
        ),
      },
      {
        label: states.emptyValue,
        render: () => (
          <Box component="dl" sx={{ m: 0 }}>
            <LabeledValue label={dummy.comments}>{null}</LabeledValue>
          </Box>
        ),
      },
      {
        label: states.rowDirection,
        render: () => (
          <Box component="dl" sx={{ m: 0 }}>
            <LabeledValue label={dummy.createdBy} direction="row">
              {dummy.managerName}
            </LabeledValue>
          </Box>
        ),
      },
    ],
  },
  {
    name: 'TotalRow',
    states: [
      {
        label: states.subtotal,
        render: () => <TotalRow label={dummy.subtotal} value={dummy.subtotalValue} />,
      },
      {
        label: states.total,
        render: () => (
          <TotalRow label={dummy.orderTotal} value={dummy.totalValue} emphasis="total" />
        ),
      },
    ],
  },
  {
    name: 'StateMessage',
    states: [
      {
        label: states.errorWithRetry,
        render: () => (
          <StateMessage
            tone="error"
            title={dummy.loadError}
            description={dummy.loadErrorHint}
            onAction={noop}
          />
        ),
      },
      {
        label: states.errorWithoutAction,
        render: () => <StateMessage tone="error" title={dummy.loginError} />,
      },
      {
        label: states.emptyWithAction,
        render: () => (
          <StateMessage
            tone="empty"
            title={dummy.noMatch}
            description={dummy.noMatchHint}
            actionLabel={dummy.clearFilter}
            onAction={noop}
          />
        ),
      },
    ],
  },
  {
    name: 'ActionAlert',
    states: [
      {
        label: states.readOnly,
        render: () => (
          <ActionAlert
            severity="info"
            title={dummy.readOnlyTitle}
            description={dummy.readOnlyHint}
          />
        ),
      },
      {
        label: states.draftFound,
        render: () => (
          <ActionAlert
            severity="warning"
            title={dummy.draftTitle}
            description={dummy.draftHint}
            actions={[
              { label: dummy.discard, onClick: noop },
              { label: dummy.restoreDraft, onClick: noop, primary: true },
            ]}
          />
        ),
      },
    ],
  },
  {
    name: 'ConfirmDialog',
    states: [
      {
        label: states.interactive,
        render: () => (
          <ConfirmDialogDemo
            openLabel={dummy.openDialog}
            title={dummy.leaveTitle}
            message={dummy.leaveMessage}
            confirmLabel={dummy.leaveConfirm}
            cancelLabel={dummy.leaveCancel}
          />
        ),
      },
    ],
  },
  {
    name: 'JobSummary',
    states: [
      {
        label: states.rowPending,
        render: () =>
          row(<JobSummary jobId={2408} job={dummy.job} reportCount={3} pendingCount={2} />),
      },
      {
        label: states.rowAllCosted,
        render: () =>
          row(<JobSummary jobId={2408} job={dummy.job} reportCount={1} pendingCount={0} />),
      },
      {
        label: states.rowUnknown,
        render: () =>
          row(
            <JobSummary jobId={dummy.unknownJobId} job={null} reportCount={1} pendingCount={1} />,
          ),
      },
      {
        label: states.cardPending,
        render: () =>
          card(
            <JobSummary
              jobId={2408}
              job={dummy.job}
              reportCount={3}
              pendingCount={2}
              variant="card"
            />,
          ),
      },
      {
        label: states.cardAllCosted,
        render: () =>
          card(
            <JobSummary
              jobId={2408}
              job={dummy.job}
              reportCount={1}
              pendingCount={0}
              variant="card"
            />,
          ),
      },
      {
        label: states.cardUnknown,
        render: () =>
          card(
            <JobSummary
              jobId={dummy.unknownJobId}
              job={null}
              reportCount={1}
              pendingCount={1}
              variant="card"
            />,
          ),
      },
    ],
  },
  {
    name: 'ReportSummary',
    states: [
      {
        label: states.rowFinalized,
        render: () =>
          row(
            <ReportSummary
              orderNumber={2}
              orderDate={dummy.orderDate}
              managerName={dummy.managerName}
              status="FINALIZED"
              cost={{ state: 'pending' }}
              idSlot={idSlot(dummy.idA)}
              href={dummy.href}
            />,
          ),
      },
      {
        label: states.rowDraft,
        render: () =>
          row(
            <ReportSummary
              orderNumber={3}
              orderDate={dummy.orderDate}
              managerName={dummy.managerName}
              status="DRAFT"
              cost={{ state: 'none' }}
              idSlot={idSlot(dummy.idB)}
              href={dummy.href}
            />,
          ),
      },
      {
        label: states.rowUnknownManager,
        render: () =>
          row(
            <ReportSummary
              orderNumber={1}
              orderDate={dummy.orderDate}
              managerName={dummy.unknownManager}
              managerUnknown
              status="FINALIZED"
              cost={{ state: 'costed', amount: dummy.costAmount }}
              idSlot={idSlot(dummy.idB)}
              href={dummy.href}
            />,
          ),
      },
      {
        label: states.cardFinalized,
        render: () =>
          card(
            <ReportSummary
              orderNumber={2}
              orderDate={dummy.orderDate}
              managerName={dummy.managerName}
              status="FINALIZED"
              cost={{ state: 'pending' }}
              idSlot={idSlot(dummy.idA)}
              href={dummy.href}
              variant="card"
            />,
          ),
      },
      {
        label: states.cardCosted,
        render: () =>
          card(
            <ReportSummary
              orderNumber={4}
              orderDate={dummy.orderDate}
              managerName={dummy.managerName}
              status="FINALIZED"
              cost={{ state: 'costed', amount: dummy.costAmount }}
              idSlot={idSlot(dummy.idA)}
              href={dummy.href}
              variant="card"
            />,
          ),
      },
      {
        label: states.cardUnknownManager,
        render: () =>
          card(
            <ReportSummary
              orderNumber={1}
              orderDate={dummy.orderDate}
              managerName={dummy.unknownManager}
              managerUnknown
              status="DRAFT"
              cost={{ state: 'none' }}
              idSlot={idSlot(dummy.idB)}
              href={dummy.href}
              variant="card"
            />,
          ),
      },
      {
        label: states.rowSelectable,
        render: () =>
          row(
            <ReportSummary
              orderNumber={2}
              orderDate={dummy.orderDate}
              managerName={dummy.managerName}
              status="FINALIZED"
              cost={{ state: 'pending' }}
              idSlot={idSlot(dummy.idA)}
              href={dummy.href}
              selectSlot={selectSlot(true, 'small')}
            />,
          ),
      },
      {
        label: states.cardSelectable,
        render: () =>
          card(
            <ReportSummary
              orderNumber={2}
              orderDate={dummy.orderDate}
              managerName={dummy.managerName}
              status="FINALIZED"
              cost={{ state: 'pending' }}
              idSlot={idSlot(dummy.idA)}
              href={dummy.href}
              variant="card"
              selectSlot={selectSlot(false, 'medium')}
            />,
          ),
      },
    ],
  },
  {
    name: 'SignatureItem',
    states: [
      {
        label: states.rowKnownRole,
        render: () => <SignatureItem role="CONTRACTOR" name={dummy.managerName} />,
      },
      {
        label: states.rowUnknownRole,
        render: () => <SignatureItem role={dummy.unknownRole} name={dummy.signatureName} />,
      },
      {
        label: states.rowNullName,
        render: () => <SignatureItem role="SUBCONTRACTOR" name={null} />,
      },
      {
        label: states.cardKnownRole,
        render: () =>
          card(<SignatureItem role="CONTRACTOR" name={dummy.managerName} variant="card" />),
      },
      {
        label: states.cardUnknownRole,
        render: () =>
          card(
            <SignatureItem role={dummy.unknownRole} name={dummy.signatureName} variant="card" />,
          ),
      },
      {
        label: states.cardNullName,
        render: () => card(<SignatureItem role="SUBCONTRACTOR" name={null} variant="card" />),
      },
    ],
  },
  {
    name: 'CostLineRow',
    states: [
      {
        label: states.rowEditable,
        render: () =>
          row(
            <CostLineRowDemo
              initialValue={foremanLine}
              lineLabel={dummy.line(1)}
              onRemove={noop}
            />,
          ),
      },
      {
        label: states.rowNoHours,
        render: () =>
          row(
            <CostLineRowDemo
              initialValue={dumpsterLine}
              lineLabel={dummy.line(2)}
              onRemove={noop}
            />,
          ),
      },
      {
        label: states.rowErrors,
        render: () =>
          row(
            <CostLineRowDemo
              initialValue={invalidLine}
              errors={lineErrors}
              lineLabel={dummy.line(3)}
              onRemove={noop}
            />,
          ),
      },
      {
        label: states.rowReadOnly,
        render: () => row(<CostLineRow value={foremanLine} readOnly lineLabel={dummy.line(1)} />),
      },
      {
        label: states.rowEmpty,
        render: () => row(<CostLineRowDemo lineLabel={dummy.line(4)} onRemove={noop} />),
      },
      {
        label: states.cardEditable,
        render: () =>
          card(
            <CostLineRowDemo
              initialValue={foremanLine}
              lineLabel={dummy.line(1)}
              onRemove={noop}
              variant="card"
            />,
          ),
      },
      {
        label: states.cardErrors,
        render: () =>
          card(
            <CostLineRowDemo
              initialValue={invalidLine}
              errors={lineErrors}
              lineLabel={dummy.line(3)}
              onRemove={noop}
              variant="card"
            />,
          ),
      },
      {
        label: states.cardReadOnly,
        render: () =>
          card(
            <CostLineRow value={dumpsterLine} readOnly lineLabel={dummy.line(2)} variant="card" />,
          ),
      },
    ],
  },
  {
    name: 'UserMenu',
    states: [
      {
        label: states.userInline,
        render: () => <UserMenu variant="inline" userName={dummy.userEmail} onSignOut={noop} />,
      },
      {
        label: states.userMenu,
        render: () => <UserMenu variant="menu" userName={dummy.userEmail} onSignOut={noop} />,
      },
      {
        label: states.userNoName,
        render: () => <UserMenu variant="inline" userName={null} onSignOut={noop} />,
      },
      {
        label: states.userMenuNoName,
        render: () => <UserMenu variant="menu" userName={null} onSignOut={noop} />,
      },
      {
        label: states.userLongEmail,
        render: () => <UserMenu variant="inline" userName={dummy.longEmail} onSignOut={noop} />,
      },
    ],
  },
];
