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
import OperationsBottomNavigation from '../../navigation/OperationsBottomNavigation';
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

export function OperationsShell({ navigation, active, children, hideBack = false, hideProfile = false, showBack }) {
  const { width, height } = useWindowDimensions();
  const computedShowBack = showBack !== undefined ? showBack : (!hideBack && active !== 'Dashboard');
  return (
    <SafeAreaView style={[styles.safe, Platform.OS === 'web' ? { width, minHeight: height } : null]}>
      <View style={styles.page}>
        <ScrollView 
          style={styles.scroll} 
          showsVerticalScrollIndicator={false} 
          bounces={false}
          contentContainerStyle={{ paddingBottom: Platform.OS === 'ios' ? 100 : 90, flexGrow: 1, width: '100%' }}
        >
          <OperationsHeader navigation={navigation} showBack={computedShowBack} />
          <View style={styles.contentPad}>
            {children}
          </View>
        </ScrollView>
        <OperationsBottomNavigation navigation={navigation} active={active} />
      </View>
    </SafeAreaView>
  );
}

function OperationsHeader({ navigation, showBack }) {
  const app = useApp();
  const unreadCount = (app.notifications || []).filter(item => !item.read).length;
  return (
    <View style={styles.header}>
      {showBack && (
        <TouchableOpacity 
          activeOpacity={0.75}
          style={styles.backBtn} 
          onPress={() => {
            if (navigation?.canGoBack?.()) navigation.goBack();
            else navigation?.navigate?.('OperationsDashboard');
          }}
        >
          <Ionicons name="arrow-back" size={24} color={COLORS.teal} />
        </TouchableOpacity>
      )}
      
      <Image source={LOGO} style={[styles.logo, showBack ? styles.logoWithBack : null]} resizeMode="contain" />
      
      <View style={styles.headerRight}>
        <TouchableOpacity activeOpacity={0.8} style={styles.bellWrap} onPress={() => navigation?.navigate?.('Notifications')}>
          <Ionicons name="notifications-outline" size={24} color={COLORS.navy} />
          {unreadCount > 0 ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
            </View>
          ) : null}
        </TouchableOpacity>
      </View>
    </View>
  );
}

export function PageTitle({ title, subtitle, badge, onBack }) {
  return (
    <View style={styles.titleWrap}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        {onBack && (
          <TouchableOpacity activeOpacity={0.8} onPress={onBack} style={{ marginRight: 10 }}>
            <Ionicons name="arrow-back" size={24} color={COLORS.navy} />
          </TouchableOpacity>
        )}
        <View style={styles.titleLeft}>
          <Text style={[styles.title, { marginBottom: 0 }]}>{title}</Text>
        </View>
        {!!badge && (
          <View style={styles.badgeCapsule}>
            <Text style={styles.badgeCapsuleText}>{badge}</Text>
          </View>
        )}
      </View>
      {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
    </View>
  );
}

export function SectionTitle({ title, action, onAction }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {!!action && !!onAction && (
        <TouchableOpacity onPress={onAction} activeOpacity={0.7}>
          <Text style={styles.sectionAction}>{action}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

export const styles = StyleSheet.create({
  safe: { flex: 1, width: '100%', backgroundColor: COLORS.bg },
  page: { flex: 1, width: '100%', alignSelf: 'stretch', backgroundColor: COLORS.bg },
  scroll: { flex: 1, width: '100%' },
  contentPad: { width: '100%', alignSelf: 'stretch', paddingHorizontal: 16, paddingBottom: 40 },
  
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
  headerRight: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
  },
  bellWrap: {
    position: 'relative',
    marginRight: 0,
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
  headerAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 2,
    borderColor: '#E6F1FA',
  },

  titleWrap: {
    marginTop: 16,
    marginBottom: 20,
  },
  titleLeft: {
    flex: 1,
  },
  title: {
    color: COLORS.navy,
    fontSize: 26,
    fontWeight: '900',
    lineHeight: 32,
  },
  subtitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '600',
    marginTop: 7,
    lineHeight: 20,
  },
  badgeCapsule: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.navy,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginTop: 10,
  },
  badgeCapsuleText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '700',
  },
  
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 24,
    marginBottom: 12,
  },
  sectionTitle: {
    color: COLORS.navy,
    fontSize: 18,
    fontWeight: '800',
  },
  sectionAction: {
    color: COLORS.teal,
    fontSize: 14,
    fontWeight: '700',
  },
});
