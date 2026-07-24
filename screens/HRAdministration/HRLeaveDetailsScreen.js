import React from 'react';
import LeaveReviewScreen from '../common/LeaveReviewScreen';

export default function HRLeaveDetailsScreen({ navigation }) {
  return (
    <LeaveReviewScreen
      navigation={navigation}
      mode="hr"
      title="Approved Leave Details"
      subtitle="HR view only. Approvals are done by manager or Operations Head."
    />
  );
}
