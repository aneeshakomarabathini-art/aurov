import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import { CommonActions, useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { OperationsShell, COLORS } from './OperationsShared';
import ChangePasswordProfileButton from '../../components/ChangePasswordProfileButton';
import { useApp } from '../../context/AppContext';
import {
  clearStoredAuthProfile,
  getDisplayEmail,
  getDisplayEmployeeId,
  getDisplayName,
  getDisplayPhone,
  getRoleLabel,
  normalizeProfile,
} from '../../utils/authProfile';
import { fetchBackendProfile } from '../../utils/profileSync';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const isTinyPhone = SCREEN_WIDTH <= 340;

const accountItems = [
  {
    id: 'personal',
    title: 'Personal Details',
    subtitle: 'View and edit your saved information',
    icon: 'person-outline',
    color: COLORS.teal,
    route: 'OperationsPersonalDetails',
  },
];

const supportItems = [
  {
    id: 'notifications',
    title: 'Notifications',
    subtitle: 'View workflow and system alerts',
    icon: 'notifications-outline',
    color: COLORS.teal,
    route: 'Notifications',
  },
  {
    id: 'support',
    title: 'HR Support',
    subtitle: 'Create a ticket and chat securely with HR',
    icon: 'headset-outline',
    color: COLORS.teal,
    route: 'OperationsHRSupport',
  },
  {
    id: 'logout',
    title: 'Logout',
    subtitle: 'Log out of your account',
    icon: 'log-out-outline',
    color: COLORS.red,
    isLogout: true,
  },
];

export default function OperationsProfileScreen({ navigation, route }) {
  const app = useApp();
  const [backendProfile, setBackendProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoading(true);
      fetchBackendProfile(app)
        .then(result => {
          if (active && result?.ok) setBackendProfile(result.data);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [app])
  );

  const user = useMemo(
    () => normalizeProfile(
      backendProfile ||
      app?.auth?.user ||
      app?.currentUser ||
      app?.profiles?.operationsHead ||
      route?.params?.employee ||
      route?.params?.user ||
      {},
      { role: 'OPERATION_HEAD', department: 'Operations' }
    ),
    [backendProfile, app?.auth?.user, app?.currentUser, app?.profiles?.operationsHead, route?.params?.employee, route?.params?.user]
  );

  const employeeName = getDisplayName(user, 'Employee');
  const employeePhone = getDisplayPhone(user, 'Not added');
  const employeeEmail = getDisplayEmail(user, 'Not added');
  const employeeId = getDisplayEmployeeId(user, 'Not added');
  const employeeRole = getRoleLabel(user.role || user.designation, 'Operations');
  const avatarUri = String(user.avatar || user.profileImage || '').trim();

  const handleLogout = async () => {
    await clearStoredAuthProfile();
    app?.logout?.();
    navigation.dispatch(
      CommonActions.reset({
        index: 0,
        routes: [{ name: 'Login' }],
      })
    );
  };

  const handleMenuPress = item => {
    if (item.isLogout) {
      handleLogout();
      return;
    }
    navigation.navigate(item.route);
  };

  return (
    <OperationsShell navigation={navigation} active="Profile" hideBack={false}>
      <TouchableOpacity
        activeOpacity={0.85}
        style={styles.profileCard}
        onPress={() => navigation.navigate('OperationsPersonalDetails')}
      >
        {avatarUri ? (
          <Image source={{ uri: avatarUri }} style={styles.profileAvatar} />
        ) : (
          <View style={[styles.profileAvatar, styles.avatarFallback]}>
            <Text style={styles.avatarInitial}>{employeeName.slice(0, 1).toUpperCase()}</Text>
          </View>
        )}

        <View style={styles.profileInfo}>
          <View style={styles.nameRow}>
            <Text style={styles.profileName} numberOfLines={1}>{employeeName}</Text>
            {loading ? <ActivityIndicator size="small" color={COLORS.teal} /> : null}
          </View>

          <View style={styles.verifiedBadge}>
            <Ionicons name="checkmark-circle" size={isTinyPhone ? 14 : 16} color={COLORS.green} />
            <Text style={styles.verifiedText} numberOfLines={1}>Verified Employee</Text>
          </View>

          <InfoRow icon="call-outline" value={employeePhone} />
          <InfoRow icon="mail-outline" value={employeeEmail} />
          <InfoRow icon="id-card-outline" value={employeeId} />
          <InfoRow icon="briefcase-outline" value={employeeRole} />
        </View>

        <Ionicons name="chevron-forward" size={isTinyPhone ? 22 : 25} color="#7D879A" />
      </TouchableOpacity>

      <Text style={styles.sectionTitle}>Account</Text>
      <View style={styles.menuCard}>
        {accountItems.map((item, index) => (
          <MenuRow
            key={item.id}
            item={item}
            isLast={index === accountItems.length - 1}
            onPress={() => handleMenuPress(item)}
          />
        ))}
      </View>

      <ChangePasswordProfileButton navigation={navigation} />

      <Text style={styles.sectionTitle}>Preferences & Support</Text>
      <View style={styles.menuCard}>
        {supportItems.map((item, index) => (
          <MenuRow
            key={item.id}
            item={item}
            isLast={index === supportItems.length - 1}
            onPress={() => handleMenuPress(item)}
          />
        ))}
      </View>
    </OperationsShell>
  );
}

function InfoRow({ icon, value }) {
  return (
    <View style={styles.infoRow}>
      <Ionicons name={icon} size={isTinyPhone ? 15 : 17} color={COLORS.muted} />
      <Text style={styles.infoText} numberOfLines={1}>{value}</Text>
    </View>
  );
}

function MenuRow({ item, onPress, isLast }) {
  return (
    <TouchableOpacity
      activeOpacity={0.82}
      style={[styles.menuRow, isLast && styles.menuRowLast]}
      onPress={onPress}
    >
      <View style={[styles.menuIconCircle, { backgroundColor: `${item.color}15` }]}>
        <Ionicons name={item.icon} size={isTinyPhone ? 19 : 21} color={item.color} />
      </View>

      <View style={styles.menuTextWrap}>
        <Text style={[styles.menuTitle, item.isLogout && { color: COLORS.red }]}>{item.title}</Text>
        <Text style={styles.menuSubtitle} numberOfLines={1}>{item.subtitle}</Text>
      </View>

      <Ionicons name="chevron-forward" size={18} color="#A3ADB9" />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    padding: isTinyPhone ? 14 : 18,
    borderRadius: 20,
    marginTop: 15,
    borderWidth: 1,
    borderColor: COLORS.line,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  profileAvatar: {
    width: isTinyPhone ? 64 : 76,
    height: isTinyPhone ? 64 : 76,
    borderRadius: isTinyPhone ? 32 : 38,
    marginRight: isTinyPhone ? 12 : 16,
  },
  avatarFallback: {
    backgroundColor: '#E7F8F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    color: COLORS.navy,
    fontSize: isTinyPhone ? 24 : 30,
    fontWeight: '900',
  },
  profileInfo: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  profileName: {
    flexShrink: 1,
    color: COLORS.navy,
    fontSize: isTinyPhone ? 18 : 20,
    fontWeight: '900',
    marginBottom: 4,
  },
  verifiedBadge: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  verifiedText: {
    color: COLORS.green,
    fontSize: isTinyPhone ? 11.5 : 12.5,
    fontWeight: '800',
    marginLeft: 4,
  },
  infoRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  infoText: {
    flex: 1,
    color: COLORS.muted,
    fontSize: isTinyPhone ? 11.5 : 13,
    fontWeight: '600',
    marginLeft: 6,
  },
  sectionTitle: {
    color: COLORS.navy,
    fontSize: isTinyPhone ? 16 : 18,
    fontWeight: '900',
    marginTop: 24,
    marginBottom: 10,
  },
  menuCard: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.line,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },
  menuRow: {
    minHeight: isTinyPhone ? 68 : 74,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: isTinyPhone ? 13 : 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },
  menuRowLast: { borderBottomWidth: 0 },
  menuIconCircle: {
    width: isTinyPhone ? 40 : 44,
    height: isTinyPhone ? 40 : 44,
    borderRadius: isTinyPhone ? 20 : 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  menuTextWrap: { flex: 1 },
  menuTitle: {
    color: COLORS.navy,
    fontSize: isTinyPhone ? 13.5 : 15,
    fontWeight: '900',
  },
  menuSubtitle: {
    color: COLORS.muted,
    fontSize: isTinyPhone ? 10.5 : 12,
    fontWeight: '600',
    marginTop: 3,
  },
});
