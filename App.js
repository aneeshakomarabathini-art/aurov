import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { navigationRef } from './navigation/rootNavigation';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { AppProvider } from './context/AppContext';
import { installInAppPdfLinkingInterceptor } from './utils/inAppPdfLinkingInterceptor';

import SplashScreen from './screens/SplashScreen.js';
import LoginScreen from './screens/LoginScreen';
import CustomerRegisterScreen from './screens/CustomerRegisterScreen';
import ForgotPasswordScreen from './screens/ForgotPasswordScreen';
import ChangePasswordScreen from './screens/ChangePasswordScreen';

// Customer
import CustomerHomeScreen from './screens/customer/CustomerHomeScreen.js';
import ExploreVenturesScreen, {
  VentureDetailsScreen,
} from './screens/customer/ExploreVenturesScreen';
import LayoutSelectScreen, {
  PlotDetailsScreen,
} from './screens/customer/LayoutPlanFlowScreens';
import ViewUnitsScreen from './screens/customer/ViewUnitsScreen';
import BookSiteVisitScreen from './screens/customer/BookSiteVisitScreen';
import ReservePaymentSummaryScreen, {
  PaymentSuccessScreen,
} from './screens/customer/ReservePaymentSummaryScreen';
import RazorpayCheckoutScreen from './screens/customer/RazorpayCheckoutScreen';
import MyBookingsScreen from './screens/customer/MyBookingsScreen';
import { BookingDetailsScreen, CustomerPaymentBookingsScreen } from './screens/customer/MyBookingsScreen';
import WishlistScreen from './screens/customer/WishlistScreen';
import { WishlistDetailsScreen } from './screens/customer/WishlistScreen';
import CustomerProfileScreen from './screens/customer/CustomerProfileScreen';
import { PersonalDetailsScreen } from './screens/customer/CustomerProfileScreen';
import BookingDocumentsScreen from './screens/customer/BookingDocumentsScreen';
import { SaveDocumentsScreen } from './screens/customer/SavedDocumentsScreen';
import CustomerNotificationScreen from './screens/customer/CustomerNotificationScreen';
import { CustomerNotificationDetailScreen } from './screens/customer/CustomerNotificationScreen';
import SupportScreen from './screens/customer/SupportScreen';
import { CustomerCallSupportScreen } from './screens/customer/SupportScreen';
import { CustomerEmailSupportScreen } from './screens/customer/SupportScreen';
import { CustomerMessageAdminScreen } from './screens/customer/SupportScreen';
import { CustomerFAQDetailScreen } from './screens/customer/SupportScreen';

// Sales Executive
import SEDashboardScreen from './screens/SalesExecutive/SalesExecutive/SEDashboardScreen.js';
import SEAssignedTasksScreen from './screens/SalesExecutive/SalesExecutive/SEAssignedTasksScreen.js';
import SETaskDetailsScreen from './screens/SalesExecutive/SalesExecutive/SETaskDetailsScreen.js';
import SESubmitCompletedWorkScreen from './screens/SalesExecutive/SalesExecutive/SESubmitCompletedWorkScreen.js';
import SESubmissionHistoryScreen from './screens/SalesExecutive/SalesExecutive/SESubmissionHistoryScreen.js';
import SELeaveIssueScreen from './screens/SalesExecutive/SalesExecutive/SELeaveIssueScreen.js';
import SELeaveStatusScreen from './screens/SalesExecutive/SalesExecutive/SELeaveStatusScreen.js';
import SEIssueStatusScreen from './screens/SalesExecutive/SalesExecutive/SEIssueStatusScreen.js';
import SEProfileScreen from './screens/SalesExecutive/SalesExecutive/SEProfileScreen.js';

// Sales Manager
import SMDashboardScreen from './screens/Sales Manager/Sales Manager/SMDashboardscreen.js';
import SMExecutiveListScreen from './screens/Sales Manager/Sales Manager/SMExecutiveListScreen.js';
import SMExecutiveIssuesScreen from './screens/Sales Manager/Sales Manager/SMExecutiveIssuesScreen.js';
import SMExecutiveDetailsScreen from './screens/Sales Manager/Sales Manager/SMExecutiveDetailsScreen.js';
import SMExecutivePerformanceScreen from './screens/Sales Manager/Sales Manager/SMExecutivePerformanceScreen.js';
import SMMonthlyReportToAdminScreen from './screens/Sales Manager/Sales Manager/SMMonthlyReportToAdminScreen.js';
import SMSubmittedWorkReviewScreen from './screens/Sales Manager/Sales Manager/SMSubmittedWorkReviewScreen.js';
import SMAddExecutiveScreen from './screens/Sales Manager/Sales Manager/SMAddExecutiveScreen.js';
import SMAssignPDFWorkScreen from './screens/Sales Manager/Sales Manager/SMAssignPDFWorkScreen.js';
import SMLeaveRequestsScreen from './screens/Sales Manager/Sales Manager/SMLeaveRequestsScreen.js';
import SMAccountSettingsScreen from './screens/Sales Manager/Sales Manager/SMAccountSettingsScreen.js';
import SMNotificationsScreen from './screens/Sales Manager/Sales Manager/SMNotificationsScreen.js';
import SMPersonalDetailsScreen from './screens/Sales Manager/Sales Manager/SMPersonalDetailsScreen.js';
import SMSupportScreen from './screens/Sales Manager/Sales Manager/SMSupportScreen.js';
import SMBookingScreen from './screens/Sales Manager/Sales Manager/SMBookingScreen.js';
import SMVisitScreen from './screens/Sales Manager/Sales Manager/SMVisitScreen.js';
import SMProfileScreen from './screens/Sales Manager/Sales Manager/SMprofilescreen.js';

