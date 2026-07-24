


import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const COLORS = {
  green: '#00A86B',
  navy: '#082B5F',
  muted: '#6B7890',
  line: '#E5EAF2',
  white: '#FFFFFF',
};

const TABS = [
  {
    label: 'Home',
    route: 'MarketingManagerDashboard',
    icon: 'home-outline',
    activeIcon: 'home',
  },
  {
    label: 'Work',
    route: 'MMAssignPDFWork',
    icon: 'briefcase-outline',
    activeIcon: 'briefcase',
  },
  {
    label: 'Reports',
    route: 'MMExecutivePerformance',
    icon: 'bar-chart-outline',
    activeIcon: 'bar-chart',
  },
  {
    label: 'Check In',
    route: 'MyCheckIn',
    icon: 'finger-print-outline',
    activeIcon: 'finger-print',
  },
  {
    label: 'More',
    route: 'MarketingManagerProfile',
    icon: 'ellipsis-horizontal-circle-outline',
    activeIcon: 'ellipsis-horizontal-circle',
  },
];

function TabIcon({ tab, active }) {
  const color = active ? COLORS.green : COLORS.muted;

  return (
    <Ionicons
      name={active ? tab.activeIcon : tab.icon}
      size={23}
      color={color}
    />
  );
}

export default function MarketingManagerBottomNavigation({
  navigation,
  active = 'Home',
}) {
  const onPressTab = route => {
    if (!navigation) return;
    navigation.navigate(route);
  };

  return (
    <View style={styles.wrap}>
      {TABS.map(tab => {
        const isActive = tab.label === active;
        return (
          <TouchableOpacity
            key={tab.label}
            activeOpacity={0.8}
            style={styles.tab}
            onPress={() => onPressTab(tab.route)}
          >
            {isActive && <View style={styles.activeLine} />}
            <TabIcon tab={tab} active={isActive} />
            <Text style={[styles.label, isActive && styles.activeLabel]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    height: 72,
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingBottom: 8,
  },
  tab: {
    flex: 1,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeLine: {
    position: 'absolute',
    top: 0,
    width: 42,
    height: 4,
    borderRadius: 4,
    backgroundColor: COLORS.green,
  },
  label: {
    marginTop: 4,
    fontSize: 11,
    color: COLORS.muted,
    fontWeight: '700',
  },
  activeLabel: {
    color: COLORS.green,
  },
});
