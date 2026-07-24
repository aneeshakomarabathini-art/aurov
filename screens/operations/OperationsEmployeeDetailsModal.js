import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Image,
  ScrollView,
  Linking,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SHADOW } from './OperationsShared';

const DEFAULT_AVATAR = 'https://cdn-icons-png.flaticon.com/512/3135/3135715.png';

function cleanText(value, fallback = '-') {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'object') {
    return cleanText(value.name || value.title || value.label || value.email || value.id, fallback);
  }
  const text = String(value).trim();
  return text || fallback;
}

function firstValue(source = {}, keys = [], fallback = '-') {
  for (const key of keys) {
    const value = source?.[key];
    if (value !== null && value !== undefined && String(value).trim()) {
      return cleanText(value, fallback);
    }
  }
  return fallback;
}

function normalizeEmployee(employee = {}) {
  const raw = employee.raw || employee.source || employee.employee || employee;
  const name = firstValue(employee, ['name', 'fullName', 'employeeName'], firstValue(raw, ['name', 'fullName', 'employeeName'], 'Employee'));
  const role = firstValue(employee, ['role', 'roleLabel', 'designation'], firstValue(raw, ['roleLabel', 'designation', 'role'], '-'));
  const phone = firstValue(employee, ['phone', 'mobile', 'mobileNumber'], firstValue(raw, ['phone', 'mobile', 'mobileNumber'], '-'));
  const email = firstValue(employee, ['email'], firstValue(raw, ['email'], '-'));
  const employeeId = firstValue(employee, ['employeeId', 'empId', 'code', 'id'], firstValue(raw, ['employeeId', 'empId', 'code', 'id'], '-'));
  const department = firstValue(employee, ['department', 'departmentName', 'team'], firstValue(raw, ['department', 'departmentName', 'team'], '-'));
  const status = firstValue(employee, ['status'], firstValue(raw, ['status'], 'Active'));
  const manager = firstValue(employee, ['manager', 'reportingManager'], firstValue(raw, ['manager', 'reportingManager'], '-'));
  const joiningDate = firstValue(employee, ['joiningDate', 'dateOfJoining', 'createdAt'], firstValue(raw, ['joiningDate', 'dateOfJoining', 'createdAt'], '-'));
  const location = firstValue(employee, ['location', 'branch', 'address'], firstValue(raw, ['location', 'branch', 'address'], '-'));
  const avatar = employee.avatar || employee.profileImage || raw?.avatar || raw?.profileImage || raw?.photo || DEFAULT_AVATAR;

  return {
    name,
    role,
    phone,
    email,
    employeeId,
    department,
    status,
    manager,
    joiningDate,
    location,
    avatar,
    leads: cleanText(employee.leads || raw?.leads || raw?.assignedLeads || raw?.target, '-'),
    growth: cleanText(employee.growth || raw?.growth || raw?.performance || status, '-'),
  };
}

function canOpenPhone(phone) {
  return phone && phone !== '-' && /\d{6,}/.test(String(phone));
}

function canOpenEmail(email) {
  return email && email !== '-' && String(email).includes('@');
}

function DetailRow({ icon, label, value }) {
  return (
    <View style={styles.detailRow}>
      <View style={styles.detailIconBox}>
        <Ionicons name={icon} size={16} color={COLORS.navy} />
      </View>
      <View style={styles.detailTextWrap}>
        <Text style={styles.detailLabel}>{label}</Text>
        <Text style={styles.detailValue}>{value || '-'}</Text>
      </View>
    </View>
  );
}

