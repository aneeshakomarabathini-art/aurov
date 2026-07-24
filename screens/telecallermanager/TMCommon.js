import React from 'react';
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
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../../context/AppContext';

import TMBottomNavigation from '../../navigation/TelecallerManagerBottomNavigation';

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

export const executivesSeed = [];

export const assignmentsSeed = [];

export const leavesSeed = [];

export const issuesSeed = [];

export function ManagerScreen({
  navigation,
  title,
  subtitle,
  active = 'Home',
  showBack = true,
  children,
}) {
  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />
      <Header navigation={navigation} showBack={showBack} />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollBody}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>{title}</Text>
        {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
        {children}
      </ScrollView>
      <TMBottomNavigation navigation={navigation} active={active} />
    </SafeAreaView>
  );
}

export function Header({ navigation, showBack = false }) {
  const app = useApp();
  const unreadCount = (app.notifications || []).filter(item => !item.read).length;
  return (
    <View style={styles.header}>
      {showBack ? (
        <TouchableOpacity
          style={styles.backBtn}
          activeOpacity={0.8}
          onPress={() => {
            if (navigation?.canGoBack?.()) navigation.goBack();
            else navigation?.navigate?.('MarketingManagerDashboard');
          }}
        >
          <Ionicons name="arrow-back" size={20} color={COLORS.navy} />
        </TouchableOpacity>
      ) : (
        <View style={styles.backSpacer} />
      )}

      <View style={styles.brandWrap}>
        <View style={styles.logoBubble}>
          <Image source={LOGO} style={styles.logo} resizeMode="contain" />
        </View>
      </View>

      <TouchableOpacity style={styles.bell} activeOpacity={0.8} onPress={() => navigation?.navigate?.('Notifications')}>
        <Ionicons name="notifications-outline" size={24} color={COLORS.navy} />
        {unreadCount > 0 ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
          </View>
        ) : null}
      </TouchableOpacity>
    </View>
  );
}

export function Card({ children, style }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function StatCard({ icon, label, value, bg, color }) {
  return (
    <View style={styles.statCard}>
      <View style={[styles.iconCircle, { backgroundColor: bg || COLORS.softBlue }]}>
        <Ionicons name={icon} size={24} color={color || COLORS.blue} />
      </View>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

export function ActionTile({ icon, label, bg, color, onPress }) {
  return (
    <TouchableOpacity activeOpacity={0.85} style={styles.actionTile} onPress={onPress}>
      <View style={[styles.iconCircle, { backgroundColor: bg || COLORS.softGreen }]}>
        <Ionicons name={icon} size={23} color={color || COLORS.green} />
      </View>
      <Text style={styles.actionLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

export function Avatar({ label, size = 42 }) {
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
        {label?.slice(0, 1) || 'A'}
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
      <Text style={[styles.pillText, { color }]}>{label}</Text>
    </View>
  );
}

export function ProgressBar({ value = 50, color = COLORS.green }) {
  return (
    <View style={styles.progressTrack}>
      <View style={[styles.progressFill, { width: `${value}%`, backgroundColor: color }]} />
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

export function FieldRow({ icon, label, value, color = COLORS.blue, required }) {
  return (
    <View style={styles.fieldRow}>
      <View style={[styles.smallIcon, { backgroundColor: `${color}18` }]}>
        <Ionicons name={icon} size={18} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.fieldLabel}>
          {label} {required ? <Text style={{ color: COLORS.red }}>*</Text> : null}
        </Text>
        <View style={styles.inputBox}>
          <Text style={[styles.inputText, !value && { color: '#9AA6B8' }]}>
            {value || `Enter ${label.toLowerCase()}`}
          </Text>
        </View>
      </View>
    </View>
  );
}

export function RowItem({ left, title, sub, right, onPress }) {
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      style={styles.rowItem}
      onPress={onPress}
      disabled={!onPress}
    >
      {left}
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle}>{title}</Text>
        {!!sub && <Text style={styles.rowSub}>{sub}</Text>}
      </View>
      {right}
      {onPress && <Ionicons name="chevron-forward" size={20} color={COLORS.muted} />}
    </TouchableOpacity>
  );
}

export const statusColor = status => {
  if (status === 'Approved' || status === 'Ready' || status === 'Active') return 'green';
  if (status === 'Pending' || status === 'Pending Review') return 'orange';
  if (status === 'Needs Changes' || status === 'Rejected' || status === 'Inactive') return 'red';
  if (status === 'Sent') return 'blue';
  if (status === 'Escalated') return 'purple';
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
    paddingBottom: 18,
  },
  header: {
    height: 78,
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
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.red,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: COLORS.white,
    fontSize: 11,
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
  fieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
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
  rowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 62,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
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

