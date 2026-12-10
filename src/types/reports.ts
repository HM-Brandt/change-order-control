/**
 * One change order to print (D16). job-management does not store the job or employee data, so the
 * front sends them; a missing field is left out of the PDF.
 */
export interface PdfReportItem {
  changeOrderId: number;
  /** At most 50 characters. */
  jobNumber?: string;
  /** At most 150 characters. */
  jobName?: string;
  /** At most 150 characters. */
  employeeName?: string;
}
