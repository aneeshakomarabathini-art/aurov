// CRM work API aliases.
// The backend endpoint /api/sales-work is role-aware now: CRM Manager sees only CRM Executives,
// and CRM Executive sees only their own assigned/submitted work.
export {
  listSalesExecutives as listCRMExecutives,
  assignSalesPdfWork as assignCRMPdfWork,
  listMySalesAssignments as listMyCRMAssignments,
  listManagerSalesAssignments as listManagerCRMAssignments,
  submitSalesWork as submitCRMWork,
  listMySalesSubmissions as listMyCRMSubmissions,
  listManagerSalesSubmissions as listManagerCRMSubmissions,
  reviewSalesSubmission as reviewCRMSubmission,
  getTeamExecutiveDetails as getCRMExecutiveDetails,
  getTeamExecutivePerformance as getCRMExecutivePerformance,
} from './salesWorkApi';
