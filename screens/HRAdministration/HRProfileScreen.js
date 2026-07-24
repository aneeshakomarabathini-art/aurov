import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  SafeAreaView,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import HRBottomNavigation from '../../navigation/HRBottomNavigation';
import ChangePasswordProfileButton from '../../components/ChangePasswordProfileButton';
import {
  clearStoredAuthProfile,
  displayValue,
  EMPLOYEE_PROFILE_KEYS,
  getDisplayEmail,
  getDisplayEmployeeId,
  getDisplayName,
  getDisplayPhone,
  getInitials,
  getRoleLabel,
  normalizeProfile,
  readStoredAuthProfile,
} from '../../utils/authProfile';

const LOGO = require('../../assets/images/homelogo.png');

const COLORS = {
  navy: '#082B5F',
  teal: '#008B8B',
  tealSoft: '#E7F8F7',
  green: '#2F8A19',
  greenSoft: '#EAF8E4',
  red: '#D92D20',
  redSoft: '#FFE7E5',
  orange: '#F57C00',
  orangeSoft: '#FFF0DF',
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

const MENU_ITEMS = [
  {
    id: 'M1',
    title: 'Apply Leave',
    sub: 'Submit leave request to Operations Head',
    icon: 'calendar-outline',
    route: 'HRApplyLeave',
  },
  {
    id: 'M2',
    title: 'Support',
    sub: 'Raise and track HR support requests',
    icon: 'help-circle-outline',
    route: 'HRSupport',
  },
  {
    id: 'M3',
    title: 'Profile',
    sub: 'View and edit your personal details',
    icon: 'person-circle-outline',
    route: 'HRPersonalDetails',
  },
];

const PERMISSIONS = [
  { label: 'Employee Records', value: 'View Only', type: 'limited' },
  { label: 'Attendance', value: 'Full', type: 'allow' },
  { label: 'Leave', value: 'Full', type: 'allow' },
  { label: 'Customer Database', value: 'No Access', type: 'deny' },
  { label: 'Sales Pipeline', value: 'No Access', type: 'deny' },
  { label: 'Financial Reports', value: 'No Access', type: 'deny' },
];

export default function HRProfileScreen({ navigation, route }) {
  const { width, height } = useWindowDimensions();
  const isSmallMobile = width <= 390;
  const [storedProfile, setStoredProfile] = useState(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      readStoredAuthProfile(EMPLOYEE_PROFILE_KEYS).then(profile => {
        if (active) setStoredProfile(profile);
      });
      return () => {
        active = false;
      };
    }, [route?.params?.employee, route?.params?.user])
  );

  const profile = normalizeProfile(route?.params?.employee || route?.params?.user || storedProfile || {}, {
    role: 'HR_ADMINISTRATION',
    department: 'HR & Administration',
  });
  const profileName = getDisplayName(profile, 'Employee');
  const profileRole = getRoleLabel(profile.role || profile.designation, 'HR & Administration');
  const profileDept = displayValue(profile.department, 'HR & Administration');
  const profilePhone = getDisplayPhone(profile, 'Not added');
  const profileEmail = getDisplayEmail(profile, 'Not added');
  const profileId = getDisplayEmployeeId(profile, 'Not added');

  const goTo = route => {
    if (route) {
      navigation?.navigate?.(route);
    }
  };

  const logout = async () => {
    await clearStoredAuthProfile();
    navigation?.reset?.({
      index: 0,
      routes: [{ name: 'Login' }],
    });
  };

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
            <Image source={LOGO} style={styles.logoImage} resizeMode="contain" />

            <TouchableOpacity activeOpacity={0.85} style={styles.menuButton}>
              <Ionicons name="settings-outline" size={21} color={COLORS.navy} />
            </TouchableOpacity>
          </View>

          <View style={styles.profileCard}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{getInitials(profileName, 'HR')}</Text>
            </View>

            <View style={styles.profileInfo}>
              <Text style={styles.profileName}>{profileName}</Text>
              <Text style={styles.profileRole}>Role: {profileRole}</Text>
              <Text style={styles.profileDept}>Department: {profileDept}</Text>
              <Text style={styles.profileDept}>ID: {profileId}</Text>
              <Text style={styles.profileDept}>Phone: {profilePhone}</Text>
              <Text style={styles.profileDept}>Email: {profileEmail}</Text>
            </View>
          </View>

          <Text style={styles.sectionTitle}>More Options</Text>

          <View style={styles.menuCard}>
            {MENU_ITEMS.map((item, index) => (
              <TouchableOpacity
                key={item.id}
                activeOpacity={0.85}
                style={[
                  styles.menuRow,
                  index < MENU_ITEMS.length - 1 && styles.menuBorder,
                ]}
                onPress={() => goTo(item.route)}
              >
                <View style={styles.menuIcon}>
                  <Ionicons name={item.icon} size={19} color={COLORS.teal} />
                </View>

                <View style={styles.menuInfo}>
                  <Text style={styles.menuTitle}>{item.title}</Text>
                  <Text style={styles.menuSub}>{item.sub}</Text>
                </View>

                <Ionicons name="chevron-forward" size={18} color={COLORS.navy} />
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.sectionTitle}>Permission Summary</Text>

          <View style={styles.permissionCard}>
            {PERMISSIONS.map((item, index) => {
              const meta = getPermissionMeta(item.type);

              return (
                <View
                  key={item.label}
                  style={[
                    styles.permissionRow,
                    index < PERMISSIONS.length - 1 && styles.permissionBorder,
                  ]}
                >
                  <Text style={styles.permissionLabel}>{item.label}</Text>

                  <View style={[styles.permissionPill, { backgroundColor: meta.bg }]}>
                    <Text style={[styles.permissionValue, { color: meta.color }]}>
                      {item.value}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>

          <View style={styles.restrictedCard}>
            <Ionicons name="lock-closed-outline" size={18} color={COLORS.red} />

            <Text style={styles.restrictedText}>
              HR role is limited to employee records, attendance, leave, support and profile management. Customer payments, sales pipelines and company financial reports are hidden.
            </Text>
          </View>

          <ChangePasswordProfileButton navigation={navigation} compact />

          <TouchableOpacity activeOpacity={0.9} style={styles.logoutBtn} onPress={logout}>
            <Ionicons name="log-out-outline" size={20} color={COLORS.white} />
            <Text style={styles.logoutText}>Logout</Text>
          </TouchableOpacity>

          <View style={{ height: 100 }} />
        </ScrollView>

        <HRBottomNavigation navigation={navigation} active="More" />
      </View>
    </SafeAreaView>
  );
}

function getPermissionMeta(type) {
  if (type === 'allow') {
    return { color: COLORS.green, bg: COLORS.greenSoft };
  }

  if (type === 'limited') {
    return { color: COLORS.orange, bg: COLORS.orangeSoft };
  }

  return { color: COLORS.red, bg: COLORS.redSoft };
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  page: { flex: 1, backgroundColor: COLORS.bg, overflow: 'hidden' },
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 14,
    paddingTop: Platform.OS === 'android' ? 14 : 8,
  },
  scrollContentMobile: { paddingHorizontal: 12 },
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
    justifyContent: 'space-between',
  },
  logoImage: {
    width: 166,
    height: 42,
  },
  menuButton: {
    width: 42,
    height: 42,
    borderRadius: 16,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: 'center',
    justifyContent: 'center',
    ...CARD_SHADOW,
  },
  profileCard: {
    backgroundColor: COLORS.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    ...CARD_SHADOW,
  },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 21,
    backgroundColor: COLORS.tealSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  avatarText: {
    color: COLORS.teal,
    fontSize: 18,
    fontWeight: '900',
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    color: COLORS.navy,
    fontSize: 17,
    fontWeight: '900',
  },
  profileRole: {
    marginTop: 5,
    color: COLORS.text,
    fontSize: 11.8,
    fontWeight: '800',
  },
  profileDept: {
    marginTop: 4,
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '700',
  },
  sectionTitle: {
    marginTop: 17,
    marginBottom: 9,
    color: COLORS.navy,
    fontSize: 14.5,
    fontWeight: '900',
  },
  menuCard: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingHorizontal: 12,
    ...CARD_SHADOW,
  },
  menuRow: {
    minHeight: 66,
    flexDirection: 'row',
    alignItems: 'center',
  },
  menuBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },
  menuIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: COLORS.tealSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  menuInfo: {
    flex: 1,
  },
  menuTitle: {
    color: COLORS.navy,
    fontSize: 12.8,
    fontWeight: '900',
  },
  menuSub: {
    marginTop: 4,
    color: COLORS.muted,
    fontSize: 10.5,
    fontWeight: '700',
  },
  permissionCard: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingHorizontal: 12,
    ...CARD_SHADOW,
  },
  permissionRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  permissionBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },
  permissionLabel: {
    flex: 1,
    color: COLORS.navy,
    fontSize: 11.5,
    fontWeight: '900',
    paddingRight: 8,
  },
  permissionPill: {
    minHeight: 25,
    borderRadius: 13,
    paddingHorizontal: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  permissionValue: {
    fontSize: 9.8,
    fontWeight: '900',
  },
  restrictedCard: {
    marginTop: 13,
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
  logoutBtn: {
    marginTop: 14,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#E91E3A',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    ...CARD_SHADOW,
  },
  logoutText: {
    marginLeft: 7,
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '900',
  },
});