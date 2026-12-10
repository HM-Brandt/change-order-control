/** Grid columns of the `row` variant; ReportList uses them for its header too (D12). */
export const reportSummaryColumns = 'minmax(140px, 1.3fr) 100px 90px 110px 120px 150px 90px';

/** The `row` columns with a leading `auto` column for the selection checkbox (`selectSlot`). */
export const reportSummaryColumnsSelectable = `auto ${reportSummaryColumns}`;
