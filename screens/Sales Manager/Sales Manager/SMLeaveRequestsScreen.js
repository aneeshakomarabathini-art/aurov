import React from 'react';
import LeaveReviewScreen from '../../common/LeaveReviewScreen';

export default function SMLeaveRequestsScreen({ navigation }) {
  return (
    <LeaveReviewScreen
      navigation={navigation}
      mode="manager"
      title="Sales Executive Leave Requests"
      subtitle="Sales executives request leave to Sales Manager only. HR is notified only after approval."
    />
  );
}
