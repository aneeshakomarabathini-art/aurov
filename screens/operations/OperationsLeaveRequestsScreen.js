import React from 'react';
import LeaveReviewScreen from '../common/LeaveReviewScreen';

export default function OperationsLeaveRequestsScreen({ navigation }) {
  return (
    <LeaveReviewScreen
      navigation={navigation}
      mode="operation"
      title="Operations Leave Approvals"
      subtitle="Operations Head approves leave for managers, HR, accounts & finance, and department manager roles."
    />
  );
}