// Marketing Executive
import MEDashboardScreen from './screens/MarketingExecutive/MEDashboardScreen';
import MEAssignedTasksScreen from './screens/MarketingExecutive/MEAssignedTasksScreen';
import METaskDetailsScreen from './screens/MarketingExecutive/METaskDetailsScreen';
import MESubmitCompletedWorkScreen from './screens/MarketingExecutive/MESubmitCompletedWorkScreen';
import MESubmissionHistoryScreen from './screens/MarketingExecutive/MESubmissionHistoryScreen';
import MELeaveIssueScreen from './screens/MarketingExecutive/MELeaveIssueScreen';
import MELeaveStatusScreen from './screens/MarketingExecutive/MELeaveStatusScreen';
import MEIssueStatusScreen from './screens/MarketingExecutive/MEIssueStatusScreen';
import MEProfileScreen from './screens/MarketingExecutive/MEProfileScreen';

// HR Administration
import HRDashboardScreen from './screens/HRAdministration/HRDashboardScreen';
import HREmployeesScreen from './screens/HRAdministration/HREmployeesScreen';
import HREmployeeDetailsScreen from './screens/HRAdministration/HREmployeeDetailsScreen';
import HRAddEmployeeScreen from './screens/HRAdministration/HRAddEmployeeScreen';
import HRAttendanceScreen from './screens/HRAdministration/HRAttendanceScreen';
import HRAttendanceDetailsScreen from './screens/HRAdministration/HRAttendanceDetailsScreen';
import HRAttendanceCategoryScreen from './screens/HRAdministration/HRAttendanceCategoryScreen';
import HRMonthlyAttendanceScreen from './screens/HRAdministration/HRMonthlyAttendanceScreen';
import HRDailyAttendanceHistoryScreen from './screens/HRAdministration/HRDailyAttendanceHistoryScreen';
import HRLeaveRequestsScreen from './screens/HRAdministration/HRLeaveRequestsScreen';
import HRLeaveDetailsScreen from './screens/HRAdministration/HRLeaveDetailsScreen';
import HRProfileScreen from './screens/HRAdministration/HRProfileScreen';
import HRPersonalDetailsScreen from './screens/HRAdministration/HRPersonalDetailsScreen';
import HRSupportScreen from './screens/HRAdministration/HRSupportScreen';

// Telecaller Executive  ← fixed: was "Telle Caller", path typo fixed too
import TEDashboardScreen from './screens/tellercallerexecutive/TEDashboardScreen.js';
import TEAssignedTasksScreen from './screens/tellercallerexecutive/TEAssignedTasksScreen.js';
import TETaskDetailsScreen from './screens/tellercallerexecutive/TETaskDetailsScreen.js';
import TESubmitCompletedWorkScreen from './screens/tellercallerexecutive/TESubmitCompletedWorkScreen.js';
import TESubmissionHistoryScreen from './screens/tellercallerexecutive/TESubmissionHistoryScreen.js';
import TELeaveIssueScreen from './screens/tellercallerexecutive/TELeaveIssueScreen.js';
import TELeaveStatusScreen from './screens/tellercallerexecutive/TELeaveStatusScreen.js';
import TEIssueStatusScreen from './screens/tellercallerexecutive/TEIssueStatusScreen.js'; // fixed: was './screenS/...'
import TEProfileScreen from './screens/tellercallerexecutive/TEProfileScreen.js';


