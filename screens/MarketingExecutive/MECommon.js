

import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  Image,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '../../utils/appStorage';
import { useApp } from '../../context/AppContext';

import MEBottomNavigation from '../../navigation/MEBottomNavigation';

const LOGO = require('../../assets/images/homelogo.png');

export const COLORS = {
  navy: '#082B5F',
  text: '#172B4D',
  muted: '#6B7890',
  green: '#00A86B',
  blue: '#0B7BEF',
  purple: '#7C4DFF',
  orange: '#F59E0B',
  red: '#EF4444',
  bg: '#F7FAFC',
  white: '#FFFFFF',
  line: '#E5EAF2',
  softGreen: '#E8F8F0',
  softBlue: '#EAF4FF',
  softPurple: '#F1EAFF',
  softOrange: '#FFF4DE',
  softRed: '#FFECEE',
};

const NOTIFICATION_KEYS = [
  'MM_EXECUTIVE_NOTIFICATIONS',
  'ME_EXECUTIVE_NOTIFICATIONS',
  'ME_NOTIFICATIONS',
  'MARKETING_EXECUTIVE_NOTIFICATIONS',
];

const CURRENT_USER_KEYS = [
  'ME_CURRENT_USER',
  'CURRENT_USER',
  'LOGGED_IN_EMPLOYEE',
  'AUTH_EMPLOYEE',
  'MM_LOGGED_EMPLOYEE',
  'STAFF_USER',
  'EMPLOYEE_PROFILE',
  'AUTH_USER',
  'STAFF_AUTH',
  'EMPLOYEE_AUTH',
];

const LOGOUT_KEYS = [
  ...CURRENT_USER_KEYS,
  'AUTH_USER',
  'CURRENT_ROLE',
  'LOGIN_ROLE',
  'STAFF_AUTH',
  'EMPLOYEE_AUTH',
  'ME_AUTH_TOKEN',
];

export const assignedTasksSeed = [];
export const submissionsSeed = [];
export const leaveHistorySeed = [];
export const issueHistorySeed = [];

function cleanText(value, fallback = '') {
  if (value === null || value === undefined) return fallback;

  if (typeof value === 'string') {
    const text = value.trim();
    return text || fallback;
  }

  if (typeof value === 'number') return String(value);
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';

  if (typeof value === 'object') {
    return cleanText(
      value.name ||
        value.employeeName ||
        value.executiveName ||
        value.fullName ||
        value.title ||
        value.label ||
        value.fileName ||
        value.employeeId ||
        value.id,
      fallback
    );
  }

  return String(value);
}

function unwrapUserPayload(value) {
  if (!value || typeof value !== 'object') return null;

  return (
    value.user ||
    value.employee ||
    value.profile ||
    value.currentUser ||
    value.authUser ||
    value.staff ||
    value
  );
}

function normalizeCurrentUser(user = {}) {
  const raw = unwrapUserPayload(user) || {};

  const id = cleanText(
    raw.employeeId ||
      raw.executiveId ||
      raw.staffId ||
      raw.loginId ||
      raw.id ||
      raw.userId,
    ''
  );

  const name = cleanText(
    raw.name ||
      raw.employeeName ||
      raw.fullName ||
      raw.executiveName,
    'Marketing Executive'
  );

  const phone = cleanText(raw.phone || raw.mobile, '');
  const email = cleanText(raw.email || raw.employeeEmail, '').toLowerCase();

  return {
    ...raw,
    id: cleanText(raw.id || id, id),
    employeeId: cleanText(raw.employeeId || id, id),
    executiveId: cleanText(raw.executiveId || id, id),
    staffId: cleanText(raw.staffId || id, id),
    loginId: cleanText(raw.loginId || id, id),
    name,
    employeeName: cleanText(raw.employeeName || name, name),
    executiveName: cleanText(raw.executiveName || name, name),
    fullName: cleanText(raw.fullName || name, name),
    email,
    phone,
    mobile: cleanText(raw.mobile || phone, phone),
    role: cleanText(raw.role || raw.department || raw.designation, 'Marketing Executive'),
    department: cleanText(raw.department || raw.role || raw.designation, 'Marketing Executive'),
    designation: cleanText(raw.designation || raw.role || raw.department, 'Marketing Executive'),
    status: cleanText(raw.status, 'Active'),
    active: raw.active !== false,
  };
}

