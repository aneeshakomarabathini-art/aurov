

import React, { useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Image,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '../../utils/appStorage';

import { useApp } from '../../context/AppContext';
import { fetchBackendProfile, saveBackendProfile } from '../../utils/profileSync';
import {
  ManagerShell,
  COLORS,
  MANAGER_PROFILE_IMAGE,
} from './MarketingManagerShared';

const PROFILE_KEY = 'MM_MANAGER_PROFILE';

const UI = {
  navy: COLORS.navy || '#082B5F',
  teal: COLORS.teal || COLORS.green || '#00A86B',
  blue: COLORS.blue || '#1E7BFF',
  green: COLORS.green || '#00A86B',
  white: COLORS.white || '#FFFFFF',
  line: COLORS.line || '#E5EAF2',
  muted: COLORS.muted || '#6B7890',
  bg: COLORS.bg || '#F5F8FC',
  red: COLORS.red || '#EF4444',
};

const EMPTY_PROFILE = {
  name: '',
  phone: '',
  email: '',
  avatar: '',
  employeeId: '',
  department: 'Marketing',
  designation: 'Marketing Manager',
  location: '',
};

function cleanText(value, fallback = '') {
  if (value === null || value === undefined) return fallback;
  const text = String(value).trim();
  return text || fallback;
}

function normalizeProfile(value = {}) {
  return {
    name: cleanText(value.name || value.employeeName || value.fullName, ''),
    phone: cleanText(value.phone || value.mobile, ''),
    email: cleanText(value.email, ''),
    avatar: value.avatar || value.photo || value.image || value.profileImage || '',
    employeeId: cleanText(
      value.employeeId || value.id || value.staffId || value.managerId,
      ''
    ),
    department: cleanText(value.department, 'Marketing'),
    designation: cleanText(value.designation || value.role, 'Marketing Manager'),
    location: cleanText(value.location || value.branch || value.city, ''),
  };
}

function mergeProfiles(...profiles) {
  return profiles.reduce(
    (result, profile) => ({
      ...result,
      ...Object.fromEntries(
        Object.entries(profile || {}).filter(([, value]) => {
          if (value === null || value === undefined) return false;
          if (typeof value === 'string') return value.trim() !== '';
          return true;
        })
      ),
    }),
    { ...EMPTY_PROFILE }
  );
}

async function readProfile() {
  try {
    const raw = await AsyncStorage.getItem(PROFILE_KEY);

    if (!raw) {
      return EMPTY_PROFILE;
    }

    const parsed = JSON.parse(raw);
    return normalizeProfile(parsed);
  } catch (error) {
    return EMPTY_PROFILE;
  }
}

async function saveProfile(profile) {
  try {
    await AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch (error) {
    // Silent fail to avoid crashing UI.
  }
}

function getImageSource(value) {
  if (typeof value === 'number') {
    return value;
  }

  if (typeof value === 'string' && value.trim()) {
    return { uri: value };
  }

  if (MANAGER_PROFILE_IMAGE) {
    if (typeof MANAGER_PROFILE_IMAGE === 'string') {
      return { uri: MANAGER_PROFILE_IMAGE };
    }

    return MANAGER_PROFILE_IMAGE;
  }

  return {
    uri: 'https://placehold.co/160x160/EAF8F7/082B5F/png?text=AR',
  };
}

function isValidEmail(value) {
  const text = String(value || '').trim();
  if (!text) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text);
}

export default function MarketingManagerPersonalDetailsScreen({ navigation }) {
  const app = useApp();
  const toastTimerRef = useRef(null);

  const [form, setForm] = useState(EMPTY_PROFILE);
  const [toast, setToast] = useState('');

  useFocusEffect(
    useCallback(() => {
      let isActive = true;

      async function loadData() {
        const backendProfile = await fetchBackendProfile(app);
        const savedProfile = backendProfile.ok
          ? normalizeProfile(backendProfile.data)
          : await readProfile();

        const contextProfile = normalizeProfile(
          app?.profiles?.marketingManager ||
            app?.auth?.user ||
            app?.profiles?.employee ||
            {}
        );

        const finalProfile = mergeProfiles(
          EMPTY_PROFILE,
          contextProfile,
          savedProfile
        );

        if (isActive) {
          setForm(finalProfile);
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
    }, [app?.profiles?.marketingManager, app?.auth?.user, app?.profiles?.employee])
  );

  function updateField(key, value) {
    setForm(prev => ({
      ...prev,
      [key]: value,
    }));
  }

  function showToast(text) {
    setToast(text);

    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }

    toastTimerRef.current = setTimeout(() => {
      setToast('');
      toastTimerRef.current = null;
    }, 1600);
  }

  function goToProfileScreen() {
    const routeNames = navigation?.getState?.()?.routeNames || [];

    if (routeNames.includes('MarketingManagerProfile')) {
      navigation.navigate('MarketingManagerProfile');
      return;
    }

    if (navigation?.canGoBack?.()) {
      navigation.goBack();
    }
  }

  function handleBack() {
    if (navigation?.canGoBack?.()) {
      navigation.goBack();
      return;
    }

    navigation?.navigate?.('MarketingManagerProfile');
  }

  async function handleSave() {
    const updated = normalizeProfile({
      ...form,
      name: form.name,
      phone: form.phone,
      email: form.email,
      employeeId: form.employeeId,
      department: form.department,
      designation: form.designation,
      location: form.location,
      avatar: form.avatar,
    });

    if (!updated.name) {
      showToast('Please enter full name');
      return;
    }

    if (!updated.phone) {
      showToast('Please enter phone number');
      return;
    }

    if (!updated.email) {
      showToast('Please enter email address');
      return;
    }

    if (!isValidEmail(updated.email)) {
      showToast('Please enter valid email');
      return;
    }

    const saved = await saveBackendProfile({
      name: updated.name,
      phone: updated.phone,
      email: updated.email,
      department: updated.department,
      designation: updated.designation,
      branch: updated.location,
      avatarUrl: updated.avatar,
    }, app);
    if (!saved.ok) {
      showToast(saved.message || 'Unable to save personal details');
      return;
    }

    setForm(normalizeProfile(saved.data));
    showToast('Personal details saved in database');

    setTimeout(() => {
      goToProfileScreen();
    }, 600);
  }

  return (
    <ManagerShell navigation={navigation} active="More" hideBack>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardWrap}
      >
        <View style={styles.pageWrap}>
          <View style={styles.topHeader}>
            <TouchableOpacity
              style={styles.backBtn}
              activeOpacity={0.85}
              onPress={handleBack}
            >
              <Ionicons name="arrow-back" size={22} color={UI.navy} />
            </TouchableOpacity>

            <View style={styles.headerTextWrap}>
              <Text style={styles.headerTitle}>Personal Details</Text>
              <Text style={styles.headerSub}>Update your profile information</Text>
            </View>
          </View>

          <View style={styles.profileTopCard}>
            <Image source={getImageSource(form.avatar)} style={styles.avatar} />

            <View style={styles.profileTextWrap}>
              <Text style={styles.nameText} numberOfLines={1}>
                {form.name || 'Marketing Manager'}
              </Text>

              <Text style={styles.roleText} numberOfLines={1}>
                {form.designation || 'Marketing Manager'}
              </Text>

              <Text style={styles.empText} numberOfLines={1}>
                {form.employeeId || 'Employee ID not added'}
              </Text>
            </View>
          </View>

          <View style={styles.card}>
            <Input
              icon="person-outline"
              label="Full Name"
              value={form.name}
              onChangeText={value => updateField('name', value)}
            />

            <Input
              icon="id-card-outline"
              label="Employee ID"
              value={form.employeeId}
              onChangeText={value => updateField('employeeId', value)}
              autoCapitalize="characters"
            />

            <Input
              icon="call-outline"
              label="Phone Number"
              value={form.phone}
              onChangeText={value => updateField('phone', value)}
              keyboardType="phone-pad"
            />

            <Input
              icon="mail-outline"
              label="Email Address"
              value={form.email}
              onChangeText={value => updateField('email', value)}
              keyboardType="email-address"
              autoCapitalize="none"
            />

            <Input
              icon="briefcase-outline"
              label="Department"
              value={form.department}
              onChangeText={value => updateField('department', value)}
            />

            <Input
              icon="ribbon-outline"
              label="Designation"
              value={form.designation}
              onChangeText={value => updateField('designation', value)}
            />

            <Input
              icon="location-outline"
              label="Location"
              value={form.location}
              onChangeText={value => updateField('location', value)}
              isLast
            />
          </View>

          <TouchableOpacity
            activeOpacity={0.9}
            style={styles.saveBtn}
            onPress={handleSave}
          >
            <Ionicons name="save-outline" size={20} color={UI.white} />
            <Text style={styles.saveText}>Save Details</Text>
          </TouchableOpacity>

          {toast ? (
            <View style={styles.toast}>
              <Text style={styles.toastText}>{toast}</Text>
            </View>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </ManagerShell>
  );
}

function Input({
  icon,
  label,
  value,
  onChangeText,
  keyboardType = 'default',
  autoCapitalize = 'sentences',
  isLast = false,
}) {
  return (
    <View style={[styles.inputWrap, isLast && styles.inputWrapLast]}>
      <Text style={styles.inputLabel}>{label}</Text>

      <View style={styles.inputBox}>
        <Ionicons name={icon} size={18} color={UI.teal} />

        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={`Enter ${label}`}
          placeholderTextColor="#97A3B6"
          style={styles.input}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  keyboardWrap: {
    flex: 1,
  },

  pageWrap: {
    paddingBottom: 92,
  },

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

  profileTopCard: {
    backgroundColor: UI.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: UI.line,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },

  avatar: {
    width: 66,
    height: 66,
    borderRadius: 33,
    marginRight: 14,
    backgroundColor: '#EAF3FF',
  },

  profileTextWrap: {
    flex: 1,
  },

  nameText: {
    color: UI.navy,
    fontSize: 18,
    fontWeight: '900',
  },

  roleText: {
    color: UI.muted,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 3,
  },

  empText: {
    color: UI.teal,
    fontSize: 12,
    fontWeight: '900',
    marginTop: 4,
  },

  card: {
    backgroundColor: UI.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: UI.line,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },

  inputWrap: {
    marginBottom: 14,
  },

  inputWrapLast: {
    marginBottom: 0,
  },

  inputLabel: {
    color: UI.navy,
    fontSize: 13,
    fontWeight: '900',
    marginBottom: 7,
  },

  inputBox: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: UI.line,
    borderRadius: 14,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FBFDFF',
  },

  input: {
    flex: 1,
    color: UI.navy,
    fontSize: 14,
    fontWeight: '700',
    marginLeft: 9,
    paddingVertical: Platform.OS === 'ios' ? 12 : 8,
  },

  saveBtn: {
    minHeight: 54,
    borderRadius: 16,
    backgroundColor: UI.blue,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    shadowColor: UI.blue,
    shadowOpacity: 0.28,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 8,
    marginBottom: 18,
  },

  saveText: {
    color: UI.white,
    fontSize: 15,
    fontWeight: '900',
    marginLeft: 8,
  },

  toast: {
    backgroundColor: UI.navy,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 4,
  },

  toastText: {
    color: UI.white,
    fontWeight: '900',
  },
});