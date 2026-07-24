import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const COLORS = {
  navy: '#082B5F',
  teal: '#008B8B',
  muted: '#667085',
  line: '#E2E8F0',
  white: '#FFFFFF',
};

const TABS = [
  {
    key: 'Dashboard',
    label: 'Dashboard',
    icon: 'home-outline',
    route: 'HRDashboard',
  },
  {
    key: 'Attendance',
    label: 'Attendance',
    icon: 'calendar-number-outline',
    route: 'HRMonthlyAttendance',
  },
  {
    key: 'Leave',
    label: 'Leave',
    icon: 'calendar-outline',
    route: 'HRLeaveRequests',
  },
  {
    key: 'CheckIn',
    label: 'Check In',
    icon: 'finger-print-outline',
    route: 'MyCheckIn',
  },
  {
    key: 'More',
    label: 'More',
    icon: 'grid-outline',
    route: 'HRProfile',
  },
];

export default function HRBottomNavigation({ navigation, active = 'Dashboard' }) {
  const goTo = item => {
    if (active === item.key) return;

    if (navigation?.navigate) {
      navigation.navigate(item.route);
      return;
    }

    const parent = navigation?.getParent?.();
    if (parent?.navigate) {
      parent.navigate(item.route);
      return;
    }
  };

  return (
    <View style={styles.wrapper}>
      {TABS.map(item => {
        const isActive = active === item.key;

        return (
          <TouchableOpacity
            key={item.key}
            activeOpacity={0.85}
            style={styles.tabItem}
            onPress={() => goTo(item)}
          >
            <Ionicons
              name={item.icon}
              size={20}
              color={isActive ? COLORS.teal : COLORS.navy}
            />

            <Text style={[styles.tabText, isActive && styles.tabTextActive]}>
              {item.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    minHeight: Platform.OS === 'ios' ? 78 : 70,
    paddingTop: 8,
    paddingBottom: Platform.OS === 'ios' ? 18 : 8,
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    shadowColor: '#0B1F3D',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -4 },
    elevation: 8,
  },

  tabItem: {
    width: '20%',
    alignItems: 'center',
    justifyContent: 'center',
  },

  tabText: {
    marginTop: 4,
    color: COLORS.navy,
    fontSize: 10,
    fontWeight: '800',
  },

  tabTextActive: {
    color: COLORS.teal,
    fontWeight: '900',
  },
});
