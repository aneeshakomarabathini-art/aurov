import React from 'react';
import { useApp } from '../../context/AppContext';
import HRSupportCenterScreen from '../common/HRSupportCenterScreen';

export default function OperationsHRSupportScreen(props) {
  const app = useApp();
  const role = String(app?.auth?.user?.role || app?.auth?.role || '').toUpperCase();
  const roleLabel = role.includes('MANAGING_DIRECTOR') || role === 'MD' ? 'Managing Director' : 'Operation Head';
  return <HRSupportCenterScreen {...props} roleLabel={roleLabel} />;
}
