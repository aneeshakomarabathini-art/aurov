import React from 'react';
import LeaveReviewScreen from '../common/LeaveReviewScreen';

export default function TMLeaveRequestsScreen({ navigation }) {
  return (
    <LeaveReviewScreen
      navigation={navigation}
      mode="manager"
      title="CRM Executive Leave Requests"
      subtitle="CRM executives request leave to CRM Manager only. HR is notified only after approval."
    />
  );
}
