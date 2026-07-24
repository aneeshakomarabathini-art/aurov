

import React, { useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Switch,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '../../utils/appStorage';

import { useApp } from '../../context/AppContext';
import { ManagerShell, COLORS } from './MarketingManagerShared';

const SETTINGS_KEY = 'MM_ACCOUNT_SETTINGS';

const UI = {
  navy: COLORS.navy || '#082B5F',
  teal: COLORS.teal || COLORS.green || '#00A86B',
  green: COLORS.green || '#00A86B',
  white: COLORS.white || '#FFFFFF',
  line: COLORS.line || '#E5EAF2',
  muted: COLORS.muted || '#6B7890',
  bg: COLORS.bg || '#F7FAFC',
};

const DEFAULT_SETTINGS = {
  pushNotifications: true,
  emailReports: true,
  taskAlerts: true,
  biometricLogin: false,
};

const SETTING_ROWS = [
  {
    key: 'pushNotifications',
    icon: 'notifications-outline',
    title: 'Push Notifications',
    subtitle: 'Receive work, booking and campaign alerts',
  },
  {
    key: 'emailReports',
    icon: 'mail-outline',
    title: 'Email Reports',
    subtitle: 'Receive weekly and monthly report updates',
  },
  {
    key: 'taskAlerts',
    icon: 'document-text-outline',
    title: 'Task Alerts',
    subtitle: 'Notify when executive submits assigned PDF work',
  },
  {
    key: 'biometricLogin',
    icon: 'finger-print-outline',
    title: 'Biometric Login',
    subtitle: 'Use fingerprint or face unlock when supported',
  },
];

function normalizeSettings(value) {
  if (!value || typeof value !== 'object') {
    return DEFAULT_SETTINGS;
  }

  return {
    pushNotifications:
      typeof value.pushNotifications === 'boolean'
        ? value.pushNotifications
        : DEFAULT_SETTINGS.pushNotifications,

    emailReports:
      typeof value.emailReports === 'boolean'
        ? value.emailReports
        : DEFAULT_SETTINGS.emailReports,

    taskAlerts:
      typeof value.taskAlerts === 'boolean'
        ? value.taskAlerts
        : DEFAULT_SETTINGS.taskAlerts,

    biometricLogin:
      typeof value.biometricLogin === 'boolean'
        ? value.biometricLogin
        : DEFAULT_SETTINGS.biometricLogin,
  };
}

async function readSettings() {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);

    if (!raw) {
      return DEFAULT_SETTINGS;
    }

    const parsed = JSON.parse(raw);
    return normalizeSettings(parsed);
  } catch (error) {
    return DEFAULT_SETTINGS;
  }
}

async function saveSettings(updatedSettings) {
  try {
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(updatedSettings));
  } catch (error) {
    // Silent fail to avoid app crash.
  }
}

