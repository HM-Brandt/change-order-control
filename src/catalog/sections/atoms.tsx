import type { ReactNode } from 'react';
import Close from '@mui/icons-material/Close';
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import {
  BrandLogo,
  CategoryText,
  CountBadge,
  DateText,
  IconActionButton,
  LoadingIndicator,
  MaskedText,
  MoneyText,
  PendingMark,
  StatusChip,
} from '@/components/atoms';
import { COST_CATEGORIES } from '@/types';
import { catalogText } from '../text';
import type { CatalogEntry } from '../types';
import { CategorySelectDemo, DecimalInputDemo, TextInputDemo } from './atomDemos';

const { states, dummy } = catalogText.atoms;

// Inputs get a fixed width so they look like they do inside a form row.
const field = (node: ReactNode) => <Box sx={{ maxWidth: 360 }}>{node}</Box>;

export const entries: CatalogEntry[] = [
  {
    name: 'BrandLogo',
    states: [{ label: states.brandLogo, render: () => <BrandLogo /> }],
  },
  {
    name: 'DateText',
    states: [
      { label: states.date, render: () => <DateText value={dummy.date} /> },
      { label: states.dateTime, render: () => <DateText value={dummy.dateTime} /> },
      { label: states.nullValue, render: () => <DateText value={null} /> },
    ],
  },
  {
    name: 'MoneyText',
    states: [
      { label: states.amount, render: () => <MoneyText value={2782} /> },
      { label: states.decimalString, render: () => <MoneyText value="149.99" /> },
      { label: states.zero, render: () => <MoneyText value={0} /> },
      { label: states.nullValue, render: () => <MoneyText value={null} /> },
      { label: states.strong, render: () => <MoneyText value={2782} variant="h4" strong /> },
    ],
  },
  {
    name: 'CategoryText',
    states: [
      {
        label: states.allCategories,
        render: () => (
          <Stack spacing={0.5}>
            {COST_CATEGORIES.map((category) => (
              <CategoryText key={category} category={category} />
            ))}
          </Stack>
        ),
      },
    ],
  },
  {
    name: 'StatusChip',
    states: [
      { label: states.finalized, render: () => <StatusChip status="FINALIZED" /> },
      { label: states.draft, render: () => <StatusChip status="DRAFT" /> },
      { label: states.unknownStatus, render: () => <StatusChip status={dummy.unknownStatus} /> },
    ],
  },
  {
    name: 'MaskedText',
    states: [
      {
        label: states.hidden,
        render: () => <MaskedText value={dummy.maskedValue} revealed={false} />,
      },
      { label: states.revealed, render: () => <MaskedText value={dummy.maskedValue} revealed /> },
    ],
  },
  {
    name: 'TextInput',
    states: [
      {
        label: states.withLabel,
        render: () =>
          field(
            <TextInputDemo label={dummy.descriptionLabel} initialValue={dummy.descriptionValue} />,
          ),
      },
      {
        label: states.hiddenLabel,
        render: () =>
          field(
            <TextInputDemo
              label={dummy.searchLabel}
              hideLabel
              type="search"
              placeholder={dummy.searchPlaceholder}
            />,
          ),
      },
      {
        label: states.withError,
        render: () =>
          field(<TextInputDemo label={dummy.usernameLabel} error={dummy.usernameError} required />),
      },
      {
        label: states.disabled,
        render: () =>
          field(
            <TextInputDemo
              label={dummy.descriptionLabel}
              initialValue={dummy.descriptionValue}
              disabled
            />,
          ),
      },
      {
        label: states.password,
        render: () =>
          field(
            <TextInputDemo
              label={dummy.passwordLabel}
              type="password"
              autoComplete="current-password"
            />,
          ),
      },
    ],
  },
  {
    name: 'DecimalInput',
    states: [
      {
        label: states.empty,
        render: () => field(<DecimalInputDemo label={dummy.quantityLabel} />),
      },
      {
        label: states.withValue,
        render: () =>
          field(<DecimalInputDemo label={dummy.rateLabel} initialValue={dummy.rateValue} />),
      },
      {
        label: states.withError,
        render: () =>
          field(
            <DecimalInputDemo
              label={dummy.quantityLabel}
              initialValue="abc"
              error={dummy.decimalError}
            />,
          ),
      },
      {
        label: states.withAdornment,
        render: () =>
          field(
            <DecimalInputDemo
              label={dummy.rateLabel}
              initialValue={dummy.rateValue}
              startAdornment={dummy.dollar}
            />,
          ),
      },
    ],
  },
  {
    name: 'SelectInput',
    states: [
      {
        label: states.noValue,
        render: () =>
          field(
            <CategorySelectDemo
              label={dummy.categoryLabel}
              placeholder={dummy.categoryPlaceholder}
            />,
          ),
      },
      {
        label: states.withValue,
        render: () =>
          field(<CategorySelectDemo label={dummy.categoryLabel} initialValue="EQUIPMENT" />),
      },
      {
        label: states.withError,
        render: () =>
          field(
            <CategorySelectDemo
              label={dummy.categoryLabel}
              placeholder={dummy.categoryPlaceholder}
              error={dummy.categoryError}
            />,
          ),
      },
    ],
  },
  {
    name: 'IconActionButton',
    states: [
      {
        label: states.copy,
        render: () => (
          <IconActionButton label={dummy.copyId} icon={<ContentCopyOutlined fontSize="small" />} />
        ),
      },
      {
        label: states.show,
        render: () => (
          <IconActionButton label={dummy.showId} icon={<VisibilityOutlined fontSize="small" />} />
        ),
      },
      {
        label: states.clear,
        render: () => (
          <IconActionButton
            label={dummy.clearSearch}
            icon={<Close fontSize="small" />}
            size="small"
          />
        ),
      },
      {
        label: states.remove,
        render: () => (
          <IconActionButton
            label={dummy.deleteLine}
            icon={<DeleteOutlined fontSize="small" />}
            color="error"
          />
        ),
      },
      {
        label: states.disabled,
        render: () => (
          <IconActionButton
            label={dummy.copyId}
            icon={<ContentCopyOutlined fontSize="small" />}
            disabled
          />
        ),
      },
    ],
  },
  {
    name: 'CountBadge',
    states: [
      { label: states.pending, render: () => <CountBadge count={2} label={dummy.pendingLabel} /> },
      {
        label: states.zeroWithLabel,
        render: () => (
          <CountBadge count={0} label={dummy.pendingLabel} zeroLabel={dummy.zeroLabel} />
        ),
      },
      {
        label: states.zeroWithoutLabel,
        render: () => <CountBadge count={0} label={dummy.pendingLabel} />,
      },
    ],
  },
  {
    name: 'PendingMark',
    states: [
      { label: states.pending, render: () => <PendingMark label={dummy.pendingMark} /> },
      {
        label: states.unsavedChanges,
        render: () => <PendingMark label={dummy.unsavedChanges} />,
      },
    ],
  },
  {
    name: 'LoadingIndicator',
    states: [
      { label: states.small, render: () => <LoadingIndicator size="small" /> },
      { label: states.medium, render: () => <LoadingIndicator /> },
      {
        label: states.withVisibleLabel,
        render: () => <LoadingIndicator size="small" label={dummy.loadingReports} showLabel />,
      },
    ],
  },
];
