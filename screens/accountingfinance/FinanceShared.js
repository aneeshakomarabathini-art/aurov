import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Image,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AccountingFinanceBottomNavigation from '../../navigation/AccountingFinanceBottomNavigation';
import { useApp } from '../../context/AppContext';

const LOGO = require('../../assets/images/homelogo.png');

export const COLORS = {
  navy: '#051945',
  text: '#6A768F',
  muted: '#8A97AC',
  green: '#0BA16D',
  greenSoft: '#E7F8EE',
  red: '#E54555',
  redSoft: '#FBECEE',
  orange: '#F18F35',
  orangeSoft: '#FEF4EA',
  purple: '#6E45C1',
  purpleSoft: '#F0EAF9',
  teal: '#089975',
  blue: '#1A79C6',
  blueSoft: '#E6F1FA',
  bg: '#F8F9FB',
  white: '#FFFFFF',
  line: '#E7EAF1',
  track: '#EDEFF4',
};

export const SHADOW = {
  shadowColor: '#000',
  shadowOpacity: 0.04,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 4 },
  elevation: 2,
};

export function FinanceShell({ navigation, active = 'Payments', children, showBack = false }) {
  const { width, height } = useWindowDimensions();

  return (
    <SafeAreaView style={[styles.safe, Platform.OS === 'web' ? { width, height } : null]}>
      <View style={styles.page}>
        <ScrollView
          style={styles.scroll}
          showsVerticalScrollIndicator={false}
          bounces={false}
          contentContainerStyle={{ paddingBottom: Platform.OS === 'ios' ? 100 : 90 }}
        >
          <FinanceHeader navigation={navigation} showBack={showBack} />
          <View style={styles.contentPad}>{children}</View>
        </ScrollView>
        <AccountingFinanceBottomNavigation navigation={navigation} active={active} />
      </View>
    </SafeAreaView>
  );
}

function FinanceHeader({ navigation, showBack }) {
  const app = useApp();
  const unread = (app.notifications || []).filter(item => !item.read).length;
  return (
    <View style={styles.header}>
      {showBack ? (
        <TouchableOpacity
          activeOpacity={0.75}
          style={styles.backBtn}
          onPress={() => {
            if (navigation?.canGoBack?.()) navigation.goBack();
            else navigation?.navigate?.('CustomerPayments');
          }}
        >
          <Ionicons name="arrow-back" size={24} color={COLORS.teal} />
        </TouchableOpacity>
      ) : null}

      <Image source={LOGO} style={[styles.logo, showBack ? styles.logoWithBack : null]} resizeMode="contain" />

      <TouchableOpacity activeOpacity={0.8} style={styles.bellWrap} onPress={() => navigation?.navigate?.('Notifications')}>
        <Ionicons name="notifications-outline" size={24} color={COLORS.navy} />
        {unread > 0 ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{unread > 99 ? '99+' : unread}</Text>
          </View>
        ) : null}
      </TouchableOpacity>
    </View>
  );
}

export function PageTitle({ title, subtitle }) {
  return (
    <View style={styles.titleWrap}>
      <Text style={styles.title}>{title}</Text>
      {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
    </View>
  );
}

export const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  page: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { flex: 1 },
  contentPad: { paddingHorizontal: 16, paddingBottom: 40 },

  header: {
    height: 70,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F3F8',
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
    backgroundColor: '#F3FAFB',
  },
  logo: {
    height: 45,
    width: 140,
  },
  logoWithBack: {
    marginLeft: 4,
  },
  bellWrap: {
    position: 'relative',
    marginLeft: 'auto',
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -4,
    backgroundColor: COLORS.red,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: COLORS.white,
  },
  badgeText: {
    color: COLORS.white,
    fontSize: 9,
    fontWeight: 'bold',
  },

  titleWrap: {
    marginTop: 16,
    marginBottom: 20,
    flexDirection: 'column',
    alignItems: 'flex-start',
  },
  title: {
    color: COLORS.navy,
    fontSize: 26,
    fontWeight: '900',
    lineHeight: 32,
  },
  subtitle: {
    color: COLORS.muted,
    fontSize: 14,
    fontWeight: '600',
    marginTop: 7,
    lineHeight: 20,
  },
});
