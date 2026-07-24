import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  SafeAreaView,
  Platform,
  Alert,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import HRBottomNavigation from '../../navigation/HRBottomNavigation';
import { useApp } from '../../context/AppContext';

const LOGO = require('../../assets/images/homelogo.png');

const COLORS = {
  navy: '#082B5F',
  teal: '#008B8B',
  tealSoft: '#E7F8F7',
  green: '#2F8A19',
  greenSoft: '#EAF8E4',
  orange: '#F57C00',
  orangeSoft: '#FFF0DF',
  red: '#D92D20',
  redSoft: '#FFE7E5',
  blue: '#0C65A8',
  blueSoft: '#E9F4FF',
  purple: '#7A4CC2',
  purpleSoft: '#F1EAFE',
  text: '#24314D',
  muted: '#667085',
  line: '#E2E8F0',
  white: '#FFFFFF',
  bg: '#FBFEFF',
};

const CARD_SHADOW = {
  shadowColor: '#0B1F3D',
  shadowOpacity: 0.06,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 5 },
  elevation: 3,
};

const DEFAULT_EMPLOYEE = {
  id: '',
  name: 'No employee selected',
  department: 'Not available',
  role: 'Not available',
  phone: 'Not available',
  email: 'Not available',
  joiningDate: 'Not available',
  location: 'Not available',
  manager: 'Not available',
  status: 'Not available',
  address: 'Not available',
  emergencyContact: 'Not available',
  initials: '--',
};

const TABS = ['Profile', 'Attendance', 'Leave', 'Documents', 'Notes'];

const ATTENDANCE_HISTORY = [];

const LEAVE_HISTORY = [];

const DOCUMENTS = [];

const NOTES = [];

