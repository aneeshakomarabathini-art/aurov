

import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Image,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '../../utils/appStorage';
import {
  EMPLOYEE_PROFILE_KEYS,
  getDisplayEmail,
  getDisplayEmployeeId,
  getDisplayName,
  getDisplayPhone,
  getRoleLabel,
  normalizeProfile,
  readStoredAuthProfile,
  saveStoredAuthProfile,
} from '../../utils/authProfile';
import { useApp } from '../../context/AppContext';
import { fetchBackendProfile, saveBackendProfile } from '../../utils/profileSync';
import { ManagerShell, COLORS, MANAGER_PROFILE_IMAGE } from './TMShared';

const PROFILE_KEY = 'TM_MANAGER_PROFILE';

const DEFAULT_PROFILE = {
  name: 'Tele Caller Manager',
  phone: '',
  email: '',
  avatar: MANAGER_PROFILE_IMAGE,
  employeeId: '',
  department: 'Tele Calling',
  designation: 'Tele Caller Manager',
  role: 'TELE_CALLER_MANAGER',
  location: 'Hyderabad',
};

async function readProfile() {
  try {
    const [storedAuthProfile, rawLocalProfile] = await Promise.all([
      readStoredAuthProfile(EMPLOYEE_PROFILE_KEYS),
      AsyncStorage.getItem(PROFILE_KEY),
    ]);
    const localProfile = rawLocalProfile ? JSON.parse(rawLocalProfile) : {};
    return normalizeProfile({ ...(storedAuthProfile || {}), ...localProfile }, DEFAULT_PROFILE);
  } catch (error) {
    return normalizeProfile(DEFAULT_PROFILE, DEFAULT_PROFILE);
  }
}

function getImageSource(value) {
  if (typeof value === 'string') {
    return { uri: value.trim() || MANAGER_PROFILE_IMAGE || 'https://placehold.co/160x160/EAF8F7/082B5F/png?text=AR' };
  }

  if (value && typeof value === 'object' && 'uri' in value && !String(value.uri || '').trim()) {
    return { uri: MANAGER_PROFILE_IMAGE || 'https://placehold.co/160x160/EAF8F7/082B5F/png?text=AR' };
  }

  return value || MANAGER_PROFILE_IMAGE || { uri: 'https://placehold.co/160x160/EAF8F7/082B5F/png?text=AR' };
}

