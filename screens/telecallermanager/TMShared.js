import React from 'react';
import { View, Text, StyleSheet, SafeAreaView, ScrollView, StatusBar } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import {
  COLORS as BASE_COLORS,
  Card,
  Header,
  StatCard,
  SectionTitle as BaseSectionTitle,
  styles as baseStyles,
} from './TMCommon';
import TMBottomNavigation from '../../navigation/TelecallerManagerBottomNavigation';

export const COLORS = {
  ...BASE_COLORS,
  blueSoft: BASE_COLORS.softBlue,
  greenSoft: BASE_COLORS.softGreen,
  purpleSoft: BASE_COLORS.softPurple,
  orangeSoft: BASE_COLORS.softOrange,
  redSoft: BASE_COLORS.softRed,
  mintSoft: BASE_COLORS.softGreen,
};

export const MANAGER_PROFILE_IMAGE =
  'https://placehold.co/160x160/EAF8F7/082B5F/png?text=AR';

export function ManagerShell({ navigation, active = 'Home', children }) {
  return (
    <SafeAreaView style={shellStyles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.bg} />
      <Header navigation={navigation} />
      <ScrollView style={shellStyles.body} contentContainerStyle={shellStyles.content}>
        {children}
      </ScrollView>
      <TMBottomNavigation navigation={navigation} active={active} />
    </SafeAreaView>
  );
}

export function PageTitle({ title, subtitle }) {
  return (
    <View style={{ marginBottom: 16 }}>
      <Text style={styles.pageTitle}>{title}</Text>
      {!!subtitle && <Text style={styles.pageSubtitle}>{subtitle}</Text>}
    </View>
  );
}

export function StatGrid({ stats = [] }) {
  return (
    <View style={styles.statGrid}>
      {stats.map(item => (
        <StatCard
          key={item.label}
          icon={item.icon}
          label={item.label}
          value={item.value}
          bg={item.bg}
          color={item.color}
        />
      ))}
    </View>
  );
}

export function InsightLine({ icon, color, bg, text }) {
  return (
    <View style={styles.insightLine}>
      <View style={[styles.insightIcon, { backgroundColor: bg || COLORS.softBlue }]}>
        <Ionicons name={icon} size={16} color={color || COLORS.blue} />
      </View>
      <Text style={styles.insightText}>{text}</Text>
    </View>
  );
}

export function QuickTile({ icon, label, onPress }) {
  return (
    <View style={styles.quickTile}>
      <View style={styles.quickTileIcon}>
        <Ionicons name={icon} size={18} color={COLORS.green} />
      </View>
      <Text style={styles.quickTileLabel}>{label}</Text>
    </View>
  );
}

export function ActionBar({ items = [] }) {
  return (
    <View style={styles.actionBar}>
      {items.map(item => (
        <View key={item.label} style={styles.actionChip}>
          <Ionicons name={item.icon} size={16} color={COLORS.green} />
          <Text style={styles.actionChipText}>{item.label}</Text>
        </View>
      ))}
    </View>
  );
}

export { Card, StatCard, BaseSectionTitle as SectionTitle };

export const styles = {
  ...baseStyles,
  pageTitle: {
    color: COLORS.navy,
    fontSize: 24,
    fontWeight: '900',
    marginBottom: 4,
  },
  pageSubtitle: {
    color: COLORS.muted,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 19,
  },
  statGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 16,
  },
  insightLine: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  insightIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  insightText: {
    flex: 1,
    color: COLORS.navy,
    fontSize: 12.5,
    fontWeight: '700',
    lineHeight: 17,
  },
  quickTile: {
    flex: 1,
    minHeight: 80,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
    margin: 6,
    backgroundColor: COLORS.white,
  },
  quickTileIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.softGreen,
    marginBottom: 6,
  },
  quickTileLabel: {
    color: COLORS.navy,
    fontSize: 11,
    fontWeight: '800',
    textAlign: 'center',
  },
  actionBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  actionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: COLORS.white,
  },
  actionChipText: {
    marginLeft: 6,
    color: COLORS.navy,
    fontSize: 12,
    fontWeight: '800',
  },
  funnelCard: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 16,
    marginBottom: 16,
  },
  funnelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  funnelBar: {
    height: 34,
    borderRadius: 17,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  funnelIconWrap: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  funnelLabel: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '800',
    flexShrink: 1,
  },
  funnelValue: {
    width: 34,
    textAlign: 'right',
    color: COLORS.navy,
    fontWeight: '900',
  },
  analyticsGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 8,
  },
  analyticsCard: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 16,
  },
  halfCard: {
    flex: 1,
  },
  analyticsTitle: {
    color: COLORS.navy,
    fontSize: 16,
    fontWeight: '900',
    marginBottom: 12,
  },
  sourceBlock: {
    marginBottom: 12,
  },
  sourceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  sourceIconWrap: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  sourceLabel: {
    flex: 1,
    color: COLORS.navy,
    fontSize: 12,
    fontWeight: '700',
  },
  sourceValue: {
    color: COLORS.navy,
    fontSize: 12,
    fontWeight: '900',
  },
  barTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: '#E9EEF5',
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 999,
  },
};

const shellStyles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  body: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  content: {
    paddingBottom: 16,
  },
});

