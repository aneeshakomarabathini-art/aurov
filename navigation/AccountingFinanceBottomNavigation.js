import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const COLORS = {
  text: '#6A768F',
  navy: '#051945',
  line: '#E7EAF1',
  white: '#FFFFFF',
};

const TABS = [
  { label: 'Payments', icon: 'wallet', outline: 'wallet-outline', route: 'CustomerPayments' },
  { label: 'Reports', icon: 'bar-chart', outline: 'bar-chart-outline', route: 'FinancialReports' },
  { label: 'Check In', icon: 'finger-print', outline: 'finger-print-outline', route: 'MyCheckIn' },
  { label: 'Profile', icon: 'person-circle', outline: 'person-circle-outline', route: 'FinanceProfile' },
];

export default function AccountingFinanceBottomNavigation({
  navigation,
  active = 'Payments',
}) {
  const { width } = useWindowDimensions();
  const compact = width < 430;
  const activeIndex = Math.max(0, TABS.findIndex(tab => tab.label === active));
  const activeLineLeft = `${(activeIndex + 0.5) * (100 / TABS.length)}%`;

  return (
    <View style={[styles.bottomNav, compact && styles.bottomNavCompact]}>
      <View
        style={[
          styles.activeLine,
          compact && styles.activeLineCompact,
          { left: activeLineLeft },
        ]}
      />

      {TABS.map(tab => {
        const isActive = active === tab.label;

        return (
          <TouchableOpacity
            key={tab.label}
            activeOpacity={0.85}
            style={styles.tabItem}
            onPress={() => {
              if (!isActive) {
                navigation?.navigate?.(tab.route, tab.label === 'Check In' ? { portal: 'finance' } : undefined);
              }
            }}
          >
            <Ionicons
              name={isActive ? tab.icon : tab.outline}
              size={compact ? 24 : 27}
              color={isActive ? COLORS.navy : COLORS.text}
            />
            <Text
              style={[
                styles.tabLabel,
                compact && styles.tabLabelCompact,
                isActive && styles.tabLabelActive,
              ]}
              numberOfLines={1}
            >
              {tab.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bottomNav: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: Platform.OS === 'ios' ? 88 : 80,
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingBottom: Platform.OS === 'ios' ? 18 : 8,
  },
  bottomNavCompact: {
    height: Platform.OS === 'ios' ? 84 : 76,
    paddingBottom: Platform.OS === 'ios' ? 16 : 7,
  },
  activeLine: {
    position: 'absolute',
    top: 0,
    width: 58,
    height: 5,
    borderRadius: 3,
    backgroundColor: COLORS.navy,
    transform: [{ translateX: -29 }],
  },
  activeLineCompact: {
    width: 42,
    transform: [{ translateX: -21 }],
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 8,
  },
  tabLabel: {
    marginTop: 5,
    color: COLORS.text,
    fontSize: 11.5,
    fontWeight: '500',
  },
  tabLabelCompact: {
    marginTop: 3,
    fontSize: 9.8,
  },
  tabLabelActive: {
    color: COLORS.navy,
    fontWeight: '800',
  },
});