export default function TMPersonalDetailsScreen({ navigation }) {
  const app = useApp();
  const [form, setForm] = useState(DEFAULT_PROFILE);
  const [toast, setToast] = useState('');

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  async function loadData() {
    const backendProfile = await fetchBackendProfile(app);
    const profile = backendProfile.ok
      ? normalizeProfile(backendProfile.data, DEFAULT_PROFILE)
      : await readProfile();
    setForm(profile);
  }

  const updateField = (key, value) => {
    setForm(prev => ({ ...prev, [key]: value }));
  };

  const showToast = text => {
    setToast(text);
    setTimeout(() => setToast(''), 1500);
  };

  const goToProfileScreen = () => {
    const routeNames = navigation?.getState?.()?.routeNames || [];

    if (routeNames.includes('TMProfile')) {
      navigation.navigate('TMProfile');
      return;
    }

    navigation.goBack();
  };

  const handleSave = async () => {
    const updated = {
      ...form,
      name: String(form.name || '').trim(),
      phone: String(form.phone || '').trim(),
      email: String(form.email || '').trim(),
      employeeId: String(form.employeeId || '').trim(),
      department: String(form.department || '').trim(),
      designation: String(form.designation || '').trim(),
      location: String(form.location || '').trim(),
    };

    if (!updated.name || !updated.phone || !updated.email) {
      showToast('Please fill name, phone and email');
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

    setForm(normalizeProfile(saved.data, DEFAULT_PROFILE));
    showToast('Personal details saved in database');

    setTimeout(() => {
      goToProfileScreen();
    }, 500);
  };

  return (
    <ManagerShell navigation={navigation} active="More" hideBack>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardWrap}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.topHeader}>
            <TouchableOpacity
              style={styles.backBtn}
              activeOpacity={0.85}
              onPress={() => navigation.goBack()}
            >
              <Ionicons name="arrow-back" size={22} color={COLORS.navy} />
            </TouchableOpacity>

            <View style={{ flex: 1 }}>
              <Text style={styles.headerTitle}>Personal Details</Text>
              <Text style={styles.headerSub}>Update your profile information</Text>
            </View>
          </View>

          <View style={styles.profileTopCard}>
            <Image source={getImageSource(form.avatar)} style={styles.avatar} />

            <View style={{ flex: 1 }}>
              <Text style={styles.nameText} numberOfLines={1}>
                {getDisplayName(form, 'Employee')}
              </Text>
              <Text style={styles.roleText} numberOfLines={1}>
                {getRoleLabel(form.role || form.designation, 'Tele Caller Manager')}
              </Text>
              <Text style={styles.empText} numberOfLines={1}>
                {getDisplayEmployeeId(form, 'Not added')}
              </Text>
            </View>
          </View>

          <View style={styles.card}>
            <Input
              icon="person-outline"
              label="Full Name"
              value={form.name}
              onChangeText={v => updateField('name', v)}
            />

            <Input
              icon="id-card-outline"
              label="Employee ID"
              value={form.employeeId}
              onChangeText={v => updateField('employeeId', v)}
            />

            <Input
              icon="call-outline"
              label="Phone Number"
              value={form.phone}
              onChangeText={v => updateField('phone', v)}
              keyboardType="phone-pad"
            />

            <Input
              icon="mail-outline"
              label="Email Address"
              value={form.email}
              onChangeText={v => updateField('email', v)}
              keyboardType="email-address"
              autoCapitalize="none"
            />

            <Input
              icon="briefcase-outline"
              label="Department"
              value={form.department}
              onChangeText={v => updateField('department', v)}
            />

            <Input
              icon="ribbon-outline"
              label="Designation"
              value={form.designation}
              onChangeText={v => updateField('designation', v)}
            />

            <Input
              icon="location-outline"
              label="Location"
              value={form.location}
              onChangeText={v => updateField('location', v)}
            />
          </View>
        </ScrollView>

          <View style={styles.bottomSaveWrap}>
            <TouchableOpacity
              activeOpacity={0.9}
              style={styles.saveBtn}
              onPress={handleSave}
            >
              <Ionicons name="save-outline" size={20} color="#FFFFFF" />
              <Text style={styles.saveText}>Save Details</Text>
            </TouchableOpacity>
          </View>

        {toast ? (
          <View style={styles.toast}>
            <Text style={styles.toastText}>{toast}</Text>
          </View>
        ) : null}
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
}) {
  return (
    <View style={styles.inputWrap}>
      <Text style={styles.inputLabel}>{label}</Text>

      <View style={styles.inputBox}>
        <Ionicons name={icon} size={18} color={COLORS.teal} />

        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={`Enter ${label}`}
          placeholderTextColor="#97A3B6"
          style={styles.input}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  keyboardWrap: {
    flex: 1,
  },

  scrollContent: {
    paddingBottom: 165,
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

  profileTopCard: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.line,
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

  nameText: {
    color: COLORS.navy,
    fontSize: 18,
    fontWeight: '900',
  },

  roleText: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 3,
  },

  empText: {
    color: COLORS.teal,
    fontSize: 12,
    fontWeight: '900',
    marginTop: 4,
  },

  card: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.line,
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

  inputLabel: {
    color: COLORS.navy,
    fontSize: 13,
    fontWeight: '900',
    marginBottom: 7,
  },

  inputBox: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 14,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FBFDFF',
  },

  input: {
    flex: 1,
    color: COLORS.navy,
    fontSize: 14,
    fontWeight: '700',
    marginLeft: 9,
  },

bottomSaveWrap: {
  position: 'absolute',
  left: 0,
  right: 0,
  bottom: 72,
  backgroundColor: '#F5F8FC',
  paddingHorizontal: 16,
  paddingTop: 10,
  paddingBottom: 10,
  borderTopWidth: 1,
  borderTopColor: COLORS.line,
  zIndex: 50,
  elevation: 20,
},

 saveBtn: {
  minHeight: 54,
  borderRadius: 16,
  backgroundColor: '#00A86B',
  alignItems: 'center',
  justifyContent: 'center',
  flexDirection: 'row',
  shadowColor: '#00A86B',
  shadowOpacity: 0.28,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 5 },
  elevation: 8,
},

 saveText: {
  color: '#FFFFFF',
  fontSize: 15,
  fontWeight: '900',
  marginLeft: 8,
},

  toast: {
    position: 'absolute',
    left: 18,
    right: 18,
    bottom: 82,
    backgroundColor: COLORS.navy,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    zIndex: 50,
  },

  toastText: {
    color: COLORS.white,
    fontWeight: '900',
  },
});
