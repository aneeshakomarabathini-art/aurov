import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import HRBottomNavigation from '../../navigation/HRBottomNavigation';
import AsyncStorage from '../../utils/appStorage';
import { updateMyProfile } from '../../api/profileApi';
import { useApp } from '../../context/AppContext';
import {
  EMPLOYEE_PROFILE_KEYS,
  getDisplayEmail,
  getDisplayEmployeeId,
  getDisplayName,
  getDisplayPhone,
  normalizeProfile,
  readStoredAuthProfile,
  saveStoredAuthProfile,
} from '../../utils/authProfile';

const COLORS = {
  navy: '#082B5F',
  teal: '#008B8B',
  tealSoft: '#E7F8F7',
  text: '#24314D',
  muted: '#667085',
  line: '#E2E8F0',
  white: '#FFFFFF',
  bg: '#FBFEFF',
  red: '#D92D20',
};

const EMPTY_FORM = {
  name: '',
  phone: '',
  email: '',
  branch: '',
};

export default function HRPersonalDetailsScreen({ navigation, route }) {
  const app = useApp();
  const { width, height } = useWindowDimensions();
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    const stored = await readStoredAuthProfile(EMPLOYEE_PROFILE_KEYS);
    const normalized = normalizeProfile(route?.params?.employee || route?.params?.user || stored || {}, {
      role: 'HR_ADMINISTRATION',
      department: 'HR & Administration',
    });

    setProfile(normalized);
    setForm({
      name: getDisplayName(normalized, ''),
      phone: getDisplayPhone(normalized, ''),
      email: getDisplayEmail(normalized, ''),
      branch: String(normalized.branch || normalized.location || normalized.workLocation || '').trim(),
    });
    setLoading(false);
  }, [route?.params?.employee, route?.params?.user]);

  useFocusEffect(
    useCallback(() => {
      loadProfile();
    }, [loadProfile])
  );

  useEffect(() => {
    return () => setSaving(false);
  }, []);

  const setField = (key, value) => {
    setForm(current => ({ ...current, [key]: value }));
  };

  const validate = () => {
    if (!form.name.trim()) return 'Name is required.';
    if (!form.email.trim()) return 'Email is required.';
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) return 'Enter a valid email address.';
    if (form.phone.trim() && !/^[0-9+\-\s]{7,18}$/.test(form.phone.trim())) return 'Enter a valid phone number.';
    return '';
  };

  const saveProfile = async () => {
    const validationError = validate();
    if (validationError) {
      Alert.alert('Check details', validationError);
      return;
    }

    setSaving(true);
    const result = await updateMyProfile({
      name: form.name.trim(),
      mobileNumber: form.phone.trim(),
      email: form.email.trim(),
      branch: form.branch.trim(),
    });
    setSaving(false);

    if (!result?.ok) {
      Alert.alert('Unable to update profile', result?.message || 'Backend did not save the profile.');
      return;
    }

    const updated = normalizeProfile(
      result?.data?.user || { ...profile, ...form },
      {
        ...profile,
        role: profile?.role || 'HR_ADMINISTRATION',
        department: profile?.department || 'HR & Administration',
      }
    );

    if (result?.data?.token) await AsyncStorage.setItem('AUTH_TOKEN', result.data.token);
    await saveStoredAuthProfile(updated, EMPLOYEE_PROFILE_KEYS);
    app.setAuth(updated, updated.role || 'HR_ADMINISTRATION');
    await app.refreshFromBackend().catch(() => null);
    setProfile(updated);
    setForm({
      name: getDisplayName(updated, ''),
      phone: getDisplayPhone(updated, ''),
      email: getDisplayEmail(updated, ''),
      branch: String(updated.branch || updated.location || updated.workLocation || '').trim(),
    });
    Alert.alert('Saved', result?.data?.emailChanged ? 'Profile and email updated securely. Your login token was refreshed.' : 'Your profile details were updated in the backend.');
  };

  return (
    <SafeAreaView style={[styles.safe, Platform.OS === 'web' ? { width, height } : null]}>
      <View style={styles.page}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
        >
          <View style={styles.header}>
            <TouchableOpacity style={styles.backButton} onPress={() => navigation?.goBack?.()}>
              <Ionicons name="arrow-back" size={22} color={COLORS.navy} />
            </TouchableOpacity>
            <View style={styles.headerTextWrap}>
              <Text style={styles.headerTitle}>Profile</Text>
              <Text style={styles.headerSubtitle}>Edit your personal details</Text>
            </View>
          </View>

          {loading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color={COLORS.teal} />
              <Text style={styles.loadingText}>Loading profile...</Text>
            </View>
          ) : (
            <View style={styles.card}>
              <Field
                label="Full Name"
                value={form.name}
                onChangeText={value => setField('name', value)}
                icon="person-outline"
                autoCapitalize="words"
              />
              <Field
                label="Phone Number"
                value={form.phone}
                onChangeText={value => setField('phone', value)}
                icon="call-outline"
                keyboardType="phone-pad"
              />
              <Field
                label="Email"
                value={form.email}
                onChangeText={value => setField('email', value)}
                icon="mail-outline"
                keyboardType="email-address"
                autoCapitalize="none"
              />
              <Field
                label="Branch / Work Location"
                value={form.branch}
                onChangeText={value => setField('branch', value)}
                icon="location-outline"
                autoCapitalize="words"
              />

              <View style={styles.readOnlyBox}>
                <View style={styles.readOnlyRow}>
                  <Text style={styles.readOnlyLabel}>Employee ID</Text>
                  <Text style={styles.readOnlyValue}>{getDisplayEmployeeId(profile, 'Not added')}</Text>
                </View>
                <View style={styles.readOnlyRow}>
                  <Text style={styles.readOnlyLabel}>Department</Text>
                  <Text style={styles.readOnlyValue}>{profile?.department || 'HR & Administration'}</Text>
                </View>
              </View>

              <TouchableOpacity
                activeOpacity={0.88}
                style={[styles.saveButton, saving && styles.saveButtonDisabled]}
                disabled={saving}
                onPress={saveProfile}
              >
                {saving ? (
                  <ActivityIndicator size="small" color={COLORS.white} />
                ) : (
                  <Ionicons name="save-outline" size={19} color={COLORS.white} />
                )}
                <Text style={styles.saveText}>{saving ? 'Saving...' : 'Save Changes'}</Text>
              </TouchableOpacity>
            </View>
          )}

          <View style={{ height: 105 }} />
        </ScrollView>
        <HRBottomNavigation navigation={navigation} active="More" />
      </View>
    </SafeAreaView>
  );
}