// Telecaller Manager  ← fixed: now uses the TM* imports that are actually imported
import TMDashboardScreen from './screens/telecallermanager/TMDashboardScreen.js';
import TMProfileScreen from './screens/telecallermanager/TMProfileScreen.js';
import TMAddExecutiveScreen from './screens/telecallermanager/TMAddExecutiveScreen.js';
import TMExecutiveListScreen from './screens/telecallermanager/TMExecutiveListScreen.js';
import TMExecutiveDetailsScreen from './screens/telecallermanager/TMExecutiveDetailsScreen.js';
import TMAssignPDFWorkScreen from './screens/telecallermanager/TMAssignPDFWorkScreen.js';
import TMSubmittedWorkReviewScreen from './screens/telecallermanager/TMSubmittedWorkReviewScreen.js';
import TMExecutivePerformanceScreen from './screens/telecallermanager/TMExecutivePerformanceScreen.js';
import TMLeaveRequestsScreen from './screens/telecallermanager/TMLeaveRequestsScreen.js';
import TMExecutiveIssuesScreen from './screens/telecallermanager/TMExecutiveIssuesScreen.js';
import TMMonthlyReportToAdminScreen from './screens/telecallermanager/TMMonthlyReportToAdminScreen.js';
import TMPersonalDetailsScreen from './screens/telecallermanager/TMPersonalDetailsScreen.js';
import TMAccountSettingsScreen from './screens/telecallermanager/TMAccountSettingsScreen.js';
import TMNotificationsScreen from './screens/telecallermanager/TMNotificationsScreen.js';
import TMSupportScreen from './screens/telecallermanager/TMSupportScreen.js';
import TMBookingScreen from './screens/telecallermanager/TMBookingScreen.js';
import TMVisitScreen from './screens/telecallermanager/TMVisitScreen.js';

// Marketing Manager
import MarketingManagerDashboardScreen from './screens/manager/MarketingManagerDashboardScreen.js';
import MarketingManagerProfileScreen from './screens/manager/MarketingManagerProfileScreen';
import MMAddExecutiveScreen from './screens/manager/MMAddExecutiveScreen';
import MMExecutiveListScreen from './screens/manager/MMExecutiveListScreen';
import MMExecutiveDetailsScreen from './screens/manager/MMExecutiveDetailsScreen';
import MMAssignPDFWorkScreen from './screens/manager/MMAssignPDFWorkScreen';
import MMSubmittedWorkReviewScreen from './screens/manager/MMSubmittedWorkReviewScreen';
import MMExecutivePerformanceScreen from './screens/manager/MMExecutivePerformanceScreen';
import MMLeaveRequestsScreen from './screens/manager/MMLeaveRequestsScreen';
import MMExecutiveIssuesScreen from './screens/manager/MMExecutiveIssuesScreen';
import MMMonthlyReportToAdminScreen from './screens/manager/MMMonthlyReportToAdminScreen';
import MarketingManagerPersonalDetailsScreen from './screens/manager/MarketingManagerPersonalDetailsScreen';
import MarketingManagerAccountSettingsScreen from './screens/manager/MarketingManagerAccountSettingsScreen';
import MarketingManagerNotificationsScreen from './screens/manager/MarketingManagerNotificationsScreen';
import MarketingManagerSupportScreen from './screens/manager/MarketingManagerSupportScreen';
import MMBookingScreen from './screens/manager/MMBookingScreen.js';
import MMVisitScreen from './screens/manager/MMVisitScreen.js';

// Accounts & Finance
import CustomerPaymentsScreen from './screens/accountingfinance/CustomerPaymentsScreen';
import PaymentDetailsScreen from './screens/accountingfinance/PaymentDetailsScreen';
import FinancialReportsScreen from './screens/accountingfinance/FinancialReportsScreen';
import FinanceMonthlyHistoryScreen from './screens/accountingfinance/FinanceMonthlyHistoryScreen';
import FinanceProfileScreen from './screens/accountingfinance/FinanceProfileScreen';
import FinancePersonalDetailsScreen from './screens/accountingfinance/FinancePersonalDetailsScreen';
import FinanceSupportScreen from './screens/accountingfinance/FinanceSupportScreen';
import LeaveApplyScreen from './screens/common/LeaveApplyScreen';
import MyCheckInScreen from './screens/common/MyCheckInScreen';
import InAppPdfViewerScreen from './screens/common/InAppPdfViewerScreen';
import SecureDocumentViewerScreen from './screens/common/SecureDocumentViewerScreen';
import NotificationsScreen from './screens/common/NotificationsScreen';
import HRSupportTicketScreen from './screens/common/HRSupportTicketScreen';