function hasUsefulUser(user = {}) {
  if (!user || typeof user !== 'object') return false;

  const raw = unwrapUserPayload(user) || {};

  const id = cleanText(
    raw.employeeId ||
      raw.executiveId ||
      raw.staffId ||
      raw.loginId ||
      raw.id ||
      raw.userId,
    ''
  );

  const name = cleanText(
    raw.name ||
      raw.employeeName ||
      raw.fullName ||
      raw.executiveName,
    ''
  );

  const email = cleanText(raw.email || raw.employeeEmail, '');
  const phone = cleanText(raw.phone || raw.mobile, '');

  return Boolean(id || name || email || phone);
}

async function readCurrentUserFromStorage() {
  try {
    const entries = await AsyncStorage.multiGet(CURRENT_USER_KEYS);

    for (const [, raw] of entries) {
      if (!raw) continue;

      try {
        const parsed = JSON.parse(raw);
        const user = unwrapUserPayload(parsed);

        if (hasUsefulUser(user)) {
          return normalizeCurrentUser(user);
        }
      } catch (error) {
        // Ignore invalid stored user data.
      }
    }

    return null;
  } catch (error) {
    return null;
  }
}

function extractArrayPayload(parsed) {
  if (Array.isArray(parsed)) return parsed;

  if (!parsed || typeof parsed !== 'object') return [];

  const possibleArrays = [
    parsed.notifications,
    parsed.items,
    parsed.data,
    parsed.records,
    parsed.rows,
  ].filter(Array.isArray);

  if (possibleArrays.length === 0) return [];

  return possibleArrays.sort((a, b) => b.length - a.length)[0];
}

async function readJsonArray(key) {
  try {
    const raw = await AsyncStorage.getItem(key);

    if (!raw) return [];

    const parsed = JSON.parse(raw);
    const rows = extractArrayPayload(parsed);

    return Array.isArray(rows) ? rows : [];
  } catch (error) {
    return [];
  }
}

function getUserId(user = {}) {
  return cleanText(
    user.employeeId ||
      user.executiveId ||
      user.staffId ||
      user.loginId ||
      user.id ||
      user.userId,
    ''
  );
}

function getUserName(user = {}) {
  return cleanText(
    user.name ||
      user.employeeName ||
      user.fullName ||
      user.executiveName,
    ''
  ).toLowerCase();
}

function getUserEmail(user = {}) {
  return cleanText(user.email || user.employeeEmail, '').toLowerCase();
}

function getUserPhone(user = {}) {
  return cleanText(user.phone || user.mobile, '').replace(/\D/g, '');
}

function notificationMatchesUser(notification = {}, user = null) {
  if (!hasUsefulUser(user)) return true;

  const finalUser = normalizeCurrentUser(user);

  const userId = getUserId(finalUser);
  const userName = getUserName(finalUser);
  const userEmail = getUserEmail(finalUser);
  const userPhone = getUserPhone(finalUser);

  const recordId = cleanText(
    notification.userId ||
      notification.employeeId ||
      notification.executiveId ||
      notification.staffId ||
      notification.assignedEmployeeId ||
      notification.targetUserId,
    ''
  );

  const recordName = cleanText(
    notification.employeeName ||
      notification.executiveName ||
      notification.name ||
      notification.targetName,
    ''
  ).toLowerCase();

  const recordEmail = cleanText(
    notification.email ||
      notification.employeeEmail ||
      notification.targetEmail,
    ''
  ).toLowerCase();

  const recordPhone = cleanText(
    notification.phone ||
      notification.mobile ||
      notification.employeePhone ||
      notification.targetPhone,
    ''
  ).replace(/\D/g, '');

  const role = String(notification.role || notification.targetRole || '').toLowerCase();

  if (role && !role.includes('employee') && !role.includes('executive') && !role.includes('marketing')) {
    return false;
  }

  if (userId && recordId && userId === recordId) return true;
  if (userEmail && recordEmail && userEmail === recordEmail) return true;
  if (userPhone && recordPhone && userPhone === recordPhone) return true;
  if (userName && recordName && userName === recordName) return true;

  if (!recordId && !recordName && !recordEmail && !recordPhone) return true;

  return false;
}

