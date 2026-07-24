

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

import MarketingManagerBottomNavigation from '../../navigation/MarketingManagerBottomNavigation';

const LOGO = require('../../assets/images/homelogo.png');

export const COLORS = {
  navy: '#082B5F',
  text: '#172B4D',
  muted: '#6B7890',
  green: '#00A86B',
  teal: '#00A86B',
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
  'MM_MANAGER_NOTIFICATIONS',
];

export const executivesSeed = [];
export const assignmentsSeed = [];
export const leavesSeed = [];
export const issuesSeed = [];

function extractArrayPayload(parsed) {
  if (Array.isArray(parsed)) return parsed;

  if (!parsed || typeof parsed !== 'object') return [];

  const possibleArrays = [
    parsed.notifications,
    parsed.items,
    parsed.data,
    parsed.records,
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

async function getUnreadNotificationCount() {
  let count = 0;

  for (const key of NOTIFICATION_KEYS) {
    const rows = await readJsonArray(key);
    count += rows.filter(item => item?.read !== true).length;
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
            route.state.routeNames.forEach(name => names.add(name));
          }

          if (Array.isArray(route?.state?.routes)) {
            route.state.routes.forEach(child => {
              if (child?.name) names.add(child.name);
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

export function ManagerScreen({
  navigation,
  title,
  subtitle,
  active = 'Home',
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
        {!!title && <Text style={styles.title}>{title}</Text>}
        {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
        {children}
      </ScrollView>

      {showBottomNav ? (
        <MarketingManagerBottomNavigation navigation={navigation} active={active} />
      ) : null}
    </SafeAreaView>
  );
}

export function Header({ navigation, showBack = false }) {
  const app = useApp();
  const backendUnreadCount = (app.notifications || []).filter(item => !item.read).length;
  function handleBack() {
    if (navigation?.canGoBack?.()) {
      navigation.goBack();
      return;
    }

    safeNavigate(navigation, 'MarketingManagerDashboard');
  }

  function handleNotifications() {
    navigation?.navigate?.('Notifications');
  }

  return (
    <View style={styles.header}>
      {showBack ? (
        <TouchableOpacity
          style={styles.backBtn}
          activeOpacity={0.8}
          onPress={handleBack}
        >
          <Ionicons name="arrow-back" size={20} color={COLORS.navy} />
        </TouchableOpacity>
      ) : (
        <View style={styles.backSpacer} />
      )}

      <TouchableOpacity
        activeOpacity={0.85}
        style={styles.brandWrap}
        onPress={() => safeNavigate(navigation, 'MarketingManagerDashboard')}
      >
        <View style={styles.logoBubble}>
          <Image source={LOGO} style={styles.logo} resizeMode="contain" />
        </View>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.bell}
        activeOpacity={0.8}
        onPress={handleNotifications}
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

export function StatCard({
  icon,
  label,
  value,
  bg,
  color,
  onPress,
}) {
  const Wrapper = onPress ? TouchableOpacity : View;

  return (
    <Wrapper
      activeOpacity={0.85}
      style={styles.statCard}
      onPress={onPress}
    >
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
    </Wrapper>
  );
}

export function ActionTile({
  icon,
  label,
  bg,
  color,
  onPress,
}) {
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      style={styles.actionTile}
      onPress={onPress}
      disabled={!onPress}
    >
      <View
        style={[
          styles.iconCircle,
          {
            backgroundColor: bg || COLORS.softGreen,
          },
        ]}
      >
        <Ionicons name={icon} size={23} color={color || COLORS.green} />
      </View>

      <Text style={styles.actionLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

export function Avatar({ label, size = 42 }) {
  const finalLabel = String(label || 'A').slice(0, 1).toUpperCase();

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
      <Text style={[styles.avatarText, { fontSize: size > 48 ? 20 : 15 }]}>
        {finalLabel}
      </Text>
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

export function SectionTitle({ title, right }) {
  return (
    <View style={styles.sectionTitleRow}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {right}
    </View>
  );
}

export function FieldRow({
  icon,
  label,
  value,
  color = COLORS.blue,
  required,
}) {
  return (
    <View style={styles.fieldRow}>
      <View
        style={[
          styles.smallIcon,
          {
            backgroundColor: `${color}18`,
          },
        ]}
      >
        <Ionicons name={icon} size={18} color={color} />
      </View>

      <View style={styles.fieldContent}>
        <Text style={styles.fieldLabel}>
          {label}
          {required ? <Text style={styles.requiredText}> *</Text> : null}
        </Text>

        <View style={styles.inputBox}>
          <Text
            style={[
              styles.inputText,
              !value && styles.placeholderText,
            ]}
            numberOfLines={1}
          >
            {value || `Enter ${String(label || '').toLowerCase()}`}
          </Text>
        </View>
      </View>
    </View>
  );
}

export function RowItem({
  left,
  title,
  sub,
  right,
  onPress,
}) {
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      style={styles.rowItem}
      onPress={onPress}
      disabled={!onPress}
    >
      {left}

      <View style={styles.rowTextWrap}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {title}
        </Text>

        {!!sub && (
          <Text style={styles.rowSub} numberOfLines={2}>
            {sub}
          </Text>
        )}
      </View>

      {right}

      {onPress ? (
        <Ionicons name="chevron-forward" size={20} color={COLORS.muted} />
      ) : null}
    </TouchableOpacity>
  );
}

export const statusColor = status => {
  const value = String(status || '').toLowerCase();

  if (
    value.includes('approved') ||
    value.includes('ready') ||
    value.includes('active') ||
    value.includes('completed') ||
    value.includes('submitted') ||
    value.includes('verified')
  ) {
    return 'green';
  }

  if (
    value.includes('pending') ||
    value.includes('review') ||
    value.includes('assigned') ||
    value.includes('open')
  ) {
    return 'orange';
  }

  if (
    value.includes('needs changes') ||
    value.includes('rejected') ||
    value.includes('inactive') ||
    value.includes('failed')
  ) {
    return 'red';
  }

  if (value.includes('sent')) return 'blue';
  if (value.includes('escalated')) return 'purple';

  return 'gray';
};

export const priorityColor = priority => {
  const value = String(priority || '').toLowerCase();

  if (value.includes('urgent') || value.includes('high')) return 'red';
  if (value.includes('medium')) return 'orange';
  if (value.includes('low')) return 'green';

  return 'gray';
};

export const statusType = statusColor;
export const priorityType = priorityColor;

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
    marginBottom: 4,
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

  fieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },

  fieldContent: {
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

  fieldLabel: {
    color: COLORS.navy,
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 5,
  },

  requiredText: {
    color: COLORS.red,
  },

  inputBox: {
    height: 42,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 11,
    paddingHorizontal: 12,
    justifyContent: 'center',
    backgroundColor: COLORS.white,
  },

  inputText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
  },

  placeholderText: {
    color: '#9AA6B8',
  },

  rowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 62,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },

  rowTextWrap: {
    flex: 1,
  },

  rowTitle: {
    color: COLORS.navy,
    fontSize: 14,
    fontWeight: '900',
  },

  rowSub: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 3,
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