// Operations Head
import OperationsDashboardScreen from './screens/operations/OperationsDashboardScreen';
import OperationsSalesScreen from './screens/operations/OperationsSalesScreen';
import OperationsCRMScreen from './screens/operations/OperationsCRMScreen';
import OperationsMarketingScreen from './screens/operations/OperationsMarketingScreen';
import OperationsHRMSScreen from './screens/operations/OperationsHRMSScreen';
import OperationsHRMSDetailsScreen from './screens/operations/OperationsHRMSDetailsScreen';
import OperationsHRMSMonthlyScreen from './screens/operations/OperationsHRMSMonthlyScreen';
import OperationsHRMSDailyHistoryScreen from './screens/operations/OperationsHRMSDailyHistoryScreen';
import OperationsFinanceMonitorScreen from './screens/operations/OperationsFinanceMonitorScreen';
import OperationsFinanceMonthlyHistoryScreen from './screens/operations/OperationsFinanceMonthlyHistoryScreen';
import OperationsPerformanceScreen from './screens/operations/OperationsPerformanceScreen';
import OperationsReportsCenterScreen from './screens/operations/OperationsReportsCenterScreen';
import OperationsApprovalsScreen from './screens/operations/OperationsApprovalsScreen';
import OperationsPaymentApprovalsScreen from './screens/operations/OperationsPaymentApprovalsScreen';
import OperationsCoordinationHubScreen from './screens/operations/OperationsCoordinationHubScreen';
import OperationsProfileScreen from './screens/operations/OperationsProfileScreen';
import OperationsPersonalDetailsScreen from './screens/operations/OperationsPersonalDetailsScreen';
import OperationsActivityDetailsScreen from './screens/operations/OperationsActivityDetailsScreen';
import OperationsTeamDetailsScreen from './screens/operations/OperationsTeamDetailsScreen';
import OperationsLeadActivityDetailsScreen from './screens/operations/OperationsLeadActivityDetailsScreen';
import OperationsCFDetailsScreen from './screens/operations/OperationsCFDetailsScreen';
import OperationsCRReportDetailsScreen from './screens/operations/OperationsCRReportDetailsScreen';
import OperationsCampaignDetailsScreen from './screens/operations/OperationsCampaignDetailsScreen';
import OperationsMktgActivityDetailsScreen from './screens/operations/OperationsMktgActivityDetailsScreen';
import OperationsAllSalesTeamsScreen from './screens/operations/OperationsAllSalesTeamsScreen';
import OperationsAllLeadActivitiesScreen from './screens/operations/OperationsAllLeadActivitiesScreen';
import OperationsHRReportDetailsScreen from './screens/operations/OperationsHRReportDetailsScreen';
import OperationsLeaveRequestsScreen from './screens/operations/OperationsLeaveRequestsScreen';
import OperationsVentureScreen from './screens/operations/OperationsVentureScreen';
import OperationManageEmployeeScreen from './screens/operations/OperationManageEmployeeScreen';
import OperationAllBookingScreen from './screens/operations/OperationAllBookingScreen';
import OperationSiteVisitRequestsScreen from './screens/operations/OperationSiteVisitRequestsScreen';
import OperationsHRSupportScreen from './screens/operations/OperationsHRSupportScreen';

const Stack = createNativeStackNavigator();

