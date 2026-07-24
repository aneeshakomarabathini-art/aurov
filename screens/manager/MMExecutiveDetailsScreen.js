
import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { getTeamExecutiveDetails, getTeamExecutivePerformance } from '../../api/salesWorkApi';

import {
  ManagerScreen,
  Card,
  Avatar,
  Pill,
  COLORS,
  styles,
  statusColor,
} from './MMCommon';

function clean(value, fallback = '-') {
  if (value === undefined || value === null) return fallback;
  const text = String(value).trim();
  return text || fallback;
}

function normalizeEmployee(item = {}) {
  const id =
    item.employeeId ||
    item.executiveId ||
    item.staffId ||
    item.userId ||
    item.id ||
    '';
  const name =
    item.name ||
    item.employeeName ||
    item.executiveName ||
    item.fullName ||
    'Executive';

  return {
    ...item,
    id,
    userId: item.userId || item.id || '',
    employeeId: id,
    executiveId: id,
    name,
    employeeName: name,
    avatar: item.avatar || String(name).charAt(0).toUpperCase(),
    email: item.email || item.employeeEmail || '',
    phone: item.phone || item.mobile || item.mobileNumber || '',
    role: item.roleLabel || item.employeeRoleLabel || item.designation || item.role || 'Marketing Executive',
    department: item.department || 'Department',
    designation: item.designation || item.roleLabel || 'Marketing Executive',
    branch: item.branch || item.location || 'Head Office',
    status: item.status || 'Active',
  };
}

function getEmployeeFromRoute(route) {
  return normalizeEmployee(
    route?.params?.employee ||
      route?.params?.executive ||
      route?.params?.selectedEmployee ||
      route?.params?.selectedExecutive ||
      {}
  );
}

function getExecutiveId(route, fallbackEmployee) {
  return clean(
    route?.params?.executiveId ||
      route?.params?.employeeId ||
      route?.params?.userId ||
      fallbackEmployee.employeeId ||
      fallbackEmployee.id,
    ''
  );
}

export default function MMExecutiveDetailsScreen({ navigation, route }) {
  const routeEmployee = useMemo(() => getEmployeeFromRoute(route), [route]);
  const executiveId = useMemo(() => getExecutiveId(route, routeEmployee), [route, routeEmployee]);
  const [employee, setEmployee] = useState(routeEmployee);
  const [performance, setPerformance] = useState({});
  const [recentAssignments, setRecentAssignments] = useState([]);
  const [recentSubmissions, setRecentSubmissions] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadDetails() {
      if (!executiveId) return;
      setLoading(true);
      const result = await getTeamExecutiveDetails(executiveId);

      if (!active) return;

      if (result.ok && result.data) {
        const backendEmployee = normalizeEmployee(result.data.employee || {});
        setEmployee(prev => normalizeEmployee({ ...prev, ...backendEmployee }));
        setPerformance(result.data.performance || {});
        setRecentAssignments(Array.isArray(result.data.recentAssignments) ? result.data.recentAssignments : []);
        setRecentSubmissions(Array.isArray(result.data.recentSubmissions) ? result.data.recentSubmissions : []);
      } else if (result.message) {
        // Keep route data visible if backend has no extra details yet.
        setPerformance({});
      }

      setLoading(false);
    }

    loadDetails();
    const unsubscribe = navigation?.addListener?.('focus', loadDetails);

    return () => {
      active = false;
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [executiveId, navigation]);

  const selectedParams = {
    executiveId: employee.employeeId || executiveId,
    employeeId: employee.employeeId || executiveId,
    userId: employee.userId || employee.id,
    employee,
    executive: employee,
    selectedEmployee: employee,
    selectedExecutive: employee,
    onlySelectedExecutive: true,
  };

  async function openPerformance() {
    const result = await getTeamExecutivePerformance(employee.employeeId || executiveId);
    if (result.ok && result.data) {
      navigation.navigate('MMExecutivePerformance', {
        ...selectedParams,
        backendPerformance: result.data,
        backendAssignments: Array.isArray(result.data.assignments) ? result.data.assignments : [],
        backendSubmissions: Array.isArray(result.data.submissions) ? result.data.submissions : [],
      });
      return;
    }

    navigation.navigate('MMExecutivePerformance', selectedParams);
  }

  function openAssignWork() {
    navigation.navigate('MMAssignPDFWork', selectedParams);
  }

  function openSubmittedWork() {
    navigation.navigate('MMSubmittedWorkReview', selectedParams);
  }

  return (
    <ManagerScreen
      navigation={navigation}
      title="Executive Details"
      subtitle="Profile, work summary, and selected executive performance."
      active="Team"
    >
      <TouchableOpacity
        activeOpacity={0.85}
        style={localStyles.backButton}
        onPress={() => navigation.goBack()}
      >
        <Ionicons name="chevron-back" size={18} color={COLORS.navy} />
        <Text style={localStyles.backButtonText}>Back to Executives</Text>
      </TouchableOpacity>

      <Card>
        <View style={localStyles.headerRow}>
          <Avatar label={employee.avatar || employee.name} size={64} />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={localStyles.nameText} numberOfLines={1}>{employee.name}</Text>
            <Text style={localStyles.roleText} numberOfLines={1}>{employee.designation || employee.role}</Text>
            <View style={{ marginTop: 8, flexDirection: 'row' }}>
              <Pill label={employee.status || 'Active'} type={statusColor(employee.status || 'Active')} />
            </View>
          </View>
        </View>

        {loading ? (
          <View style={localStyles.loadingRow}>
            <ActivityIndicator color={COLORS.green} />
            <Text style={localStyles.loadingText}>Loading latest backend details...</Text>
          </View>
        ) : null}
      </Card>

      <Card>
        <Text style={localStyles.sectionTitle}>Basic Information</Text>
        <InfoRow icon="id-card-outline" label="Employee ID" value={employee.employeeId || employee.id} />
        <InfoRow icon="mail-outline" label="Email" value={employee.email} />
        <InfoRow icon="call-outline" label="Mobile" value={employee.phone} />
        <InfoRow icon="briefcase-outline" label="Role" value={employee.role} />
        <InfoRow icon="business-outline" label="Department" value={employee.department} />
        <InfoRow icon="ribbon-outline" label="Designation" value={employee.designation} />
        <InfoRow icon="location-outline" label="Branch" value={employee.branch} last />
      </Card>

      <Card>
        <Text style={localStyles.sectionTitle}>Work Summary</Text>
        <View style={localStyles.statsGrid}>
          <StatBox label="Assigned" value={performance.assignedCount ?? recentAssignments.length ?? 0} icon="document-attach-outline" />
          <StatBox label="Submitted" value={performance.submittedCount ?? recentSubmissions.length ?? 0} icon="cloud-upload-outline" />
          <StatBox label="Approved" value={performance.approvedCount ?? 0} icon="checkmark-circle-outline" />
          <StatBox label="Pending" value={(performance.pendingAssignedCount ?? 0) + (performance.pendingReviewCount ?? 0)} icon="time-outline" />
        </View>
      </Card>

      <Card>
        <Text style={localStyles.sectionTitle}>Actions</Text>
        <TouchableOpacity activeOpacity={0.88} style={[styles.primaryButton, { backgroundColor: COLORS.green }]} onPress={openPerformance}>
          <Ionicons name="analytics-outline" size={20} color={COLORS.white} />
          <Text style={styles.primaryButtonText}>View This Executive Performance</Text>
        </TouchableOpacity>

        <TouchableOpacity activeOpacity={0.88} style={localStyles.secondaryButton} onPress={openAssignWork}>
          <Ionicons name="document-attach-outline" size={19} color={COLORS.green} />
          <Text style={localStyles.secondaryButtonText}>Assign PDF Work</Text>
        </TouchableOpacity>

        <TouchableOpacity activeOpacity={0.88} style={localStyles.secondaryButton} onPress={openSubmittedWork}>
          <Ionicons name="folder-open-outline" size={19} color={COLORS.green} />
          <Text style={localStyles.secondaryButtonText}>View Submitted Work</Text>
        </TouchableOpacity>
      </Card>
    </ManagerScreen>
  );
}

