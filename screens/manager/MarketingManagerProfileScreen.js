import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { CommonActions, useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';

import { useApp } from '../../context/AppContext';
import { clearStoredAuthProfile, normalizeProfile } from '../../utils/authProfile';
import { fetchBackendProfile, saveBackendProfile } from '../../utils/profileSync';
import { ManagerShell, COLORS } from './MarketingManagerShared';
import ChangePasswordProfileButton from '../../components/ChangePasswordProfileButton';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const isTinyPhone = SCREEN_WIDTH <= 340;

const accountItems = [
  {
    id: 'personal',
    title: 'Personal Details',
    subtitle: 'View and edit your saved information',
    icon: 'person-outline',
    color: COLORS.teal,
    route: 'MarketingManagerPersonalDetails',
  },
  {
    id: 'settings',
    title: 'Account Settings',
    subtitle: 'Manage account preferences',
    icon: 'settings-outline',
    color: COLORS.teal,
    route: 'MarketingManagerAccountSettings',
  },
];

const supportItems = [
  {
    id: 'notifications',
    title: 'Notifications',
    subtitle: 'View work, leave and system alerts',
    icon: 'notifications-outline',
    color: COLORS.teal,
    route: 'MarketingManagerNotifications',
  },
  {
    id: 'applyLeave',
    title: 'Apply Leave',
    subtitle: 'Submit a leave request',
    icon: 'calendar-outline',
    color: COLORS.green,
    route: 'MMApplyLeave',
  },
  {
    id: 'support',
    title: 'Support',
    subtitle: 'Contact HR support',
    icon: 'headset-outline',
    color: COLORS.teal,
    route: 'MarketingManagerSupport',
  },
  {
    id: 'logout',
    title: 'Logout',
    subtitle: 'Log out of your account',
    icon: 'log-out-outline',
    color: COLORS.red,
    isLogout: true,
  },
];

export default function MarketingManagerProfileScreen({ navigation }) {
  const app = useApp();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updatingImage, setUpdatingImage] = useState(false);
  const [toast, setToast] = useState('');

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoading(true);
      fetchBackendProfile(app)
        .then(result => {
          if (active && result?.ok) setProfile(result.data);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [app])
  );

  const user = useMemo(
    () => normalizeProfile(
      profile || app?.auth?.user || app?.profiles?.marketingManager || app?.profiles?.employee || {},
      {
        role: 'MARKETING_MANAGER',
        department: 'Marketing',
        designation: 'Marketing Manager',
      }
    ),
    [profile, app?.auth?.user, app?.profiles?.marketingManager, app?.profiles?.employee]
  );

  const name = user.name || 'Marketing Manager';
  const avatarUri = String(user.avatar || user.profileImage || '').trim();

  const showToast = text => {
    setToast(text);
    setTimeout(() => setToast(''), 1800);
  };

  const handleLogout = async () => {
    await clearStoredAuthProfile();
    app?.logout?.();
    navigation.dispatch(
      CommonActions.reset({ index: 0, routes: [{ name: 'Login' }] })
    );
  };

  const handleMenuPress = item => {
    if (item.isLogout) {
      handleLogout();
      return;
    }
    navigation.navigate(item.route);
  };

  const pickProfileImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      showToast('Gallery permission is required');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (result.canceled) return;

    const uri = result.assets?.[0]?.uri;
    if (!uri) return;

    setUpdatingImage(true);
    const saved = await saveBackendProfile({ avatarUrl: uri }, app);
    setUpdatingImage(false);
    if (!saved?.ok) {
      showToast(saved?.message || 'Unable to update profile image');
      return;
    }
    setProfile(saved.data);
    showToast('Profile image updated');
  };

  return (
    <ManagerShell navigation={navigation} active="More" hideBack>
      <View style={styles.topHeader}>
        <TouchableOpacity
          activeOpacity={0.85}
          style={styles.backBtn}
          onPress={() => navigation.canGoBack() ? navigation.goBack() : navigation.navigate('MarketingManagerDashboard')}
        >
          <Ionicons name="arrow-back" size={22} color={COLORS.navy} />
        </TouchableOpacity>
        <View style={styles.headerTextWrap}>
          <Text style={styles.headerTitle}>Profile</Text>
          <Text style={styles.headerSub}>Manage your account details</Text>
        </View>
      </View>

      <TouchableOpacity
        activeOpacity={0.9}
        style={styles.profileCard}
        onPress={() => navigation.navigate('MarketingManagerPersonalDetails')}
      >
        <TouchableOpacity activeOpacity={0.85} onPress={pickProfileImage} disabled={updatingImage}>
          {avatarUri ? (
            <Image source={{ uri: avatarUri }} style={styles.profileAvatar} />
          ) : (
            <View style={[styles.profileAvatar, styles.avatarFallback]}>
              <Text style={styles.avatarInitial}>{name.slice(0, 1).toUpperCase()}</Text>
            </View>
          )}
          <View style={styles.cameraBadge}>
            {updatingImage ? (
              <ActivityIndicator size="small" color={COLORS.white} />
            ) : (
              <Ionicons name="camera" size={15} color={COLORS.white} />
            )}
          </View>
        </TouchableOpacity>

        <View style={styles.profileInfo}>
          <View style={styles.nameRow}>
            <Text style={styles.profileName} numberOfLines={1}>{name}</Text>
            {loading ? <ActivityIndicator size="small" color={COLORS.teal} /> : null}
          </View>
          <View style={styles.verifiedBadge}>
            <Ionicons name="checkmark-circle" size={16} color={COLORS.green} />
            <Text style={styles.verifiedText}>Verified Employee</Text>
          </View>
          <InfoRow icon="call-outline" value={user.phone || 'Not added'} />
          <InfoRow icon="mail-outline" value={user.email || 'Not added'} />
          <InfoRow icon="id-card-outline" value={user.employeeId || 'Not added'} />
          <InfoRow icon="briefcase-outline" value={user.designation || 'Marketing Manager'} />
        </View>

        <Ionicons name="chevron-forward" size={24} color="#7D879A" />
      </TouchableOpacity>

      <Text style={styles.sectionTitle}>Account</Text>
      <View style={styles.menuCard}>
        {accountItems.map((item, index) => (
          <MenuRow
            key={item.id}
            item={item}
            isLast={index === accountItems.length - 1}
            onPress={() => handleMenuPress(item)}
          />
        ))}
      </View>

      <ChangePasswordProfileButton navigation={navigation} />

      <Text style={styles.sectionTitle}>Preferences & Support</Text>
      <View style={styles.menuCard}>
        {supportItems.map((item, index) => (
          <MenuRow
            key={item.id}
            item={item}
            isLast={index === supportItems.length - 1}
            onPress={() => handleMenuPress(item)}
          />
        ))}
      </View>

      {toast ? (
        <View style={styles.toast}>
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      ) : null}
    </ManagerShell>
  );
}

