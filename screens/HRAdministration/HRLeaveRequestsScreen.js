import React from 'react';
import LeaveReviewScreen from '../common/LeaveReviewScreen';

export default function HRLeaveRequestsScreen({ navigation }) {
  return (
    <LeaveReviewScreen
      navigation={navigation}
      mode="hr"
      title="Approved Leave Notifications"
      subtitle="HR can view approved leaves only. HR cannot approve or reject leave requests."
    />
  );
}
