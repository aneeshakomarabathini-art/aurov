import React, { useCallback, useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AsyncStorage from '../../utils/appStorage';
import { CommonActions, useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import { FinanceShell, PageTitle, COLORS, SHADOW } from './FinanceShared';
import ChangePasswordProfileButton from '../../components/ChangePasswordProfileButton';
import { getMyProfile } from '../../api/profileApi';
import { useApp } from '../../context/AppContext';
import {
  clearStoredAuthProfile,
  displayValue,
  getDisplayEmail,
  getDisplayEmployeeId,
  getDisplayName,
  getDisplayPhone,
  getInitials,
  normalizeProfile,
} from '../../utils/authProfile';

const MENU_ITEMS = [
  {
    title: 'Apply Leave',
    subtitle: 'Submit and track your leave requests',
    icon: 'calendar-outline',
    route: 'FinanceApplyLeave',
  },
  {
    title: 'Support',
    subtitle: 'Raise and track Accounts & Finance support requests',
    icon: 'help-circle-outline',
    route: 'FinanceSupport',
  },
  {
    title: 'Personal Details',
    subtitle: 'View and edit your profile information',
    icon: 'person-circle-outline',
    route: 'FinancePersonalDetails',
  },
];

const ACCESS_ITEMS = [
  { label: 'Customer Payments', value: 'Full Access', tone: 'allow' },
  { label: 'Payment Reports', value: 'Full Access', tone: 'allow' },
  { label: 'Attendance Check In', value: 'Enabled', tone: 'allow' },
  { label: 'Leave & Support', value: 'Enabled', tone: 'allow' },
  { label: 'Vendors / Budgets / Payroll', value: 'Hidden', tone: 'deny' },
];

export default function FinanceProfileScreen({ navigation }) {
  const app = useApp();
  const [profile, setProfile] = useState(() => normalizeProfile(app.currentUser || {}, {
    role: 'ACCOUNTS_FINANCE',
    department: 'Accounts & Finance',
  }));
  const [loading, setLoading] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    const result = await getMyProfile();
    const nextProfile = normalizeProfile(result?.ok ? result.data : app.currentUser || {}, {
      role: 'ACCOUNTS_FINANCE',
      department: 'Accounts & Finance',
    });
    setProfile(nextProfile);
    setLoading(false);
  }, [app.currentUser]);

  useFocusEffect(
    useCallback(() => {
      loadProfile();
    }, [loadProfile])
  );

  const logout = async () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          await clearStoredAuthProfile();
          await AsyncStorage.removeItem('AUTH_TOKEN');
          app.setAuth(null, null);
          navigation.dispatch(CommonActions.reset({ index: 0, routes: [{ name: 'Login' }] }));
        },
      },
    ]);
  };

  const name = getDisplayName(profile, loading ? 'Loading profile...' : 'Finance Employee');
  const role = 'Accounts & Finance';
  const department = displayValue(profile.department, 'Accounts & Finance');
  const employeeId = getDisplayEmployeeId(profile, 'Not added');
  const phone = getDisplayPhone(profile, 'Not added');
  const email = getDisplayEmail(profile, 'Not added');

  return (
    <FinanceShell navigation={navigation} active="Profile">
      <PageTitle
        title="Accounts & Finance Profile"
        subtitle="Manage your personal details, leave requests and support from one place."
      />

      <View style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{getInitials(name, 'AF')}</Text>
        </View>
        <View style={styles.profileInfo}>
          <Text style={styles.name} numberOfLines={1}>{name}</Text>
          <Text style={styles.role}>Role: {role}</Text>
          <Text style={styles.meta}>Department: {department}</Text>
          <Text style={styles.meta}>Employee ID: {employeeId}</Text>
          <Text style={styles.meta}>Phone: {phone}</Text>
          <Text style={styles.meta} numberOfLines={1}>Email: {email}</Text>
        </View>
        <TouchableOpacity
          style={styles.editShortcut}
          activeOpacity={0.85}
          onPress={() => navigation.navigate('FinancePersonalDetails')}
        >
          <Ionicons name="create-outline" size={20} color={COLORS.teal} />
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>More Options</Text>
      <View style={styles.menuCard}>
        {MENU_ITEMS.map((item, index) => (
          <TouchableOpacity
            key={item.route}
            style={[styles.menuRow, index < MENU_ITEMS.length - 1 && styles.borderBottom]}
            activeOpacity={0.85}
            onPress={() => navigation.navigate(item.route)}
          >
            <View style={styles.menuIcon}>
              <Ionicons name={item.icon} size={21} color={COLORS.teal} />
            </View>
            <View style={styles.menuInfo}>
              <Text style={styles.menuTitle}>{item.title}</Text>
              <Text style={styles.menuSubtitle}>{item.subtitle}</Text>
            </View>
            <Ionicons name="chevron-forward" size={19} color={COLORS.navy} />
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.sectionTitle}>Role Access</Text>
      <View style={styles.accessCard}>
        {ACCESS_ITEMS.map((item, index) => {
          const denied = item.tone === 'deny';
          const color = denied ? COLORS.red : COLORS.green;
          const backgroundColor = denied ? COLORS.redSoft : COLORS.greenSoft;
          return (
            <View key={item.label} style={[styles.accessRow, index < ACCESS_ITEMS.length - 1 && styles.borderBottom]}>
              <Text style={styles.accessLabel}>{item.label}</Text>
              <View style={[styles.accessPill, { backgroundColor }]}>
                <Text style={[styles.accessValue, { color }]}>{item.value}</Text>
              </View>
            </View>
          );
        })}
      </View>

      <View style={styles.infoCard}>
        <Ionicons name="shield-checkmark-outline" size={21} color={COLORS.blue} />
        <Text style={styles.infoText}>
          This role can view payment transactions and financial summaries only. Vendor, budget and payroll modules remain removed.
        </Text>
      </View>

      <ChangePasswordProfileButton navigation={navigation} compact />

      <TouchableOpacity style={styles.logoutButton} activeOpacity={0.88} onPress={logout}>
        <Ionicons name="log-out-outline" size={20} color={COLORS.white} />
        <Text style={styles.logoutText}>Logout</Text>
      </TouchableOpacity>
    </FinanceShell>
  );
}

const styles = StyleSheet.create({
  profileCard: {
    backgroundColor: COLORS.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    ...SHADOW,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 23,
    backgroundColor: COLORS.greenSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 13,
  },
  avatarText: { color: COLORS.teal, fontSize: 20, fontWeight: '900' },
  profileInfo: { flex: 1 },
  name: { color: COLORS.navy, fontSize: 18, fontWeight: '900' },
  role: { marginTop: 5, color: COLORS.teal, fontSize: 12, fontWeight: '900' },
  meta: { marginTop: 4, color: COLORS.muted, fontSize: 11.5, fontWeight: '700' },
  editShortcut: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.greenSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  sectionTitle: { marginTop: 23, marginBottom: 10, color: COLORS.navy, fontSize: 16.5, fontWeight: '900' },
  menuCard: { backgroundColor: COLORS.white, borderRadius: 16, borderWidth: 1, borderColor: COLORS.line, paddingHorizontal: 14, ...SHADOW },
  menuRow: { minHeight: 76, flexDirection: 'row', alignItems: 'center' },
  borderBottom: { borderBottomWidth: 1, borderBottomColor: COLORS.line },
  menuIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: COLORS.greenSoft, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  menuInfo: { flex: 1 },
  menuTitle: { color: COLORS.navy, fontSize: 14, fontWeight: '900' },
  menuSubtitle: { marginTop: 4, color: COLORS.muted, fontSize: 11.5, lineHeight: 16, fontWeight: '600' },
  accessCard: { backgroundColor: COLORS.white, borderRadius: 16, borderWidth: 1, borderColor: COLORS.line, paddingHorizontal: 14, ...SHADOW },
  accessRow: { minHeight: 54, flexDirection: 'row', alignItems: 'center' },
  accessLabel: { flex: 1, color: COLORS.navy, fontSize: 12.5, fontWeight: '800' },
  accessPill: { paddingHorizontal: 9, paddingVertical: 6, borderRadius: 999 },
  accessValue: { fontSize: 10.5, fontWeight: '900' },
  infoCard: { marginTop: 17, backgroundColor: COLORS.blueSoft, borderRadius: 14, padding: 14, flexDirection: 'row', alignItems: 'flex-start' },
  infoText: { flex: 1, marginLeft: 9, color: COLORS.text, fontSize: 12, lineHeight: 18, fontWeight: '700' },
  logoutButton: { marginTop: 18, minHeight: 50, borderRadius: 13, backgroundColor: COLORS.red, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  logoutText: { color: COLORS.white, fontSize: 14, fontWeight: '900', marginLeft: 8 },
});