function InfoRow({ icon, label, value, last }) {
  return (
    <View style={[localStyles.infoRow, last && { borderBottomWidth: 0 }]}>
      <View style={localStyles.infoIcon}>
        <Ionicons name={icon} size={17} color={COLORS.green} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={localStyles.infoLabel}>{label}</Text>
        <Text style={localStyles.infoValue}>{clean(value)}</Text>
      </View>
    </View>
  );
}

function StatBox({ icon, label, value }) {
  return (
    <View style={localStyles.statBox}>
      <Ionicons name={icon} size={21} color={COLORS.green} />
      <Text style={localStyles.statValue}>{String(value ?? 0)}</Text>
      <Text style={localStyles.statLabel}>{label}</Text>
    </View>
  );
}

const localStyles = StyleSheet.create({
  backButton: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 14,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    marginBottom: 12,
  },
  backButtonText: {
    color: COLORS.navy,
    fontSize: 12,
    fontWeight: '900',
    marginLeft: 5,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  nameText: {
    color: COLORS.navy,
    fontSize: 19,
    fontWeight: '900',
  },
  roleText: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: '800',
    marginTop: 4,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
  },
  loadingText: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: '800',
    marginLeft: 8,
  },
  sectionTitle: {
    color: COLORS.navy,
    fontSize: 15,
    fontWeight: '900',
    marginBottom: 10,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },
  infoIcon: {
    width: 34,
    height: 34,
    borderRadius: 14,
    backgroundColor: COLORS.softGreen || '#EAF8F0',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  infoLabel: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '800',
  },
  infoValue: {
    color: COLORS.navy,
    fontSize: 13,
    fontWeight: '900',
    marginTop: 2,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -5,
  },
  statBox: {
    width: '48%',
    margin: '1%',
    borderRadius: 16,
    backgroundColor: COLORS.softGreen || '#EAF8F0',
    padding: 12,
    alignItems: 'center',
  },
  statValue: {
    color: COLORS.navy,
    fontSize: 18,
    fontWeight: '900',
    marginTop: 6,
  },
  statLabel: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '900',
    marginTop: 2,
  },
  secondaryButton: {
    minHeight: 48,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.green,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginTop: 10,
    backgroundColor: COLORS.white,
  },
  secondaryButtonText: {
    color: COLORS.green,
    fontSize: 13,
    fontWeight: '900',
    marginLeft: 8,
  },
});
