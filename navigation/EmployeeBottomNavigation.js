import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const COLORS = {
  green: '#00A86B',
  navy: '#082B5F',
  muted: '#6B7890',
  line: '#E5EAF2',
  white: '#FFFFFF',
  softGreen: '#EAF8F0',
};

const TABS = [
  {
    key: 'Dashboard',
    label: 'Home',
    route: 'SEDashboard',
    icon: 'home-outline',
    activeIcon: 'home',
  },
  {
    key: 'Tasks',
    label: 'Tasks',
    route: 'SEAssignedTasks',
    icon: 'list-outline',
    activeIcon: 'list',
  },
  {
    key: 'Submit',
    label: 'Submit',
    route: 'SESubmitCompletedWork',
    icon: 'cloud-upload-outline',
    activeIcon: 'cloud-upload',
  },
  

  {
    key: 'CheckIn',
    label: 'Check In',
    route: 'MyCheckIn',
    icon: 'finger-print-outline',
    activeIcon: 'finger-print',
  },
  {
    key: 'Profile',
    label: 'Profile',
    route: 'SEProfile',
    icon: 'person-outline',
    activeIcon: 'person',
  },
];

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
        });
      }

      nav = nav.getParent?.();
    }
  } catch (error) {
    // ignore navigation state errors
  }

  return Array.from(names);
}

function safeNavigate(navigation, tab) {
  if (!navigation?.navigate) return;

  const routeNames = getRouteNames(navigation);
  const targetRoute = routeNames.includes(tab.route)
    ? tab.route
    : tab.fallbackRoute || tab.route;

  const params = {
    ...(tab.params || {}),
    fromBottomTab: tab.key,
  };

  try {
    navigation.navigate(targetRoute, params);
  } catch (error) {
    if (tab.fallbackRoute && tab.fallbackRoute !== targetRoute) {
      navigation.navigate(tab.fallbackRoute, params);
    }
  }
}

export default function EmployeeBottomNavigation({
  navigation,
  active = 'Dashboard',
}) {
  return (
    <View style={styles.wrapper}>
      <View style={styles.nav}>
        {TABS.map(tab => {
          const isActive =
            active === tab.key ||
            active === tab.label ||
            (active === 'Leave' && tab.key === 'Requests') ||
            (active === 'Issue' && tab.key === 'Requests') ||
            (active === 'MELeaveIssue' && tab.key === 'Requests');

          return (
            <TouchableOpacity
              key={tab.key}
              activeOpacity={0.82}
              style={styles.tab}
              onPress={() => safeNavigate(navigation, tab)}
            >
              {isActive ? <View style={styles.activeLine} /> : null}

              <View
                style={[
                  styles.iconWrap,
                  isActive && styles.iconWrapActive,
                ]}
              >
                <Ionicons
                  name={isActive ? tab.activeIcon : tab.icon}
                  size={22}
                  color={isActive ? COLORS.green : COLORS.muted}
                />
              </View>

              <Text
                numberOfLines={1}
                style={[
                  styles.label,
                  isActive && styles.activeLabel,
                ]}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: COLORS.white,
    paddingBottom: Platform.OS === 'ios' ? 10 : 0,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
  },

  nav: {
    height: 72,
    backgroundColor: COLORS.white,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    shadowColor: '#0B1F3D',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -5 },
    elevation: 10,
  },

  tab: {
    flex: 1,
    height: 68,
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

  iconWrap: {
    width: 34,
    height: 30,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },

  iconWrapActive: {
    backgroundColor: COLORS.softGreen,
  },

  label: {
    marginTop: 3,
    fontSize: 10.5,
    color: COLORS.muted,
    fontWeight: '800',
  },

  activeLabel: {
    color: COLORS.green,
    fontWeight: '900',
  },
});