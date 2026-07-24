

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
  navy: '#07337F',
  muted: '#5D6673',
  white: '#FFFFFF',
};

const tabs = [
  { label: 'Home', icon: 'home', outline: 'home-outline', route: 'CustomerHome' },
  { label: 'Ventures', icon: 'business', outline: 'business-outline', route: 'ExploreVentures' },
  { label: 'Bookings', icon: 'calendar', outline: 'calendar-outline', route: 'MyBookings' },
  { label: 'Payments', icon: 'card', outline: 'card-outline', route: 'CustomerPaymentBookings' },
  { label: 'Wishlist', icon: 'heart', outline: 'heart-outline', route: 'Wishlist' },
];

export default function CustomerBottomNavigation({
  navigation,
  activeTab = 'Home',
}) {
  const isActiveTab = tab => {
    if (activeTab === tab.label) return true;
    if (activeTab === 'Explore' && tab.label === 'Ventures') return true;
    if (activeTab === 'Payment' && tab.label === 'Payments') return true;
    return false;
  };

  const handleNavigate = tab => {
    if (isActiveTab(tab)) return;
    navigation?.navigate?.(tab.route);
  };

  return (
    <View style={styles.container}>
      {tabs.map(tab => {
        const active = isActiveTab(tab);

        return (
          <TouchableOpacity
            key={tab.label}
            activeOpacity={0.85}
            style={styles.tab}
            onPress={() => handleNavigate(tab)}
          >
            <Ionicons
              name={active ? tab.icon : tab.outline}
              size={active ? 24 : 23}
              color={active ? COLORS.navy : COLORS.muted}
            />

            <Text style={[styles.label, active && styles.activeLabel]}>
              {tab.label}
            </Text>

            {active && <View style={styles.activeLine} />}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: Platform.OS === 'ios' ? 86 : 76,
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: '#E9EEF5',
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-around',
    paddingTop: 9,
    paddingBottom: Platform.OS === 'ios' ? 19 : 8,
    shadowColor: '#082C66',
    shadowOpacity: 0.11,
    shadowOffset: { width: 0, height: -5 },
    shadowRadius: 13,
    elevation: 15,
  },

  tab: {
    flex: 1,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },

  label: {
    marginTop: 3,
    fontSize: 10.5,
    color: COLORS.muted,
    fontWeight: '700',
  },

  activeLabel: {
    color: COLORS.navy,
    fontWeight: '900',
  },

  activeLine: {
    position: 'absolute',
    bottom: -4,
    width: 31,
    height: 2.7,
    borderRadius: 8,
    backgroundColor: COLORS.navy,
  },
});