export default function OperationsEmployeeDetailsModal({ visible, employee, onClose }) {
  const details = normalizeEmployee(employee || {});

  const callEmployee = () => {
    if (!canOpenPhone(details.phone)) return;
    Linking.openURL(`tel:${String(details.phone).replace(/\s+/g, '')}`).catch(() => {});
  };

  const emailEmployee = () => {
    if (!canOpenEmail(details.email)) return;
    Linking.openURL(`mailto:${details.email}`).catch(() => {});
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.headerRow}>
            <TouchableOpacity activeOpacity={0.75} style={styles.backBtn} onPress={onClose}>
              <Ionicons name="arrow-back" size={22} color={COLORS.navy} />
            </TouchableOpacity>
            <Text style={styles.title}>Employee Details</Text>
            <TouchableOpacity activeOpacity={0.75} style={styles.closeBtn} onPress={onClose}>
              <Ionicons name="close" size={22} color={COLORS.navy} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
            <View style={styles.profileCard}>
              <Image source={{ uri: details.avatar || 'https://placehold.co/160x160/EAF8F7/082B5F/png?text=AR'  }} style={styles.avatar} />
              <View style={styles.profileInfo}>
                <Text style={styles.name}>{details.name}</Text>
                <Text style={styles.role}>{details.role}</Text>
                <View style={styles.statusBadge}>
                  <Ionicons name="checkmark-circle" size={13} color="#0BA16D" />
                  <Text style={styles.statusText}>{details.status}</Text>
                </View>
              </View>
            </View>

            <View style={styles.actionRow}>
              <TouchableOpacity
                activeOpacity={0.8}
                style={[styles.actionBtn, !canOpenPhone(details.phone) && styles.actionBtnDisabled]}
                onPress={callEmployee}
              >
                <Ionicons name="call-outline" size={18} color="#FFFFFF" />
                <Text style={styles.actionText}>Call</Text>
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.8}
                style={[styles.actionBtn, styles.mailBtn, !canOpenEmail(details.email) && styles.actionBtnDisabled]}
                onPress={emailEmployee}
              >
                <Ionicons name="mail-outline" size={18} color="#FFFFFF" />
                <Text style={styles.actionText}>Email</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.detailsCard}>
              <DetailRow icon="id-card-outline" label="Employee ID" value={details.employeeId} />
              <DetailRow icon="briefcase-outline" label="Department / Team" value={details.department} />
              <DetailRow icon="call-outline" label="Mobile Number" value={details.phone} />
              <DetailRow icon="mail-outline" label="Email Address" value={details.email} />
              <DetailRow icon="person-circle-outline" label="Reporting Manager" value={details.manager} />
              <DetailRow icon="calendar-outline" label="Joining Date" value={details.joiningDate} />
              <DetailRow icon="location-outline" label="Branch / Location" value={details.location} />
            </View>

            <View style={styles.summaryRow}>
              <View style={styles.summaryBox}>
                <Text style={styles.summaryValue}>{details.leads}</Text>
                <Text style={styles.summaryLabel}>Work</Text>
              </View>
              <View style={styles.summaryBox}>
                <Text style={[styles.summaryValue, { color: '#0BA16D' }]}>{details.growth}</Text>
                <Text style={styles.summaryLabel}>Status</Text>
              </View>
            </View>

            <View style={{ height: Platform.OS === 'ios' ? 34 : 20 }} />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '88%',
    backgroundColor: '#F6F9FC',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
  },
  title: {
    fontSize: 17,
    fontWeight: '900',
    color: COLORS.navy,
  },
  content: {
    padding: 16,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.line,
    ...SHADOW,
  },
  avatar: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#E2E8F0',
  },
  profileInfo: {
    flex: 1,
    marginLeft: 14,
  },
  name: {
    fontSize: 19,
    fontWeight: '900',
    color: COLORS.navy,
  },
  role: {
    marginTop: 4,
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.muted,
  },
  statusBadge: {
    marginTop: 10,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#E7F8EE',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  statusText: {
    color: '#0BA16D',
    fontWeight: '900',
    fontSize: 11.5,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 14,
  },
  actionBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 15,
    backgroundColor: '#0C65A8',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 7,
    ...SHADOW,
  },
  mailBtn: {
    backgroundColor: '#0BA16D',
  },
  actionBtnDisabled: {
    opacity: 0.45,
  },
  actionText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '900',
  },
  detailsCard: {
    marginTop: 14,
    backgroundColor: COLORS.white,
    borderRadius: 22,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.line,
    ...SHADOW,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2F6',
  },
  detailIconBox: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  detailTextWrap: {
    flex: 1,
  },
  detailLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    color: COLORS.muted,
  },
  detailValue: {
    marginTop: 2,
    fontSize: 13.5,
    fontWeight: '900',
    color: COLORS.navy,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 14,
  },
  summaryBox: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderRadius: 18,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.line,
    ...SHADOW,
  },
  summaryValue: {
    fontSize: 16,
    fontWeight: '900',
    color: COLORS.navy,
    textAlign: 'center',
  },
  summaryLabel: {
    marginTop: 4,
    fontSize: 11.5,
    fontWeight: '800',
    color: COLORS.muted,
  },
});