function InfoRow({ icon, value }) {
  return (
    <View style={styles.infoRow}>
      <Ionicons name={icon} size={isTinyPhone ? 15 : 17} color={COLORS.muted} />
      <Text style={styles.infoText} numberOfLines={1}>{value}</Text>
    </View>
  );
}

function MenuRow({ item, onPress, isLast }) {
  return (
    <TouchableOpacity
      activeOpacity={0.82}
      style={[styles.menuRow, isLast && styles.menuRowLast]}
      onPress={onPress}
    >
      <View style={[styles.menuIconCircle, { backgroundColor: `${item.color}15` }]}>
        <Ionicons name={item.icon} size={isTinyPhone ? 19 : 21} color={item.color} />
      </View>
      <View style={styles.menuTextWrap}>
        <Text style={[styles.menuTitle, item.isLogout && styles.logoutText]}>{item.title}</Text>
        <Text style={styles.menuSubtitle} numberOfLines={1}>{item.subtitle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color="#A3ADB9" />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  topHeader: { flexDirection: 'row', alignItems: 'center', marginTop: 8, marginBottom: 14 },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  headerTextWrap: { flex: 1 },
  headerTitle: { color: COLORS.navy, fontSize: 22, fontWeight: '900' },
  headerSub: { color: COLORS.muted, fontSize: 12, marginTop: 2 },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    padding: isTinyPhone ? 14 : 18,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  profileAvatar: {
    width: isTinyPhone ? 66 : 76,
    height: isTinyPhone ? 66 : 76,
    borderRadius: isTinyPhone ? 33 : 38,
    marginRight: 15,
  },
  avatarFallback: { backgroundColor: COLORS.softGreen, alignItems: 'center', justifyContent: 'center' },
  avatarInitial: { color: COLORS.navy, fontSize: 29, fontWeight: '900' },
  cameraBadge: {
    position: 'absolute',
    right: 10,
    bottom: -1,
    width: 27,
    height: 27,
    borderRadius: 14,
    backgroundColor: COLORS.teal,
    borderWidth: 2,
    borderColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileInfo: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  profileName: { flexShrink: 1, color: COLORS.navy, fontSize: isTinyPhone ? 17 : 20, fontWeight: '900' },
  verifiedBadge: { flexDirection: 'row', alignItems: 'center', marginTop: 4, marginBottom: 7 },
  verifiedText: { color: COLORS.green, fontSize: 11.5, fontWeight: '800', marginLeft: 4 },
  infoRow: { flexDirection: 'row', alignItems: 'center', marginTop: 3 },
  infoText: { flex: 1, color: COLORS.muted, fontSize: isTinyPhone ? 11 : 12.5, fontWeight: '600', marginLeft: 6 },
  sectionTitle: { color: COLORS.navy, fontSize: 17, fontWeight: '900', marginTop: 24, marginBottom: 10 },
  menuCard: {
    backgroundColor: COLORS.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.line,
    overflow: 'hidden',
  },
  menuRow: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },
  menuRowLast: { borderBottomWidth: 0 },
  menuIconCircle: {
    width: 43,
    height: 43,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  menuTextWrap: { flex: 1 },
  menuTitle: { color: COLORS.navy, fontSize: 14.5, fontWeight: '900' },
  menuSubtitle: { color: COLORS.muted, fontSize: 11.5, marginTop: 3 },
  logoutText: { color: COLORS.red },
  toast: {
    position: 'absolute',
    left: 22,
    right: 22,
    bottom: 94,
    backgroundColor: COLORS.navy,
    borderRadius: 13,
    paddingHorizontal: 15,
    paddingVertical: 12,
  },
  toastText: { color: COLORS.white, textAlign: 'center', fontSize: 12.5, fontWeight: '800' },
});
