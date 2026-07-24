import React from 'react';
import LeaveReviewScreen from '../common/LeaveReviewScreen';

export default function MMLeaveRequestsScreen({ navigation }) {
  return (
    <LeaveReviewScreen
      navigation={navigation}
      mode="manager"
      title="Marketing Executive Leave Requests"
      subtitle="Marketing executives request leave to Marketing Manager only. HR is notified only after approval."
    />
  );
}