export default function App() {
  React.useEffect(() => {
    installInAppPdfLinkingInterceptor();
  }, []);

  return (
    <AppProvider>
      <NavigationContainer ref={navigationRef}>
        <Stack.Navigator
          initialRouteName="Splash"
          screenOptions={{
            headerShown: false,
            animation: 'slide_from_right',
            contentStyle: {
              backgroundColor: '#FFFFFF',
            },
          }}
        >
          <Stack.Screen name="Splash" component={SplashScreen} />
          <Stack.Screen name="Notifications" component={NotificationsScreen} />
          <Stack.Screen name="HRSupportTicket" component={HRSupportTicketScreen} />
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="CustomerRegister" component={CustomerRegisterScreen} />
          <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
          <Stack.Screen name="ChangePassword" component={ChangePasswordScreen} />
          <Stack.Screen name="InAppPdfViewer" component={InAppPdfViewerScreen} />
          <Stack.Screen name="SecureDocumentViewer" component={SecureDocumentViewerScreen} />
          <Stack.Screen name="MyCheckIn" component={MyCheckInScreen} />
          <Stack.Screen name="EmployeeCheckIn" component={MyCheckInScreen} />
          <Stack.Screen name="AttendanceCheckIn" component={MyCheckInScreen} />

          {/* ── Customer Flow ── */}
          <Stack.Screen name="CustomerHome" component={CustomerHomeScreen} />
          <Stack.Screen name="ExploreVentures" component={ExploreVenturesScreen} />
          <Stack.Screen name="VentureDetails" component={VentureDetailsScreen} />
          <Stack.Screen name="LayoutSelect" component={LayoutSelectScreen} />
          <Stack.Screen name="ViewUnits" component={ViewUnitsScreen} />
          <Stack.Screen name="ViewDetails" component={PlotDetailsScreen} />
          <Stack.Screen name="PlotDetails" component={PlotDetailsScreen} />
          <Stack.Screen name="BookSiteVisit" component={BookSiteVisitScreen} />
          <Stack.Screen name="ReservePaymentSummary" component={ReservePaymentSummaryScreen} />
          <Stack.Screen name="RazorpayCheckout" component={RazorpayCheckoutScreen} />
          <Stack.Screen name="PaymentSuccess" component={PaymentSuccessScreen} />
          <Stack.Screen name="MyBookings" component={MyBookingsScreen} />
          <Stack.Screen name="CustomerPaymentBookings" component={CustomerPaymentBookingsScreen} />
          <Stack.Screen name="MyPayments" component={CustomerPaymentBookingsScreen} />
          <Stack.Screen name="BookingDetails" component={BookingDetailsScreen} />
          <Stack.Screen name="Wishlist" component={WishlistScreen} />
          <Stack.Screen name="WishlistDetails" component={WishlistDetailsScreen} />
          <Stack.Screen name="CustomerProfile" component={CustomerProfileScreen} />
          <Stack.Screen name="PersonalDetailsScreen" component={PersonalDetailsScreen} />
          <Stack.Screen name="BookingDocumentsScreen" component={BookingDocumentsScreen} />
          <Stack.Screen name="BookingDocumentViewScreen" component={SecureDocumentViewerScreen} />
          <Stack.Screen name="SaveDocumentsScreen" component={SaveDocumentsScreen} />
          <Stack.Screen name="CustomerNotificationScreen" component={CustomerNotificationScreen} />
          <Stack.Screen name="CustomerNotificationDetailScreen" component={CustomerNotificationDetailScreen} />
          <Stack.Screen name="SupportScreen" component={SupportScreen} />
          <Stack.Screen name="CustomerSupportScreen" component={SupportScreen} />
          <Stack.Screen name="CustomerCallSupportScreen" component={CustomerCallSupportScreen} />
          <Stack.Screen name="CustomerEmailSupportScreen" component={CustomerEmailSupportScreen} />
          <Stack.Screen name="CustomerMessageAdminScreen" component={CustomerMessageAdminScreen} />
          <Stack.Screen name="CustomerMessages" component={CustomerMessageAdminScreen} />
          <Stack.Screen name="CustomerComplaint" component={CustomerMessageAdminScreen} />
          <Stack.Screen name="CustomerFAQDetailScreen" component={CustomerFAQDetailScreen} />

          {/* ── Sales Executive Flow ── */}
           <Stack.Screen name="EmployeeDashboard" component={SEDashboardScreen} /> 
          <Stack.Screen name="SEDashboard" component={SEDashboardScreen} />
          <Stack.Screen name="SEAssignedTasks" component={SEAssignedTasksScreen} />
          <Stack.Screen name="SETaskDetails" component={SETaskDetailsScreen} />
          <Stack.Screen name="SESubmitCompletedWork" component={SESubmitCompletedWorkScreen} />
          <Stack.Screen name="SESubmissionHistory" component={SESubmissionHistoryScreen} />
          <Stack.Screen name="SELeaveIssue" component={SELeaveIssueScreen} />
          <Stack.Screen name="SELeaveStatus" component={SELeaveStatusScreen} />
          <Stack.Screen name="SEIssueStatus" component={SEIssueStatusScreen} />
          <Stack.Screen name="SEProfile" component={SEProfileScreen} />
           <Stack.Screen name="EmployeeProfile" component={SEProfileScreen} /> 

          {/* ── Sales Manager Flow ── */}
          <Stack.Screen name="SMDashboard" component={SMDashboardScreen} />
          <Stack.Screen name="SMExecutiveList" component={SMExecutiveListScreen} />
          <Stack.Screen name="SMExecutiveDetails" component={SMExecutiveDetailsScreen} />
          <Stack.Screen name="SMCRM" component={SMExecutiveIssuesScreen} />
          <Stack.Screen name="SMReports" component={SMExecutivePerformanceScreen} />
          <Stack.Screen name="SMProfile" component={SMProfileScreen} />
          <Stack.Screen name="SMExecutiveIssues" component={SMExecutiveIssuesScreen} />
          <Stack.Screen name="SMExecutivePerformance" component={SMExecutivePerformanceScreen} />
          <Stack.Screen name="SMMonthlyReportToAdmin" component={SMMonthlyReportToAdminScreen} />
          <Stack.Screen name="SMSubmittedWorkReview" component={SMSubmittedWorkReviewScreen} />
          <Stack.Screen name="SMAddExecutive" component={SMAddExecutiveScreen} />
          <Stack.Screen name="SMAssignPDFWork" component={SMAssignPDFWorkScreen} />
          <Stack.Screen name="SMLeaveRequests" component={SMLeaveRequestsScreen} />
          <Stack.Screen name="SMAccountSettings" component={SMAccountSettingsScreen} />
          <Stack.Screen name="SMNotifications" component={SMNotificationsScreen} />
          <Stack.Screen name="SMPersonalDetails" component={SMPersonalDetailsScreen} />
          <Stack.Screen name="SMSupport" component={SMSupportScreen} />
          <Stack.Screen name="SMBooking" component={SMBookingScreen} />
          <Stack.Screen name="SMVisit" component={SMVisitScreen} />
          <Stack.Screen name="SMVisitScreen" component={SMVisitScreen} />
          <Stack.Screen name="SMVisits" component={SMVisitScreen} />

          {/* ── Marketing Executive Flow ── */}
          <Stack.Screen name="MEDashboard" component={MEDashboardScreen} />
          <Stack.Screen name="MEAssignedTasks" component={MEAssignedTasksScreen} />
          <Stack.Screen name="METaskDetails" component={METaskDetailsScreen} />
          <Stack.Screen name="MESubmitCompletedWork" component={MESubmitCompletedWorkScreen} />
          <Stack.Screen name="MESubmissionHistory" component={MESubmissionHistoryScreen} />
          <Stack.Screen name="MELeaveIssue" component={MELeaveIssueScreen} />
          <Stack.Screen name="MERequests" component={MELeaveIssueScreen} />
          <Stack.Screen name="MELeaveIssueScreen" component={MELeaveIssueScreen} />
          <Stack.Screen name="MELeaveStatus" component={MELeaveStatusScreen} />
          <Stack.Screen name="MEIssueStatus" component={MEIssueStatusScreen} />
          <Stack.Screen name="MEProfile" component={MEProfileScreen} />

          {/* ── HR Administration Flow ── */}
          <Stack.Screen name="HRDashboard" component={HRDashboardScreen} />
          <Stack.Screen name="HREmployees" component={HREmployeesScreen} />
          <Stack.Screen name="HREmployeeDetails" component={HREmployeeDetailsScreen} />
          <Stack.Screen name="HRAddEmployee" component={HRAddEmployeeScreen} />
          <Stack.Screen name="HRAttendance" component={HRAttendanceScreen} />
          <Stack.Screen name="HRAttendanceDetails" component={HRAttendanceDetailsScreen} />
          <Stack.Screen name="HRAttendanceCategory" component={HRAttendanceCategoryScreen} />
          <Stack.Screen name="HRMonthlyAttendance" component={HRMonthlyAttendanceScreen} />
          <Stack.Screen name="HRDailyAttendanceHistory" component={HRDailyAttendanceHistoryScreen} />
          <Stack.Screen name="HRLeaveRequests" component={HRLeaveRequestsScreen} />
          <Stack.Screen name="HRLeaveDetails" component={HRLeaveDetailsScreen} />
          <Stack.Screen name="HRProfile" component={HRProfileScreen} />
          <Stack.Screen name="HRPersonalDetails" component={HRPersonalDetailsScreen} />
          <Stack.Screen name="HRSupport" component={HRSupportScreen} />
          <Stack.Screen name="ApplyLeave" component={LeaveApplyScreen} />
          <Stack.Screen name="ApplyLeaveScreen" component={LeaveApplyScreen} />
          <Stack.Screen name="SMApplyLeave" component={LeaveApplyScreen} />
          <Stack.Screen name="TMApplyLeave" component={LeaveApplyScreen} />
          <Stack.Screen name="MMApplyLeave" component={LeaveApplyScreen} />
          <Stack.Screen name="HRApplyLeave" component={LeaveApplyScreen} />

          {/* ── Telecaller Executive Flow ── */}
          <Stack.Screen name="TEDashboard" component={TEDashboardScreen} />
          <Stack.Screen name="TEAssignedTasks" component={TEAssignedTasksScreen} />
          <Stack.Screen name="TETaskDetails" component={TETaskDetailsScreen} />
          <Stack.Screen name="TESubmitCompletedWork" component={TESubmitCompletedWorkScreen} />
          <Stack.Screen name="TESubmissionHistory" component={TESubmissionHistoryScreen} />
          <Stack.Screen name="TELeaveIssue" component={TELeaveIssueScreen} />
          <Stack.Screen name="TELeaveStatus" component={TELeaveStatusScreen} />
          <Stack.Screen name="TEIssueStatus" component={TEIssueStatusScreen} />
          <Stack.Screen name="TEProfile" component={TEProfileScreen} />

          {/* ── Telecaller Manager Flow ── */}
          <Stack.Screen name="TMDashboard" component={TMDashboardScreen} />
          <Stack.Screen name="TMAddExecutive" component={TMAddExecutiveScreen} />
          <Stack.Screen name="TMExecutiveList" component={TMExecutiveListScreen} />
          <Stack.Screen name="TMExecutiveDetails" component={TMExecutiveDetailsScreen} />
          <Stack.Screen name="TMAssignPDFWork" component={TMAssignPDFWorkScreen} />
          <Stack.Screen name="TMSubmittedWorkReview" component={TMSubmittedWorkReviewScreen} />
          <Stack.Screen name="TMExecutivePerformance" component={TMExecutivePerformanceScreen} />
          <Stack.Screen name="TMLeaveRequests" component={TMLeaveRequestsScreen} />
          <Stack.Screen name="TMExecutiveIssues" component={TMExecutiveIssuesScreen} />
          <Stack.Screen name="TMMonthlyReportToAdmin" component={TMMonthlyReportToAdminScreen} />
          <Stack.Screen name="TMPersonalDetails" component={TMPersonalDetailsScreen} />
          <Stack.Screen name="TMAccountSettings" component={TMAccountSettingsScreen} />
          <Stack.Screen name="TMNotifications" component={TMNotificationsScreen} />
          <Stack.Screen name="TMSupport" component={TMSupportScreen} />
          <Stack.Screen name="TMBooking" component={TMBookingScreen} />
          <Stack.Screen name="TMVisit" component={TMVisitScreen} />
          <Stack.Screen name="TMProfile" component={TMProfileScreen} />

          {/* ── Marketing Manager Flow ── */}
          <Stack.Screen name="MarketingManagerDashboard" component={MarketingManagerDashboardScreen} />
          <Stack.Screen name="MMAddExecutive" component={MMAddExecutiveScreen} />
          <Stack.Screen name="MMExecutiveList" component={MMExecutiveListScreen} />
          <Stack.Screen name="MMExecutiveDetails" component={MMExecutiveDetailsScreen} />
          <Stack.Screen name="MMAssignPDFWork" component={MMAssignPDFWorkScreen} />
          <Stack.Screen name="MMSubmittedWorkReview" component={MMSubmittedWorkReviewScreen} />
          <Stack.Screen name="MMExecutivePerformance" component={MMExecutivePerformanceScreen} />
          <Stack.Screen name="MMLeaveRequests" component={MMLeaveRequestsScreen} />
          <Stack.Screen name="MMExecutiveIssues" component={MMExecutiveIssuesScreen} />
          <Stack.Screen name="MMMonthlyReportToAdmin" component={MMMonthlyReportToAdminScreen} />
          <Stack.Screen name="MarketingManagerProfile" component={MarketingManagerProfileScreen} />
          <Stack.Screen name="MarketingManagerPersonalDetails" component={MarketingManagerPersonalDetailsScreen} />
          <Stack.Screen name="MarketingManagerAccountSettings" component={MarketingManagerAccountSettingsScreen} />
          <Stack.Screen name="MarketingManagerNotifications" component={MarketingManagerNotificationsScreen} />
          <Stack.Screen name="MarketingManagerSupport" component={MarketingManagerSupportScreen} />
          <Stack.Screen name="MMBookingScreen" component={MMBookingScreen} />
          <Stack.Screen name="MMVisitScreen" component={MMVisitScreen} />

          {/* ── Accounts & Finance Flow ── */}
          <Stack.Screen name="CustomerPayments" component={CustomerPaymentsScreen} />
          <Stack.Screen name="PaymentDetails" component={PaymentDetailsScreen} />
          <Stack.Screen name="FinancialReports" component={FinancialReportsScreen} />
          <Stack.Screen name="FinanceMonthlyHistory" component={FinanceMonthlyHistoryScreen} />
          <Stack.Screen name="FinanceProfile" component={FinanceProfileScreen} />
          <Stack.Screen name="FinancePersonalDetails" component={FinancePersonalDetailsScreen} />
          <Stack.Screen name="FinanceSupport" component={FinanceSupportScreen} />
          <Stack.Screen name="FinanceApplyLeave" component={LeaveApplyScreen} />

          {/* ── Operations Head Flow ── */}
          <Stack.Screen name="OperationsDashboard" component={OperationsDashboardScreen} />
          <Stack.Screen name="OperationsSales" component={OperationsSalesScreen} />
          <Stack.Screen name="OperationsCRM" component={OperationsCRMScreen} />
          <Stack.Screen name="OperationsMarketing" component={OperationsMarketingScreen} />
          <Stack.Screen name="OperationsHRMS" component={OperationsHRMSScreen} />
          <Stack.Screen name="OperationsHRMSDetails" component={OperationsHRMSDetailsScreen} />
          <Stack.Screen name="OperationsHRMSMonthly" component={OperationsHRMSMonthlyScreen} />
          <Stack.Screen name="OperationsHRMSDailyHistory" component={OperationsHRMSDailyHistoryScreen} />
          <Stack.Screen name="OperationsLeaveRequests" component={OperationsLeaveRequestsScreen} />
          <Stack.Screen name="OperationsFinanceMonitor" component={OperationsFinanceMonitorScreen} />
          <Stack.Screen name="OperationsFinanceMonthlyHistory" component={OperationsFinanceMonthlyHistoryScreen} />
          <Stack.Screen name="OperationsPerformance" component={OperationsPerformanceScreen} />
          <Stack.Screen name="OperationsReportsCenter" component={OperationsReportsCenterScreen} />
          <Stack.Screen name="OperationsApprovals" component={OperationsApprovalsScreen} />
          <Stack.Screen name="OperationsPaymentApprovals" component={OperationsPaymentApprovalsScreen} />
          <Stack.Screen name="PaymentApprovals" component={OperationsPaymentApprovalsScreen} />
          <Stack.Screen name="AdminPaymentApprovals" component={OperationsPaymentApprovalsScreen} />
          <Stack.Screen name="OperationsCoordinationHub" component={OperationsCoordinationHubScreen} />
          <Stack.Screen name="OperationsActivityDetails" component={OperationsActivityDetailsScreen} />
          <Stack.Screen name="OperationsTeamDetails" component={OperationsTeamDetailsScreen} />
          <Stack.Screen name="OperationsLeadActivityDetails" component={OperationsLeadActivityDetailsScreen} />
          <Stack.Screen name="OperationsCFDetails" component={OperationsCFDetailsScreen} />
          <Stack.Screen name="OperationsCRReportDetails" component={OperationsCRReportDetailsScreen} />
          <Stack.Screen name="OperationsCampaignDetails" component={OperationsCampaignDetailsScreen} />
          <Stack.Screen name="OperationsMktgActivityDetails" component={OperationsMktgActivityDetailsScreen} />
          <Stack.Screen name="OperationsAllSalesTeams" component={OperationsAllSalesTeamsScreen} />
          <Stack.Screen name="OperationsAllLeadActivities" component={OperationsAllLeadActivitiesScreen} />
          <Stack.Screen name="OperationsHRReportDetails" component={OperationsHRReportDetailsScreen} />
          <Stack.Screen name="OperationsProfile" component={OperationsProfileScreen} />
          <Stack.Screen name="OperationsPersonalDetails" component={OperationsPersonalDetailsScreen} />
          <Stack.Screen name="OperationsHRSupport" component={OperationsHRSupportScreen} />
          <Stack.Screen name="OperationsVenture" component={OperationsVentureScreen} />
          <Stack.Screen name="OperationManageEmployee" component={OperationManageEmployeeScreen} />
          <Stack.Screen name="OperationsEmployees" component={OperationManageEmployeeScreen} />
          <Stack.Screen name="OperationsEmployeeManagement" component={OperationManageEmployeeScreen} />
          <Stack.Screen name="OperationAllBooking" component={OperationAllBookingScreen} />
          <Stack.Screen name="OperationsBookings" component={OperationAllBookingScreen} />
          <Stack.Screen name="OperationsBookingManagement" component={OperationAllBookingScreen} />
          <Stack.Screen name="OperationSiteVisitRequests" component={OperationSiteVisitRequestsScreen} />
          <Stack.Screen name="OperationsVisits" component={OperationSiteVisitRequestsScreen} />
          <Stack.Screen name="OperationsSiteVisits" component={OperationSiteVisitRequestsScreen} />
          <Stack.Screen name="SiteVisitRequests" component={OperationSiteVisitRequestsScreen} />

          {/* Admin route aliases: Admin = Operations Head module */}
          <Stack.Screen name="AdminDashboard" component={OperationsDashboardScreen} />
          <Stack.Screen name="Admin" component={OperationsDashboardScreen} />
          <Stack.Screen name="VentureManagement" component={OperationsVentureScreen} />
          <Stack.Screen name="ManageLayouts" component={OperationsVentureScreen} />
          <Stack.Screen name="ManageEmployees" component={OperationManageEmployeeScreen} />
          <Stack.Screen name="AllBookings" component={OperationAllBookingScreen} />
          <Stack.Screen name="PaymentVerification" component={OperationsFinanceMonitorScreen} />
          <Stack.Screen name="AdminProfile" component={OperationsProfileScreen} />
          <Stack.Screen name="OperationsLeaveApprovals" component={OperationsLeaveRequestsScreen} />
          <Stack.Screen name="AdminLeaveRequests" component={OperationsLeaveRequestsScreen} />
          <Stack.Screen name="OperationsIssues" component={OperationsApprovalsScreen} />
          <Stack.Screen name="OperationIssues" component={OperationsApprovalsScreen} />
        </Stack.Navigator>
      </NavigationContainer>
    </AppProvider>
  );
}