function Field({ label, icon, ...inputProps }) {
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.inputWrap}>
        <Ionicons name={icon} size={19} color={COLORS.teal} />
        <TextInput
          {...inputProps}
          style={styles.input}
          placeholderTextColor="#98A2B3"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  page: { flex: 1, backgroundColor: COLORS.bg },
  content: { paddingHorizontal: 16, paddingTop: 14 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  headerTextWrap: { flex: 1 },
  headerTitle: { color: COLORS.navy, fontSize: 24, fontWeight: '900' },
  headerSubtitle: { marginTop: 3, color: COLORS.muted, fontSize: 13, fontWeight: '600' },
  loadingBox: { minHeight: 240, alignItems: 'center', justifyContent: 'center' },
  loadingText: { marginTop: 12, color: COLORS.muted, fontWeight: '700' },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 16,
    shadowColor: '#0B1F3D',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 3,
  },
  fieldWrap: { marginBottom: 15 },
  label: { color: COLORS.navy, fontSize: 13, fontWeight: '800', marginBottom: 7 },
  inputWrap: {
    minHeight: 50,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 12,
    paddingHorizontal: 13,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FCFEFF',
  },
  input: { flex: 1, marginLeft: 10, color: COLORS.text, fontSize: 14, paddingVertical: 12 },
  readOnlyBox: { backgroundColor: COLORS.tealSoft, borderRadius: 12, padding: 13, marginTop: 2 },
  readOnlyRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 },
  readOnlyLabel: { color: COLORS.muted, fontSize: 12, fontWeight: '700' },
  readOnlyValue: { color: COLORS.navy, fontSize: 12, fontWeight: '900', marginLeft: 12, flex: 1, textAlign: 'right' },
  saveButton: {
    marginTop: 18,
    minHeight: 50,
    borderRadius: 12,
    backgroundColor: COLORS.teal,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButtonDisabled: { opacity: 0.65 },
  saveText: { marginLeft: 8, color: COLORS.white, fontSize: 15, fontWeight: '900' },
});