async function getUnreadNotificationCount(currentUser = null) {
  let count = 0;

  for (const key of NOTIFICATION_KEYS) {
    const rows = await readJsonArray(key);

    count += rows.filter(item => {
      const unread = item?.read !== true;
      const matches = notificationMatchesUser(item, currentUser);

      return unread && matches;
    }).length;
  }

  return count;
}

function getRouteNames(navigation) {
  const names = new Set();

  try {
    let nav = navigation;

    while (nav) {
      const state = nav.getState?.();

      if (Array.isArray(state?.routeNames)) {
        state.routeNames.forEach(name => names.add(name));
      }

      if (Array.isArray(state?.routes)) {
        state.routes.forEach(route => {
          if (route?.name) names.add(route.name);

          if (Array.isArray(route?.state?.routeNames)) {
            route.state.routeNames.forEach(childName => names.add(childName));
          }

          if (Array.isArray(route?.state?.routes)) {
            route.state.routes.forEach(childRoute => {
              if (childRoute?.name) names.add(childRoute.name);
            });
          }
        });
      }

      nav = nav.getParent?.();
    }
  } catch (error) {
    // Navigation state can be unavailable during first render.
  }

  return Array.from(names);
}

function safeNavigate(navigation, routeCandidates, params = {}) {
  if (!navigation?.navigate || !routeCandidates) return false;

  const candidates = Array.isArray(routeCandidates)
    ? routeCandidates
    : [routeCandidates];

  const routeNames = getRouteNames(navigation);

  const targetRoute =
    routeNames.length === 0
      ? candidates[0]
      : candidates.find(route => routeNames.includes(route));

  if (!targetRoute) return false;

  try {
    navigation.navigate(targetRoute, params);
    return true;
  } catch (error) {
    return false;
  }
}

function safeReset(navigation, routeCandidates, params = {}) {
  if (!navigation) return false;

  const candidates = Array.isArray(routeCandidates)
    ? routeCandidates
    : [routeCandidates];

  const routeNames = getRouteNames(navigation);

  const targetRoute =
    routeNames.length === 0
      ? candidates[0]
      : candidates.find(route => routeNames.includes(route));

  if (!targetRoute) return false;

  try {
    if (navigation.reset) {
      navigation.reset({
        index: 0,
        routes: [{ name: targetRoute, params }],
      });
      return true;
    }

    if (navigation.replace) {
      navigation.replace(targetRoute, params);
      return true;
    }

    navigation.navigate?.(targetRoute, params);
    return true;
  } catch (error) {
    try {
      navigation.navigate?.(targetRoute, params);
      return true;
    } catch (innerError) {
      return false;
    }
  }
}

function goBackSafely(navigation) {
  if (navigation?.canGoBack?.()) {
    navigation.goBack();
    return;
  }

  safeNavigate(navigation, [
    'MEDashboard',
    'MarketingExecutiveDashboard',
    'MarketingExecutiveDashboardScreen',
  ]);
}

export async function logoutMarketingExecutive(navigation) {
  try {
    await AsyncStorage.multiRemove(LOGOUT_KEYS);
  } catch (error) {
    // Ignore storage errors.
  }

  safeReset(navigation, ['Login', 'LoginScreen']);
}

