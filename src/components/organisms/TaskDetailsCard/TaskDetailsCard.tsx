import { useId, type ReactNode } from 'react';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { LabeledValue } from '@/components/molecules';
import { en } from '@/i18n/en';
import type { ChangeOrderTask } from '@/types';

export interface TaskDetailsCardProps {
  task: ChangeOrderTask;
}

/** `null`, `''` and only spaces count as empty, so "null" never reaches the screen. */
function hasText(value: string | null): value is string {
  return value !== null && value.trim() !== '';
}

interface ResourceColumn {
  label: string;
  numeric?: boolean;
}

interface ResourceSectionProps {
  /** Section name: the first column header, or the comment's label when there are no rows. */
  label: string;
  columns: ResourceColumn[];
  rows: { key: number; cells: ReactNode[] }[];
  comments: string | null;
}

function ResourceSection({ label, columns, rows, comments }: ResourceSectionProps) {
  const hasRows = rows.length > 0;
  const commentText = hasText(comments) ? comments : null;
  return (
    <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 1, overflow: 'hidden' }}>
      {hasRows && (
        <Table
          size="small"
          aria-label={label}
          sx={{ '& tbody tr:last-of-type td': { borderBottom: 0 } }}
        >
          <TableHead>
            <TableRow>
              {columns.map((column) => (
                <TableCell key={column.label} align={column.numeric ? 'right' : 'left'}>
                  {column.label}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.key}>
                {row.cells.map((cell, index) => (
                  <TableCell
                    key={columns[index].label}
                    align={columns[index].numeric ? 'right' : 'left'}
                  >
                    {cell}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {commentText && (
        <Box
          component="dl"
          sx={[{ m: 0, px: 2, py: 1.5 }, hasRows && { borderTop: 1, borderColor: 'divider' }]}
        >
          <LabeledValue label={hasRows ? en.detail.task.comments : label}>
            {commentText}
          </LabeledValue>
        </Box>
      )}
    </Box>
  );
}

/** A task of the change order, read only: crew, hours, resources and comments. */
export function TaskDetailsCard({ task }: TaskDetailsCardProps) {
  const titleId = useId();
  const t = en.detail.task;

  const sections: ResourceSectionProps[] = [
    {
      label: t.equipment,
      columns: [{ label: t.equipment }, { label: t.quantity, numeric: true }],
      rows: task.equipments.map((item) => ({
        key: item.id,
        cells: [item.equipmentName, item.quantity],
      })),
      comments: task.equipmentComments,
    },
    {
      label: t.tools,
      columns: [{ label: t.tools }, { label: t.quantity, numeric: true }],
      rows: task.tools.map((item) => ({ key: item.id, cells: [item.toolName, item.quantity] })),
      comments: task.toolComments,
    },
    {
      label: t.dumpsters,
      columns: [{ label: t.dumpsters }, { label: t.size }, { label: t.quantity, numeric: true }],
      rows: task.dumpsters.map((item) => ({
        key: item.id,
        cells: [item.materialType, item.dumpsterSize, item.quantity],
      })),
      comments: task.dumpsterComments,
    },
  ].filter((section) => section.rows.length > 0 || hasText(section.comments));

  return (
    <Paper component="article" aria-labelledby={titleId} sx={{ p: { xs: 2, md: 3 } }}>
      <Typography id={titleId} component="h3" variant="h4" sx={{ overflowWrap: 'anywhere' }}>
        {task.taskName}
      </Typography>
      {hasText(task.taskDescription) && (
        <Typography variant="body1" sx={{ mt: 1, maxWidth: '72ch', overflowWrap: 'anywhere' }}>
          {task.taskDescription}
        </Typography>
      )}
      <Box
        component="dl"
        sx={{
          m: 0,
          mt: 2,
          display: 'grid',
          gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
          gap: 2,
        }}
      >
        <LabeledValue label={t.foreman}>{task.foreman}</LabeledValue>
        <LabeledValue label={t.labor}>{task.labor}</LabeledValue>
        <LabeledValue label={t.other}>{task.other}</LabeledValue>
        <LabeledValue label={t.totalHours}>{task.totalHours}</LabeledValue>
      </Box>
      {sections.length > 0 && (
        <Box
          sx={{
            mt: 2.5,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
            gap: 2,
            alignItems: 'start',
          }}
        >
          {sections.map((section) => (
            <ResourceSection key={section.label} {...section} />
          ))}
        </Box>
      )}
      {hasText(task.comments) && (
        <Box component="dl" sx={{ m: 0, mt: 2.5 }}>
          <LabeledValue label={t.comments}>
            <Box component="span" sx={{ display: 'block', maxWidth: '72ch' }}>
              {task.comments}
            </Box>
          </LabeledValue>
        </Box>
      )}
    </Paper>
  );
}
