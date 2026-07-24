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
import { useApp } from '../../../context/AppContext';

import EmployeeBottomNavigation from '../../../navigation/EmployeeBottomNavigation';
const LOGO = require('../../../assets/images/homelogo.png');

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

export const assignedTasksSeed = [];

export const submissionsSeed = [];

export const leaveHistorySeed = [];

export const issueHistorySeed = [];

export function ExecutiveScreen({
  navigation,
  title,
  subtitle,
  active = 'Dashboard',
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

      <EmployeeBottomNavigation navigation={navigation} active={active} />
    </SafeAreaView>
  );
}

export function Header({ navigation, showBack = true }) {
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
            else navigation?.navigate?.('MEDashboard');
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

export function Avatar({ label = 'K', size = 46 }) {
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
        {label.slice(0, 1)}
      </Text>
    </View>
  );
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
      <View style={[styles.iconCircle, { backgroundColor: bg || COLORS.softBlue }]}>
        <Ionicons name={icon} size={23} color={color || COLORS.blue} />
      </View>
      <Text style={styles.actionLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

export function ProgressBar({ value = 50, color = COLORS.green }) {
  return (
    <View style={styles.progressTrack}>
      <View style={[styles.progressFill, { width: `${value}%`, backgroundColor: color }]} />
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

export function SectionTitle({ title, right }) {
  return (
    <View style={styles.sectionTitleRow}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {right}
    </View>
  );
}

export function FileRow({ file, size, buttonLabel, onPress, color = COLORS.blue }) {
  return (
    <View
      style={{
        borderWidth: 1,
        borderColor: COLORS.line,
        borderRadius: 14,
        padding: 12,
        flexDirection: 'row',
        alignItems: 'center',
      }}
    >
      <View style={[styles.smallIcon, { backgroundColor: COLORS.softRed }]}>
        <Ionicons name="document-text" size={18} color={COLORS.red} />
      </View>

      <View style={{ flex: 1 }}>
        <Text style={{ color: COLORS.navy, fontWeight: '900' }}>{file}</Text>
        <Text style={{ color: COLORS.muted, fontWeight: '700', marginTop: 2 }}>{size}</Text>
      </View>

      {!!buttonLabel && (
        <TouchableOpacity
          activeOpacity={0.85}
          style={{
            borderWidth: 1,
            borderColor: color,
            borderRadius: 10,
            paddingHorizontal: 13,
            paddingVertical: 8,
          }}
          onPress={onPress}
        >
          <Text style={{ color, fontWeight: '900', fontSize: 12 }}>{buttonLabel}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

export function InfoLine({ icon, label, value, color = COLORS.blue }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10 }}>
      <View style={[styles.smallIcon, { backgroundColor: `${color}18` }]}>
        <Ionicons name={icon} size={17} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: COLORS.muted, fontWeight: '700', fontSize: 12 }}>{label}</Text>
        <Text style={{ color: COLORS.navy, fontWeight: '900', marginTop: 2 }}>{value}</Text>
      </View>
    </View>
  );
}

export const priorityType = priority => {
  if (priority === 'High') return 'red';
  if (priority === 'Medium') return 'orange';
  if (priority === 'Low') return 'green';
  return 'gray';
};

export const statusType = status => {
  if (status === 'Open') return 'blue';
  if (status === 'Completed') return 'green';
  if (status === 'Sent') return 'green';
  if (status === 'Pending') return 'orange';
  if (status === 'Approved') return 'green';
  if (status === 'Rejected') return 'red';
  if (status === 'Escalated') return 'purple';
  if (status === 'Resolved') return 'green';
  if (status === 'Needs Changes') return 'red';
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
  smallIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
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