export function ExecutiveScreen({
  navigation,
  title,
  subtitle,
  active = 'Dashboard',
  showBack = true,
  showHeader = true,
  showBottomNav = true,
  children,
  contentContainerStyle,
}) {
  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />

      {showHeader ? (
        <Header navigation={navigation} showBack={showBack} />
      ) : null}

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollBody,
          !showBottomNav && styles.scrollBodyNoBottomNav,
          contentContainerStyle,
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {!!title ? <Text style={styles.title}>{title}</Text> : null}
        {!!subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        {children}
      </ScrollView>

      {showBottomNav ? (
        <MEBottomNavigation navigation={navigation} active={active} />
      ) : null}
    </SafeAreaView>
  );
}

export function Header({ navigation, showBack = true }) {
  const app = useApp();
  const backendUnreadCount = (app.notifications || []).filter(item => !item.read).length;
  const [currentUser, setCurrentUser] = useState(null);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;

      async function loadHeaderData() {
        const storedUser = await readCurrentUserFromStorage();

        if (isActive) {
          setCurrentUser(storedUser);
        }
      }

      loadHeaderData();

      return () => {
        isActive = false;
      };
    }, [])
  );

  function openNotifications() {
    navigation?.navigate?.('Notifications');
  }

  return (
    <View style={styles.header}>
      {showBack ? (
        <TouchableOpacity
          style={styles.backBtn}
          activeOpacity={0.8}
          onPress={() => goBackSafely(navigation)}
        >
          <Ionicons name="arrow-back" size={20} color={COLORS.navy} />
        </TouchableOpacity>
      ) : (
        <View style={styles.backSpacer} />
      )}

      <TouchableOpacity
        activeOpacity={0.85}
        style={styles.brandWrap}
        onPress={() =>
          safeNavigate(
            navigation,
            [
              'MEDashboard',
              'MarketingExecutiveDashboard',
              'MarketingExecutiveDashboardScreen',
            ],
            {
              employee: currentUser,
              user: currentUser,
              employeeId: getUserId(currentUser || {}),
            }
          )
        }
      >
        <View style={styles.logoBubble}>
          <Image source={LOGO} style={styles.logo} resizeMode="contain" />
        </View>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.bell}
        activeOpacity={0.8}
        onPress={openNotifications}
      >
        <Ionicons name="notifications-outline" size={24} color={COLORS.navy} />

        {backendUnreadCount > 0 ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>
              {backendUnreadCount > 9 ? '9+' : backendUnreadCount}
            </Text>
          </View>
        ) : null}
      </TouchableOpacity>
    </View>
  );
}

export function Card({ children, style }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Avatar({ label = 'E', size = 46 }) {
  const finalLabel = cleanText(label, 'E').slice(0, 1).toUpperCase();

  return (
    <View
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
        },
      ]}
    >
      <Text style={[styles.avatarText, { fontSize: size > 50 ? 20 : 15 }]}>
        {finalLabel}
      </Text>
    </View>
  );
}

export function StatCard({
  icon,
  label,
  value,
  bg,
  color,
  onPress,
}) {
  const content = (
    <>
      <View
        style={[
          styles.iconCircle,
          {
            backgroundColor: bg || COLORS.softBlue,
          },
        ]}
      >
        <Ionicons name={icon} size={24} color={color || COLORS.blue} />
      </View>

      <Text style={styles.statLabel} numberOfLines={1}>
        {label}
      </Text>

      <Text style={styles.statValue} numberOfLines={1}>
        {value}
      </Text>
    </>
  );

  if (onPress) {
    return (
      <TouchableOpacity
        activeOpacity={0.85}
        style={styles.statCard}
        onPress={onPress}
      >
        {content}
      </TouchableOpacity>
    );
  }

  return <View style={styles.statCard}>{content}</View>;
}