export default function MarketingManagerAccountSettingsScreen({ navigation }) {
  const app = useApp();
  const toastTimerRef = useRef(null);

  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [toast, setToast] = useState('');

  useFocusEffect(
    useCallback(() => {
      let isActive = true;

      async function loadData() {
        const saved = await readSettings();

        if (isActive) {
          setSettings(saved);
        }
      }

      loadData();

      return () => {
        isActive = false;

        if (toastTimerRef.current) {
          clearTimeout(toastTimerRef.current);
          toastTimerRef.current = null;
        }
      };
    }, [])
  );

  function showToast(text) {
    setToast(text);

    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }

    toastTimerRef.current = setTimeout(() => {
      setToast('');
      toastTimerRef.current = null;
    }, 1500);
  }

  async function toggleSetting(key) {
    const updated = {
      ...settings,
      [key]: !settings[key],
    };

    setSettings(updated);
    await saveSettings(updated);

    if (app?.dispatch) {
      app.dispatch({
        type: 'SET_COLLECTION',
        payload: {
          key: 'settings',
          rows: {
            ...(app.settings || {}),
            marketingManagerAccount: updated,
          },
        },
      });
    }

    showToast('Settings updated');
  }

  function handleBack() {
    if (navigation?.canGoBack?.()) {
      navigation.goBack();
      return;
    }

    navigation?.navigate?.('MarketingManagerProfile');
  }

  return (
    <ManagerShell navigation={navigation} active="More" hideBack>
      <View style={styles.topHeader}>
        <TouchableOpacity
          style={styles.backBtn}
          activeOpacity={0.85}
          onPress={handleBack}
        >
          <Ionicons name="arrow-back" size={22} color={UI.navy} />
        </TouchableOpacity>

        <View style={styles.headerTextWrap}>
          <Text style={styles.headerTitle}>Account Settings</Text>
          <Text style={styles.headerSub}>Manage your account preferences</Text>
        </View>
      </View>

      <View style={styles.banner}>
        <View style={styles.bannerIcon}>
          <Ionicons name="settings-outline" size={26} color={UI.teal} />
        </View>

        <View style={styles.bannerTextWrap}>
          <Text style={styles.bannerTitle}>Marketing Manager Account</Text>
          <Text style={styles.bannerText}>
            Control notifications, reports and login options.
          </Text>
        </View>
      </View>

      <View style={styles.card}>
        {SETTING_ROWS.map((item, index) => (
          <SettingRow
            key={item.key}
            icon={item.icon}
            title={item.title}
            subtitle={item.subtitle}
            value={settings[item.key]}
            onValueChange={() => toggleSetting(item.key)}
            isLast={index === SETTING_ROWS.length - 1}
          />
        ))}
      </View>

      <View style={styles.infoCard}>
        <Ionicons name="shield-checkmark-outline" size={22} color={UI.green} />
        <Text style={styles.infoText}>
          Your account preferences are saved locally and synced with app context.
        </Text>
      </View>

      {toast ? (
        <View style={styles.toast}>
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      ) : null}
    </ManagerShell>
  );
}

function SettingRow({ icon, title, subtitle, value, onValueChange, isLast }) {
  return (
    <View style={[styles.settingRow, isLast && styles.lastSettingRow]}>
      <View style={styles.iconCircle}>
        <Ionicons name={icon} size={21} color={UI.teal} />
      </View>

      <View style={styles.rowTextWrap}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowSub}>{subtitle}</Text>
      </View>

      <Switch
        value={!!value}
        onValueChange={onValueChange}
        thumbColor={value ? UI.teal : '#F4F4F5'}
        trackColor={{
          false: '#DDE3EC',
          true: '#BDEDE8',
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 14,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: UI.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    borderWidth: 1,
    borderColor: UI.line,
  },
  headerTextWrap: {
    flex: 1,
  },
  headerTitle: {
    color: UI.navy,
    fontSize: 22,
    fontWeight: '900',
  },
  headerSub: {
    color: UI.muted,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
  },
  banner: {
    backgroundColor: '#EAF9F8',
    borderRadius: 22,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#CDEFEA',
  },
  bannerIcon: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: UI.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 13,
  },
  bannerTextWrap: {
    flex: 1,
  },
  bannerTitle: {
    color: UI.navy,
    fontSize: 16,
    fontWeight: '900',
  },
  bannerText: {
    color: UI.muted,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 3,
    lineHeight: 18,
  },
  card: {
    backgroundColor: UI.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: UI.line,
    paddingHorizontal: 14,
    marginBottom: 16,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: UI.line,
  },
  lastSettingRow: {
    borderBottomWidth: 0,
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#EAF9F8',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  rowTextWrap: {
    flex: 1,
    paddingRight: 8,
  },
  rowTitle: {
    color: UI.navy,
    fontSize: 14.5,
    fontWeight: '900',
  },
  rowSub: {
    color: UI.muted,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 3,
    lineHeight: 17,
  },
  infoCard: {
    backgroundColor: UI.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: UI.line,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  infoText: {
    flex: 1,
    color: UI.navy,
    fontSize: 12.5,
    fontWeight: '700',
    marginLeft: 10,
    lineHeight: 18,
  },
  toast: {
    position: 'absolute',
    left: 18,
    right: 18,
    bottom: 20,
    backgroundColor: UI.navy,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  toastText: {
    color: UI.white,
    fontWeight: '900',
  },
});