export default function HREmployeeDetailsScreen({ navigation, route }) {
  const { width, height } = useWindowDimensions();
  const isSmallMobile = width <= 390;

  const initialEmployee = route?.params?.employee || DEFAULT_EMPLOYEE;
  const initialTab = route?.params?.activeTab || 'Profile';
  const [activeTab, setActiveTab] = useState(initialTab);
  const [employee, setEmployee] = useState(initialEmployee);

  const statusLabel = useMemo(() => normalizeStatusLabel(employee.status, employee.active), [employee.status, employee.active]);
  const statusMeta = useMemo(() => getStatusMeta(statusLabel), [statusLabel]);

  return (
    <SafeAreaView
      style={[
        styles.safe,
        Platform.OS === 'web' ? { width, height, overflow: 'hidden' } : null,
      ]}
    >
      <View style={styles.page}>
        <View style={styles.bgBlobOne} />

        <ScrollView
          style={styles.scroll}
          showsVerticalScrollIndicator={false}
          bounces={false}
          overScrollMode="never"
          contentContainerStyle={[
            styles.scrollContent,
            isSmallMobile && styles.scrollContentMobile,
          ]}
        >
          <View style={styles.header}>
            <TouchableOpacity
              activeOpacity={0.85}
              style={styles.backButton}
              onPress={() => navigation?.goBack?.()}
            >
              <Ionicons name="chevron-back" size={23} color={COLORS.navy} />
            </TouchableOpacity>

            <Image source={LOGO} style={styles.logoImage} resizeMode="contain" />

            <TouchableOpacity activeOpacity={0.85} style={styles.menuButton}>
              <Ionicons name="menu" size={21} color={COLORS.navy} />
            </TouchableOpacity>
          </View>

          <View style={styles.profileCard}>
            <View style={styles.profileTop}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {employee.initials || makeInitials(employee.name)}
                </Text>
              </View>

              <View style={styles.profileInfo}>
                <Text style={styles.employeeName}>{employee.name}</Text>
                <Text style={styles.employeeId}>{employee.id}</Text>

                <View style={styles.roleLine}>
                  <Ionicons name="briefcase-outline" size={13} color={COLORS.navy} />
                  <Text style={styles.employeeRole}>{employee.role}</Text>
                </View>
              </View>

              <View style={[styles.statusPill, { backgroundColor: statusMeta.bg }]}>
                <Text style={[styles.statusText, { color: statusMeta.color }]}>
                  {statusLabel}
                </Text>
              </View>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.tabContent}
            >
              {TABS.map(tab => {
                const active = activeTab === tab;

                return (
                  <TouchableOpacity
                    key={tab}
                    activeOpacity={0.85}
                    style={styles.tabButton}
                    onPress={() => setActiveTab(tab)}
                  >
                    <Text style={[styles.tabText, active && styles.tabTextActive]}>
                      {tab}
                    </Text>

                    {active ? <View style={styles.tabLine} /> : null}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {activeTab === 'Profile' ? (
            <ProfileTab employee={{ ...employee, status: statusLabel }} navigation={navigation} onEmployeeChange={setEmployee} />
          ) : null}

          {activeTab === 'Attendance' ? <AttendanceTab /> : null}

          {activeTab === 'Leave' ? <LeaveTab /> : null}

          {activeTab === 'Documents' ? <DocumentsTab /> : null}

          {activeTab === 'Notes' ? <NotesTab /> : null}

          <View style={styles.restrictedCard}>
            <Ionicons name="lock-closed-outline" size={18} color={COLORS.red} />
            <Text style={styles.restrictedText}>
              HR can edit employee records and activate/deactivate staff. Customer leads, sales pipeline,
              campaign data and company financial reports are hidden.
            </Text>
          </View>

          <View style={{ height: 100 }} />
        </ScrollView>

        <HRBottomNavigation navigation={navigation} active="Employees" />
      </View>
    </SafeAreaView>
  );
}

function ProfileTab({ employee, navigation, onEmployeeChange }) {
  const app = useApp();
  const [saving, setSaving] = useState(false);
  const employeeKey = getEmployeeKey(employee);
  const isInactive = normalizeStatusLabel(employee.status, employee.active) === 'Inactive';

  const handleEdit = () => {
    navigation?.navigate?.('HRAddEmployee', {
      mode: 'edit',
      employee,
    });
  };

  const handleToggleActive = async () => {
    if (!employeeKey || saving) return;
    const nextStatus = isInactive ? 'ACTIVE' : 'INACTIVE';
    const label = isInactive ? 'Activate' : 'Deactivate';

    try {
      setSaving(true);
      const result = await app?.updateEmployee?.(employeeKey, {
        status: nextStatus,
        active: nextStatus === 'ACTIVE',
      });

      if (!result?.success) {
        Alert.alert('Update failed', result?.message || 'Unable to update employee status.');
        return;
      }

      const updated = result.employee || { ...employee, status: nextStatus, active: nextStatus === 'ACTIVE' };
      onEmployeeChange?.(updated);
      Alert.alert('Success', `Employee ${label.toLowerCase()}d successfully.`);
    } catch (error) {
      Alert.alert('Update failed', error?.message || 'Unable to update employee status.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Text style={styles.sectionTitle}>Basic Information</Text>

      <View style={styles.infoCard}>
        <InfoRow label="Department" value={employee.department} />
        <InfoRow label="Role" value={employee.roleLabel || employee.role} />
        <InfoRow label="Phone" value={employee.phone || employee.mobileNumber || employee.mobile} />
        <InfoRow label="Email" value={employee.email} />
        <InfoRow label="Joining Date" value={employee.joiningDate || employee.createdAt || 'Not available'} />
        <InfoRow label="Work Location" value={employee.location || employee.branch} />
        <InfoRow label="Reporting Manager" value={employee.manager || employee.reportingManager || 'Not assigned'} />
        <InfoRow label="Emergency Contact" value={employee.emergencyContact || 'Not added'} />
        <InfoRow label="Address" value={employee.address || 'Address not added'} full />
      </View>

      <View style={styles.actionRow}>
        <TouchableOpacity
          activeOpacity={0.85}
          style={styles.editBtn}
          onPress={handleEdit}
        >
          <Text style={styles.editText}>Edit Employee</Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          style={[styles.deactivateBtn, isInactive && { backgroundColor: COLORS.green }]}
          onPress={handleToggleActive}
          disabled={saving}
        >
          <Text style={styles.deactivateText}>{saving ? 'Updating...' : isInactive ? 'Activate' : 'Deactivate'}</Text>
        </TouchableOpacity>
      </View>
    </>
  );
}

function AttendanceTab() {
  return (
    <>
      <Text style={styles.sectionTitle}>Monthly Attendance</Text>

      <View style={styles.summaryGrid}>
        <MiniSummary title="Present" value="24" sub="Days" color={COLORS.green} bg={COLORS.greenSoft} />
        <MiniSummary title="Absent" value="02" sub="Days" color={COLORS.red} bg={COLORS.redSoft} />
        <MiniSummary title="Late" value="03" sub="Times" color={COLORS.orange} bg={COLORS.orangeSoft} />
      </View>

      <Text style={styles.sectionTitle}>Attendance History</Text>

      <View style={styles.listCard}>
        {ATTENDANCE_HISTORY.map((item, index) => {
          const meta = getAttendanceMeta(item.status);

          return (
            <View
              key={item.id}
              style={[
                styles.attendanceRow,
                index < ATTENDANCE_HISTORY.length - 1 && styles.rowBorder,
              ]}
            >
              <View style={styles.dateIconBox}>
                <Ionicons name="calendar-outline" size={16} color={COLORS.teal} />
              </View>

              <View style={styles.attendanceInfo}>
                <Text style={styles.rowTitle}>{item.date}</Text>
                <Text style={styles.rowSub}>
                  {item.checkIn} - {item.checkOut}
                </Text>
              </View>

              <View style={[styles.smallPill, { backgroundColor: meta.bg }]}>
                <Text style={[styles.smallPillText, { color: meta.color }]}>
                  {item.status}
                </Text>
              </View>
            </View>
          );
        })}
      </View>
    </>
  );
}

function LeaveTab() {
  return (
    <>
      <Text style={styles.sectionTitle}>Leave Balance</Text>

      <View style={styles.summaryGrid}>
        <MiniSummary title="Casual" value="06" sub="Days Left" color={COLORS.blue} bg={COLORS.blueSoft} />
        <MiniSummary title="Sick" value="04" sub="Days Left" color={COLORS.orange} bg={COLORS.orangeSoft} />
        <MiniSummary title="Paid" value="10" sub="Days Left" color={COLORS.green} bg={COLORS.greenSoft} />
      </View>

      <Text style={styles.sectionTitle}>Leave History</Text>

      <View style={styles.listCard}>
        {LEAVE_HISTORY.map((item, index) => {
          const meta = getStatusMeta(item.status);

          return (
            <View
              key={item.id}
              style={[
                styles.leaveRow,
                index < LEAVE_HISTORY.length - 1 && styles.rowBorder,
              ]}
            >
              <View style={styles.leaveLeft}>
                <Text style={styles.rowTitle}>{item.type}</Text>
                <Text style={styles.rowSub}>{item.date}</Text>
                <Text style={styles.rowSmall}>{item.days}</Text>
              </View>

              <View style={[styles.smallPill, { backgroundColor: meta.bg }]}>
                <Text style={[styles.smallPillText, { color: meta.color }]}>
                  {item.status}
                </Text>
              </View>
            </View>
          );
        })}
      </View>
    </>
  );
}

function DocumentsTab() {
  return (
    <>
      <Text style={styles.sectionTitle}>Employee Documents</Text>

      <View style={styles.listCard}>
        {DOCUMENTS.map((item, index) => (
          <View
            key={item.id}
            style={[
              styles.documentRow,
              index < DOCUMENTS.length - 1 && styles.rowBorder,
            ]}
          >
            <View style={styles.documentIconBox}>
              <Ionicons name={item.icon} size={18} color={COLORS.teal} />
            </View>

            <View style={styles.documentInfo}>
              <Text style={styles.rowTitle}>{item.title}</Text>
              <Text style={styles.rowSub}>{item.uploaded}</Text>
            </View>

            <TouchableOpacity activeOpacity={0.85} style={styles.docIconBtn}>
              <Ionicons name="eye-outline" size={17} color={COLORS.navy} />
            </TouchableOpacity>

            <TouchableOpacity activeOpacity={0.85} style={styles.docIconBtn}>
              <Ionicons name="download-outline" size={17} color={COLORS.navy} />
            </TouchableOpacity>
          </View>
        ))}
      </View>

      <TouchableOpacity activeOpacity={0.9} style={styles.fullBtn}>
        <Ionicons name="cloud-upload-outline" size={18} color={COLORS.teal} />
        <Text style={styles.fullBtnText}>Upload New Document</Text>
      </TouchableOpacity>
    </>
  );
}

function NotesTab() {
  return (
    <>
      <Text style={styles.sectionTitle}>HR Notes</Text>

      {NOTES.map(item => (
        <View key={item.id} style={styles.noteCard}>
          <Text style={styles.noteTitle}>{item.title}</Text>
          <Text style={styles.noteText}>{item.note}</Text>
          <Text style={styles.noteDate}>{item.date}</Text>
        </View>
      ))}

      <TouchableOpacity activeOpacity={0.9} style={styles.fullBtn}>
        <Ionicons name="add-circle-outline" size={18} color={COLORS.teal} />
        <Text style={styles.fullBtnText}>Add New Note</Text>
      </TouchableOpacity>
    </>
  );
}

function InfoRow({ label, value, full }) {
  return (
    <View style={[styles.infoRow, full && styles.infoRowFull]}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

function MiniSummary({ title, value, sub, color, bg }) {
  return (
    <View style={styles.miniCard}>
      <View style={[styles.miniIcon, { backgroundColor: bg }]}>
        <Text style={[styles.miniIconText, { color }]}>{value}</Text>
      </View>
      <Text style={styles.miniTitle}>{title}</Text>
      <Text style={styles.miniSub}>{sub}</Text>
    </View>
  );
}

function normalizeStatusLabel(status, active) {
  if (active === false) return 'Inactive';
  const text = String(status || '').trim().toUpperCase();
  if (text === 'INACTIVE' || text === 'DEACTIVATED') return 'Inactive';
  if (text === 'ON_NOTICE' || text === 'NOTICE') return 'On Notice';
  if (text === 'PENDING' || text === 'PENDING_EMAIL_VERIFICATION') return 'Pending';
  return 'Active';
}

function getEmployeeKey(employee = {}) {
  return String(employee.employeeId || employee.id || employee.userId || employee.email || '').trim();
}

function getStatusMeta(status) {
  if (status === 'Active' || status === 'Approved') {
    return { color: COLORS.green, bg: COLORS.greenSoft };
  }

  if (status === 'On Notice' || status === 'Pending') {
    return { color: COLORS.orange, bg: COLORS.orangeSoft };
  }

  return { color: COLORS.red, bg: COLORS.redSoft };
}

function getAttendanceMeta(status) {
  if (status === 'Present') {
    return { color: COLORS.green, bg: COLORS.greenSoft };
  }

  if (status === 'Late') {
    return { color: COLORS.orange, bg: COLORS.orangeSoft };
  }

  return { color: COLORS.red, bg: COLORS.redSoft };
}

function makeInitials(name = '') {
  const parts = name.trim().split(' ').filter(Boolean);
  if (!parts.length) return 'HR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },

  page: {
    flex: 1,
    backgroundColor: COLORS.bg,
    overflow: 'hidden',
  },

  scroll: {
    flex: 1,
  },

  scrollContent: {
    paddingHorizontal: 14,
    paddingTop: Platform.OS === 'android' ? 14 : 8,
  },

  scrollContentMobile: {
    paddingHorizontal: 12,
  },

  bgBlobOne: {
    position: 'absolute',
    top: -42,
    right: -54,
    width: 178,
    height: 155,
    borderBottomLeftRadius: 135,
    backgroundColor: '#DDF5F6',
    opacity: 0.7,
  },

  header: {
    marginTop: 4,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },

  backButton: {
    width: 40,
    height: 40,
    borderRadius: 15,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: 'center',
    justifyContent: 'center',
    ...CARD_SHADOW,
  },

  logoImage: {
    width: 154,
    height: 40,
    marginLeft: 10,
  },

  menuButton: {
    marginLeft: 'auto',
    width: 40,
    height: 40,
    borderRadius: 15,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: 'center',
    justifyContent: 'center',
    ...CARD_SHADOW,
  },

  profileCard: {
    backgroundColor: COLORS.white,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingTop: 13,
    ...CARD_SHADOW,
  },

  profileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
    paddingBottom: 12,
  },

  avatar: {
    width: 54,
    height: 54,
    borderRadius: 19,
    backgroundColor: COLORS.tealSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },

  avatarText: {
    color: COLORS.teal,
    fontSize: 16,
    fontWeight: '900',
  },

  profileInfo: {
    flex: 1,
  },

  employeeName: {
    color: COLORS.navy,
    fontSize: 15,
    fontWeight: '900',
  },

  employeeId: {
    marginTop: 3,
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '800',
  },

  roleLine: {
    marginTop: 5,
    flexDirection: 'row',
    alignItems: 'center',
  },

  employeeRole: {
    marginLeft: 5,
    color: COLORS.text,
    fontSize: 11.5,
    fontWeight: '800',
  },

  statusPill: {
    minHeight: 24,
    borderRadius: 13,
    paddingHorizontal: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },

  statusText: {
    fontSize: 10,
    fontWeight: '900',
  },

  tabContent: {
    paddingHorizontal: 6,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
  },

  tabButton: {
    minWidth: 75,
    height: 43,
    alignItems: 'center',
    justifyContent: 'center',
  },

  tabText: {
    color: COLORS.navy,
    fontSize: 10.5,
    fontWeight: '800',
  },

  tabTextActive: {
    color: COLORS.teal,
    fontWeight: '900',
  },

  tabLine: {
    position: 'absolute',
    bottom: 0,
    width: 35,
    height: 3,
    borderRadius: 3,
    backgroundColor: COLORS.teal,
  },

  sectionTitle: {
    marginTop: 15,
    marginBottom: 9,
    color: COLORS.navy,
    fontSize: 14.5,
    fontWeight: '900',
  },

  infoCard: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 13,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    ...CARD_SHADOW,
  },

  infoRow: {
    width: '48%',
    marginBottom: 14,
  },

  infoRowFull: {
    width: '100%',
    marginBottom: 0,
  },

  infoLabel: {
    color: COLORS.muted,
    fontSize: 10.5,
    fontWeight: '800',
  },

  infoValue: {
    marginTop: 5,
    color: COLORS.navy,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '900',
  },

  readOnlyNote: {
    marginTop: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 16,
    backgroundColor: COLORS.tealSoft,
    borderWidth: 1,
    borderColor: '#C7EEEE',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },

  readOnlyNoteText: {
    flex: 1,
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 17,
  },

  actionRow: {
    marginTop: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },

  editBtn: {
    width: '48%',
    height: 43,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.teal,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.white,
  },

  editText: {
    color: COLORS.teal,
    fontSize: 12,
    fontWeight: '900',
  },

  deactivateBtn: {
    width: '48%',
    height: 43,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.red,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.white,
  },

  deactivateText: {
    color: COLORS.red,
    fontSize: 12,
    fontWeight: '900',
  },

  summaryGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },

  miniCard: {
    width: '31.6%',
    minHeight: 88,
    backgroundColor: COLORS.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
    ...CARD_SHADOW,
  },

  miniIcon: {
    minWidth: 42,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },

  miniIconText: {
    fontSize: 18,
    fontWeight: '900',
  },

  miniTitle: {
    marginTop: 7,
    color: COLORS.navy,
    fontSize: 11,
    fontWeight: '900',
  },

  miniSub: {
    marginTop: 3,
    color: COLORS.muted,
    fontSize: 9,
    fontWeight: '800',
  },

  listCard: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingHorizontal: 12,
    ...CARD_SHADOW,
  },

  attendanceRow: {
    minHeight: 66,
    flexDirection: 'row',
    alignItems: 'center',
  },

  leaveRow: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
  },

  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },

  dateIconBox: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: COLORS.tealSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  attendanceInfo: {
    flex: 1,
  },

  leaveLeft: {
    flex: 1,
  },

  rowTitle: {
    color: COLORS.navy,
    fontSize: 12.5,
    fontWeight: '900',
  },

  rowSub: {
    marginTop: 4,
    color: COLORS.text,
    fontSize: 10.5,
    fontWeight: '700',
  },

  rowSmall: {
    marginTop: 3,
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: '700',
  },

  smallPill: {
    minHeight: 23,
    borderRadius: 12,
    paddingHorizontal: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },

  smallPillText: {
    fontSize: 9.7,
    fontWeight: '900',
  },

  documentRow: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
  },

  documentIconBox: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: COLORS.tealSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  documentInfo: {
    flex: 1,
  },

  docIconBtn: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 3,
  },

  fullBtn: {
    marginTop: 12,
    height: 43,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.teal,
    backgroundColor: COLORS.white,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    ...CARD_SHADOW,
  },

  fullBtnText: {
    marginLeft: 7,
    color: COLORS.teal,
    fontSize: 12,
    fontWeight: '900',
  },

  noteCard: {
    backgroundColor: COLORS.white,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 13,
    marginBottom: 10,
    ...CARD_SHADOW,
  },

  noteTitle: {
    color: COLORS.navy,
    fontSize: 13,
    fontWeight: '900',
  },

  noteText: {
    marginTop: 7,
    color: COLORS.text,
    fontSize: 11.5,
    lineHeight: 17,
    fontWeight: '700',
  },

  noteDate: {
    marginTop: 7,
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: '700',
  },

  restrictedCard: {
    marginTop: 14,
    backgroundColor: COLORS.white,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'flex-start',
    ...CARD_SHADOW,
  },

  restrictedText: {
    flex: 1,
    marginLeft: 9,
    color: COLORS.muted,
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '700',
  },
});