export function ActionTile({
  icon,
  label,
  bg,
  color,
  onPress,
}) {
  const content = (
    <>
      <View
        style={[
          styles.iconCircle,
          {
            backgroundColor: bg || COLORS.softBlue,
          },
        ]}
      >
        <Ionicons name={icon} size={23} color={color || COLORS.blue} />
      </View>

      <Text style={styles.actionLabel} numberOfLines={2}>
        {label}
      </Text>
    </>
  );

  if (onPress) {
    return (
      <TouchableOpacity
        activeOpacity={0.85}
        style={styles.actionTile}
        onPress={onPress}
      >
        {content}
      </TouchableOpacity>
    );
  }

  return <View style={styles.actionTile}>{content}</View>;
}

export function ProgressBar({ value = 50, color = COLORS.green }) {
  const finalValue = Math.max(0, Math.min(Number(value) || 0, 100));

  return (
    <View style={styles.progressTrack}>
      <View
        style={[
          styles.progressFill,
          {
            width: `${finalValue}%`,
            backgroundColor: color,
          },
        ]}
      />
    </View>
  );
}

export function Pill({ label, type = 'green' }) {
  const map = {
    green: [COLORS.softGreen, COLORS.green],
    blue: [COLORS.softBlue, COLORS.blue],
    purple: [COLORS.softPurple, COLORS.purple],
    orange: [COLORS.softOrange, COLORS.orange],
    red: [COLORS.softRed, COLORS.red],
    gray: ['#F1F5F9', COLORS.muted],
  };

  const [bg, color] = map[type] || map.green;

  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      <Text style={[styles.pillText, { color }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

export function SectionTitle({ title, right }) {
  return (
    <View style={styles.sectionTitleRow}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {right}
    </View>
  );
}

export function FileRow({
  file,
  size,
  buttonLabel,
  onPress,
  color = COLORS.blue,
}) {
  return (
    <View style={styles.fileRow}>
      <View style={[styles.smallIcon, { backgroundColor: COLORS.softRed }]}>
        <Ionicons name="document-text" size={18} color={COLORS.red} />
      </View>

      <View style={styles.fileTextWrap}>
        <Text style={styles.fileName} numberOfLines={1}>
          {cleanText(file, 'Document.pdf')}
        </Text>

        <Text style={styles.fileSize} numberOfLines={1}>
          {cleanText(size, 'PDF')}
        </Text>
      </View>

      {!!buttonLabel ? (
        <TouchableOpacity
          activeOpacity={0.85}
          style={[
            styles.fileButton,
            {
              borderColor: color,
            },
          ]}
          onPress={onPress}
        >
          <Text style={[styles.fileButtonText, { color }]}>
            {buttonLabel}
          </Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

export function InfoLine({ icon, label, value, color = COLORS.blue }) {
  return (
    <View style={styles.infoLine}>
      <View style={[styles.smallIcon, { backgroundColor: `${color}18` }]}>
        <Ionicons name={icon} size={17} color={color} />
      </View>

      <View style={styles.infoTextWrap}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={styles.infoValue} numberOfLines={2}>
          {cleanText(value, '-')}
        </Text>
      </View>
    </View>
  );
}

export const priorityType = priority => {
  const value = String(priority || '').toLowerCase();

  if (value.includes('urgent') || value.includes('high')) return 'red';
  if (value.includes('medium')) return 'orange';
  if (value.includes('low')) return 'green';

  return 'gray';
};

export const statusType = status => {
  const value = String(status || '').toLowerCase();

  if (
    value.includes('open') ||
    value.includes('assigned')
  ) {
    return 'blue';
  }

  if (
    value.includes('completed') ||
    value.includes('submitted') ||
    value.includes('sent') ||
    value.includes('approved') ||
    value.includes('resolved') ||
    value.includes('uploaded')
  ) {
    return 'green';
  }

  if (
    value.includes('pending') ||
    value.includes('review')
  ) {
    return 'orange';
  }

  if (
    value.includes('rejected') ||
    value.includes('needs changes') ||
    value.includes('changes') ||
    value.includes('failed')
  ) {
    return 'red';
  }

  if (value.includes('escalated')) return 'purple';

  return 'gray';
};

export const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },

  scroll: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },

  scrollBody: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 104,
  },

  scrollBodyNoBottomNav: {
    paddingBottom: 22,
  },

  header: {
    minHeight: 78,
    paddingHorizontal: 16,
    paddingTop: 10,
    backgroundColor: COLORS.white,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2F7',
  },

  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F7FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  backSpacer: {
    width: 38,
    height: 38,
    marginRight: 10,
  },

  brandWrap: {
    flex: 1,
    justifyContent: 'center',
  },

  logoBubble: {
    alignSelf: 'flex-start',
    height: 40,
    justifyContent: 'center',
  },

  logo: {
    width: 176,
    height: 32,
  },

  bell: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#F7FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },

  badge: {
    position: 'absolute',
    top: 2,
    right: 2,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.red,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: COLORS.white,
  },

  badgeText: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: '900',
  },

  title: {
    color: COLORS.navy,
    fontSize: 26,
    fontWeight: '900',
    marginTop: 6,
  },

  subtitle: {
    color: COLORS.muted,
    fontSize: 13,
    lineHeight: 21,
    marginTop: 6,
    marginBottom: 14,
    fontWeight: '600',
  },

  card: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 16,
    marginBottom: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.05,
    shadowRadius: 14,
    elevation: 2,
  },

  statCard: {
    flex: 1,
    minHeight: 116,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 4,
    paddingVertical: 12,
    paddingHorizontal: 6,
  },

  iconCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },

  statLabel: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },

  statValue: {
    color: COLORS.navy,
    fontSize: 25,
    fontWeight: '900',
    marginTop: 5,
  },

  actionTile: {
    flex: 1,
    minHeight: 94,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 16,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    margin: 4,
    padding: 8,
  },

  actionLabel: {
    color: COLORS.navy,
    fontSize: 11,
    fontWeight: '800',
    textAlign: 'center',
  },

  avatar: {
    backgroundColor: COLORS.softBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },

  avatarText: {
    color: COLORS.navy,
    fontWeight: '900',
  },

  pill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },

  pillText: {
    fontSize: 11,
    fontWeight: '900',
  },

  progressTrack: {
    flex: 1,
    height: 7,
    borderRadius: 999,
    backgroundColor: '#E8EDF4',
    overflow: 'hidden',
  },

  progressFill: {
    height: '100%',
    borderRadius: 999,
  },

  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },

  sectionTitle: {
    color: COLORS.navy,
    fontSize: 17,
    fontWeight: '900',
    flex: 1,
  },

  smallIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  fileRow: {
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 14,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
  },

  fileTextWrap: {
    flex: 1,
  },

  fileName: {
    color: COLORS.navy,
    fontWeight: '900',
    fontSize: 13,
  },

  fileSize: {
    color: COLORS.muted,
    fontWeight: '700',
    marginTop: 2,
    fontSize: 11,
  },

  fileButton: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },

  fileButtonText: {
    fontWeight: '900',
    fontSize: 12,
  },

  infoLine: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
  },

  infoTextWrap: {
    flex: 1,
  },

  infoLabel: {
    color: COLORS.muted,
    fontWeight: '700',
    fontSize: 12,
  },

  infoValue: {
    color: COLORS.navy,
    fontWeight: '900',
    marginTop: 2,
    lineHeight: 18,
  },

  primaryButton: {
    minHeight: 48,
    borderRadius: 13,
    backgroundColor: COLORS.blue,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginBottom: 12,
  },

  primaryButtonText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '900',
    marginLeft: 8,
  },

  outlineButton: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.green,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    flex: 1,
    marginHorizontal: 4,
  },

  outlineText: {
    color: COLORS.green,
    fontSize: 13,
    fontWeight: '900',
    marginLeft: 6,
  },
});