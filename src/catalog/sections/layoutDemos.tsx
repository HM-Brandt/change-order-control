import { useState, type ReactNode } from 'react';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { AppLayout, CenteredLayout, DetailLayout, ListLayout } from '@/components/layouts';
import { StateMessage, SearchField } from '@/components/molecules';
import {
  ChangeOrderHeader,
  CostActionsBar,
  SignatureList,
  TaskDetailsCard,
} from '@/components/organisms';
import { DevLoginForm } from '@/components/organisms/DevLoginForm';
import { catalogText } from '../text';
import { JobAccordionListDemo } from './organismDemos';
import { changeOrder20, demoSignatures, fixtureTasks } from './organismData';

const { dummy } = catalogText.layouts;
const organismDummy = catalogText.organisms.dummy;

const noop = () => {};

/**
 * A frame with its own scroll: the sticky header of AppLayout and the sticky footer of
 * DetailLayout stick to it, the way they stick to the window in the app.
 */
function ScrollFrame({ children }: { children: ReactNode }) {
  return (
    <Box
      sx={{
        height: 560,
        overflow: 'auto',
        border: 1,
        borderColor: 'divider',
        bgcolor: 'background.default',
      }}
    >
      {children}
    </Box>
  );
}

/**
 * A column flex frame of fixed height, like the `main` that CenteredLayout fills in the app; its
 * side padding stands in for the Container gutters.
 */
function CenteredFrame({ children }: { children: ReactNode }) {
  return (
    <Box
      sx={{
        height: 480,
        display: 'flex',
        flexDirection: 'column',
        px: 2,
        border: 1,
        borderColor: 'divider',
        bgcolor: 'background.default',
      }}
    >
      {children}
    </Box>
  );
}

export function ListLayoutDemo() {
  const [search, setSearch] = useState('');
  return (
    <ListLayout
      toolbar={
        <>
          {/* h2: the catalog already has the page's h1. */}
          <Typography variant="h1" component="h2">
            {dummy.listTitle}
          </Typography>
          <Box sx={{ width: { xs: '100%', sm: 320 } }}>
            <SearchField
              label={dummy.searchLabel}
              placeholder={dummy.searchPlaceholder}
              value={search}
              onChange={setSearch}
            />
          </Box>
        </>
      }
      content={<JobAccordionListDemo />}
    />
  );
}

export function AppLayoutDemo() {
  return (
    <ScrollFrame>
      <AppLayout headerActions={<Chip size="small" variant="outlined" label={dummy.mockCosts} />}>
        <ListLayoutDemo />
      </AppLayout>
    </ScrollFrame>
  );
}

export function DetailLayoutDemo({ withFooter }: { withFooter: boolean }) {
  return (
    <ScrollFrame>
      {/* The padding goes inside the frame so the footer sticks to the frame's bottom edge. */}
      <Box sx={{ p: 2 }}>
        <DetailLayout
          back={<Link href="#layouts">{dummy.backToJobs}</Link>}
          header={
            <ChangeOrderHeader
              changeOrderId={changeOrder20.id}
              orderNumber={changeOrder20.orderNumber}
              status={changeOrder20.orderStatus}
              jobId={changeOrder20.jobId}
              job={organismDummy.job}
              managerName={organismDummy.managerName}
              orderDate={changeOrder20.orderDate}
              createdBy={changeOrder20.createdBy}
              createdAt={changeOrder20.createdAt}
              amount={changeOrder20.amount}
            />
          }
          sections={
            <>
              <TaskDetailsCard task={fixtureTasks.task19} />
              <TaskDetailsCard task={fixtureTasks.task21} />
              <SignatureList signatures={demoSignatures} />
            </>
          }
          footer={
            withFooter ? (
              <CostActionsBar total={organismDummy.amount} dirty onSave={noop} onDiscard={noop} />
            ) : undefined
          }
        />
      </Box>
    </ScrollFrame>
  );
}

export function CenteredLayoutLoginDemo() {
  return (
    <CenteredFrame>
      <CenteredLayout>
        <DevLoginForm onSubmit={noop} />
      </CenteredLayout>
    </CenteredFrame>
  );
}

export function CenteredLayoutNotFoundDemo() {
  return (
    <CenteredFrame>
      <CenteredLayout>
        <StateMessage
          tone="error"
          title={dummy.notFoundTitle}
          description={dummy.notFoundHint}
          actionLabel={dummy.backToJobs}
          onAction={noop}
        />
      </CenteredLayout>
    </CenteredFrame>
  );
}
