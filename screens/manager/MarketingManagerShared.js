

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  StatusBar,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import {
  COLORS as BASE_COLORS,
  Card,
  Header,
  StatCard,
  SectionTitle as BaseSectionTitle,
  styles as baseStyles,
} from './MMCommon';

import MarketingManagerBottomNavigation from '../../navigation/MarketingManagerBottomNavigation';

export const COLORS = {
  ...BASE_COLORS,

  navy: BASE_COLORS.navy || '#082B5F',
  text: BASE_COLORS.text || '#172B4D',
  muted: BASE_COLORS.muted || '#6B7890',
  green: BASE_COLORS.green || '#00A86B',
  teal: BASE_COLORS.teal || BASE_COLORS.green || '#00A86B',
  blue: BASE_COLORS.blue || '#0B7BEF',
  purple: BASE_COLORS.purple || '#7C4DFF',
  orange: BASE_COLORS.orange || '#F59E0B',
  red: BASE_COLORS.red || '#EF4444',
  bg: BASE_COLORS.bg || '#F7FAFC',
  white: BASE_COLORS.white || '#FFFFFF',
  line: BASE_COLORS.line || '#E5EAF2',

  softBlue: BASE_COLORS.softBlue || '#EAF4FF',
  softGreen: BASE_COLORS.softGreen || '#E8F8F0',
  softPurple: BASE_COLORS.softPurple || '#F1EAFF',
  softOrange: BASE_COLORS.softOrange || '#FFF4DE',
  softRed: BASE_COLORS.softRed || '#FFECEE',

  blueSoft: BASE_COLORS.softBlue || '#EAF4FF',
  greenSoft: BASE_COLORS.softGreen || '#E8F8F0',
  purpleSoft: BASE_COLORS.softPurple || '#F1EAFF',
  orangeSoft: BASE_COLORS.softOrange || '#FFF4DE',
  redSoft: BASE_COLORS.softRed || '#FFECEE',
  mintSoft: BASE_COLORS.softGreen || '#E8F8F0',
};

export const MANAGER_PROFILE_IMAGE =
  'https://placehold.co/160x160/EAF8F7/082B5F/png?text=AR';

export function ManagerShell({
  navigation,
  active = 'Home',
  children,
  hideBack = false,
  showHeader,
  showBottomNav = true,
  scrollEnabled = true,
  contentContainerStyle,
  bodyStyle,
}) {
  const shouldShowHeader =
    typeof showHeader === 'boolean' ? showHeader : !hideBack;

  const content = (
    <View style={[shellStyles.content, contentContainerStyle]}>{children}</View>
  );

  return (
    <SafeAreaView style={shellStyles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.bg} />

      {shouldShowHeader ? (
        <Header navigation={navigation} showBack={!hideBack} />
      ) : null}

      {scrollEnabled ? (
        <ScrollView
          style={[shellStyles.body, bodyStyle]}
          contentContainerStyle={shellStyles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {content}
        </ScrollView>
      ) : (
        <View style={[shellStyles.body, bodyStyle]}>{content}</View>
      )}

      {showBottomNav ? (
        <MarketingManagerBottomNavigation navigation={navigation} active={active} />
      ) : null}
    </SafeAreaView>
  );
}

export function PageTitle({ title, subtitle }) {
  return (
    <View style={styles.pageTitleWrap}>
      <Text style={styles.pageTitle}>{title}</Text>
      {!!subtitle && <Text style={styles.pageSubtitle}>{subtitle}</Text>}
    </View>
  );
}

export function StatGrid({ stats = [] }) {
  return (
    <View style={styles.statGrid}>
      {stats.map((item, index) => (
        <StatCard
          key={item.id || item.label || `stat-${index}`}
          icon={item.icon}
          label={item.label}
          value={item.value}
          bg={item.bg}
          color={item.color}
          onPress={item.onPress}
        />
      ))}
    </View>
  );
}

export function InsightLine({ icon, color, bg, text }) {
  return (
    <View style={styles.insightLine}>
      <View
        style={[
          styles.insightIcon,
          {
            backgroundColor: bg || COLORS.softBlue,
          },
        ]}
      >
        <Ionicons name={icon} size={16} color={color || COLORS.blue} />
      </View>

      <Text style={styles.insightText}>{text}</Text>
    </View>
  );
}

export function QuickTile({
  icon,
  label,
  onPress,
  bg = COLORS.softGreen,
  color = COLORS.green,
}) {
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      style={styles.quickTile}
      onPress={onPress}
      disabled={!onPress}
    >
      <View style={[styles.quickTileIcon, { backgroundColor: bg }]}>
        <Ionicons name={icon} size={18} color={color} />
      </View>

      <Text style={styles.quickTileLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

export function ActionBar({ items = [] }) {
  return (
    <View style={styles.actionBar}>
      {items.map((item, index) => (
        <TouchableOpacity
          key={item.id || item.label || `action-${index}`}
          activeOpacity={0.85}
          style={styles.actionChip}
          onPress={item.onPress}
          disabled={!item.onPress}
        >
          <Ionicons
            name={item.icon}
            size={16}
            color={item.color || COLORS.green}
          />

          <Text
            style={[
              styles.actionChipText,
              item.color ? { color: item.color } : null,
            ]}
          >
            {item.label}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

export { Card, StatCard, BaseSectionTitle as SectionTitle };

export const styles = {
  ...baseStyles,

  pageTitleWrap: {
    marginBottom: 16,
  },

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
    marginHorizontal: -5,
    marginBottom: 4,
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
    marginHorizontal: 5,
    marginBottom: 10,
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
    marginHorizontal: -6,
    marginBottom: 8,
  },

  analyticsCard: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 16,
    marginHorizontal: 6,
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

  scrollContent: {
    flexGrow: 1,
  },

  content: {
    paddingBottom: 96,
  },
});