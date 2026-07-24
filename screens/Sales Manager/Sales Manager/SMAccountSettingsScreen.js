import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Switch,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '../../../utils/appStorage';
import { ManagerShell, COLORS } from './SMShared';

const SETTINGS_KEY = 'MM_ACCOUNT_SETTINGS';

const DEFAULT_SETTINGS = {
  pushNotifications: true,
  emailReports: true,
  taskAlerts: true,
  biometricLogin: false,
};

async function readSettings() {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch (error) {
    return DEFAULT_SETTINGS;
  }
}

export default function SMAccountSettingsScreen({ navigation }) {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [toast, setToast] = useState('');

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  async function loadData() {
    const saved = await readSettings();
    setSettings(saved);
  }

  const showToast = text => {
    setToast(text);
    setTimeout(() => setToast(''), 1500);
  };

  const toggleSetting = async key => {
    const updated = { ...settings, [key]: !settings[key] };
    setSettings(updated);
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(updated));
    showToast('Settings updated');
  };

  return (
    <ManagerShell navigation={navigation} active="More" hideBack>
      <View style={styles.topHeader}>
        <TouchableOpacity style={styles.backBtn} activeOpacity={0.85} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color={COLORS.navy} />
        </TouchableOpacity>

        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Account Settings</Text>
          <Text style={styles.headerSub}>Manage your account preferences</Text>
        </View>
      </View>

      <View style={styles.banner}>
        <View style={styles.bannerIcon}>
          <Ionicons name="settings-outline" size={26} color={COLORS.teal} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.bannerTitle}>Sales Manager Account</Text>
          <Text style={styles.bannerText}>Control notifications, reports and login options.</Text>
        </View>
      </View>

      <View style={styles.card}>
        <SettingRow
          icon="notifications-outline"
          title="Push Notifications"
          subtitle="Receive work and campaign alerts"
          value={settings.pushNotifications}
          onValueChange={() => toggleSetting('pushNotifications')}
        />
        <SettingRow
          icon="mail-outline"
          title="Email Reports"
          subtitle="Get monthly and weekly reports"
          value={settings.emailReports}
          onValueChange={() => toggleSetting('emailReports')}
        />
        <SettingRow
          icon="document-text-outline"
          title="Task Alerts"
          subtitle="Notify when executive submits work"
          value={settings.taskAlerts}
          onValueChange={() => toggleSetting('taskAlerts')}
        />
        <SettingRow
          icon="finger-print-outline"
          title="Biometric Login"
          subtitle="Use fingerprint or face unlock"
          value={settings.biometricLogin}
          onValueChange={() => toggleSetting('biometricLogin')}
          isLast
        />
      </View>

      <View style={styles.infoCard}>
        <Ionicons name="shield-checkmark-outline" size={22} color={COLORS.green} />
        <Text style={styles.infoText}>
          Your account preferences are saved locally and will be used in this app.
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
    <View style={[styles.settingRow, isLast && { borderBottomWidth: 0 }]}>
      <View style={styles.iconCircle}>
        <Ionicons name={icon} size={21} color={COLORS.teal} />
      </View>

      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowSub}>{subtitle}</Text>
      </View>

      <Switch
        value={value}
        onValueChange={onValueChange}
        thumbColor={value ? COLORS.teal : '#F4F4F5'}
        trackColor={{ false: '#DDE3EC', true: '#BDEDE8' }}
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
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  headerTitle: {
    color: COLORS.navy,
    fontSize: 22,
    fontWeight: '900',
  },
  headerSub: {
    color: COLORS.muted,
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
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 13,
  },
  bannerTitle: {
    color: COLORS.navy,
    fontSize: 16,
    fontWeight: '900',
  },
  bannerText: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 3,
    lineHeight: 18,
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingHorizontal: 14,
    marginBottom: 16,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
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
  rowTitle: {
    color: COLORS.navy,
    fontSize: 14.5,
    fontWeight: '900',
  },
  rowSub: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 3,
  },
  infoCard: {
    backgroundColor: COLORS.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  infoText: {
    flex: 1,
    color: COLORS.navy,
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
    backgroundColor: COLORS.navy,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  toastText: {
    color: COLORS.white,
    fontWeight: '900',
  },
});