// Marketing work API aliases.
// The backend endpoint /api/sales-work is role-aware now: Marketing Manager sees only Marketing Executives,
// and Marketing Executive sees only their own assigned/submitted work.
export {
  listSalesExecutives as listMarketingExecutives,
  assignSalesPdfWork as assignMarketingPdfWork,
  listMySalesAssignments as listMyMarketingAssignments,
  listManagerSalesAssignments as listManagerMarketingAssignments,
  submitSalesWork as submitMarketingWork,
  listMySalesSubmissions as listMyMarketingSubmissions,
  listManagerSalesSubmissions as listManagerMarketingSubmissions,
  reviewSalesSubmission as reviewMarketingSubmission,
  getTeamExecutiveDetails as getMarketingExecutiveDetails,
  getTeamExecutivePerformance as getMarketingExecutivePerformance,
} from './salesWorkApi';
