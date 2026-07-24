import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Image, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import AsyncStorage from '../../utils/appStorage';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import { FinanceShell, PageTitle, COLORS, SHADOW } from './FinanceShared';
import { getMyProfile, updateMyProfile } from '../../api/profileApi';
import { useApp } from '../../context/AppContext';
import {
  EMPLOYEE_PROFILE_KEYS,
  getDisplayEmployeeId,
  normalizeProfile,
  saveStoredAuthProfile,
} from '../../utils/authProfile';

const EMPTY = { name: '', phone: '', email: '', branch: '', avatarUrl: '' };

export default function FinancePersonalDetailsScreen({ navigation }) {
  const app = useApp();
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const result = await getMyProfile();
    const user = normalizeProfile(result?.ok ? result.data : app.currentUser || {}, {
      role: 'ACCOUNTS_FINANCE',
      department: 'Accounts & Finance',
    });
    setProfile(user);
    setForm({
      name: String(user.name || user.fullName || ''),
      phone: String(user.phone || user.mobile || user.mobileNumber || ''),
      email: String(user.email || ''),
      branch: String(user.branch || user.location || user.workLocation || ''),
      avatarUrl: String(user.avatarUrl || user.avatar || ''),
    });
    setLoading(false);
  }, [app.currentUser]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const updateField = (key, value) => setForm(current => ({ ...current, [key]: value }));

  const save = async () => {
    if (!form.name.trim() || !/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      Alert.alert('Check details', 'Enter a valid name and email address.');
      return;
    }

    setSaving(true);
    const result = await updateMyProfile({
      name: form.name.trim(),
      mobileNumber: form.phone.trim(),
      email: form.email.trim(),
      branch: form.branch.trim(),
      avatarUrl: form.avatarUrl.trim(),
    });
    setSaving(false);

    if (!result?.ok) {
      Alert.alert('Unable to save', result?.message || 'Backend did not save the profile.');
      return;
    }

    const updated = normalizeProfile(result.data?.user || form, {
      role: 'ACCOUNTS_FINANCE',
      department: 'Accounts & Finance',
    });
    if (result.data?.token) await AsyncStorage.setItem('AUTH_TOKEN', result.data.token);
    await saveStoredAuthProfile(updated, EMPLOYEE_PROFILE_KEYS);
    app.setAuth(updated, updated.role || 'ACCOUNTS_FINANCE');
    await app.refreshFromBackend().catch(() => null);
    setProfile(updated);
    setEditing(false);
    Alert.alert('Saved', result.data?.emailChanged ? 'Profile saved and your login token was refreshed.' : 'Profile saved successfully.');
  };

  return (
    <FinanceShell navigation={navigation} active="Profile" showBack>
      <PageTitle title="Personal Details" subtitle="View and edit your Accounts & Finance profile." />
      {loading ? (
        <View style={styles.loading}><ActivityIndicator size="large" color={COLORS.teal} /></View>
      ) : (
        <>
          <View style={styles.profileCard}>
            {form.avatarUrl ? (
              <Image source={{ uri: form.avatarUrl }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarFallback]}>
                <Ionicons name="person" size={38} color={COLORS.teal} />
              </View>
            )}
            <View style={styles.profileInfo}>
              <Text style={styles.name} numberOfLines={1}>{form.name || 'Finance Employee'}</Text>
              <Text style={styles.role}>Accounts & Finance</Text>
              <Text style={styles.employeeId}>{getDisplayEmployeeId(profile, 'Employee ID not added')}</Text>
            </View>
            <TouchableOpacity style={styles.editButton} onPress={() => setEditing(value => !value)}>
              <Ionicons name={editing ? 'close' : 'create-outline'} size={20} color={COLORS.teal} />
            </TouchableOpacity>
          </View>

          <Text style={styles.sectionTitle}>{editing ? 'Edit Details' : 'Profile Details'}</Text>
          <View style={styles.detailsCard}>
            <Field label="Full Name" value={form.name} editable={editing} onChangeText={value => updateField('name', value)} />
            <Field label="Phone" value={form.phone} editable={editing} onChangeText={value => updateField('phone', value)} keyboardType="phone-pad" />
            <Field label="Email" value={form.email} editable={editing} onChangeText={value => updateField('email', value)} keyboardType="email-address" autoCapitalize="none" />
            <Field label="Branch / Work Location" value={form.branch} editable={editing} onChangeText={value => updateField('branch', value)} />
            {editing ? <Field label="Avatar URL (optional)" value={form.avatarUrl} editable onChangeText={value => updateField('avatarUrl', value)} autoCapitalize="none" /> : null}
          </View>

          {editing ? (
            <TouchableOpacity style={[styles.saveButton, saving && styles.disabled]} disabled={saving} onPress={save}>
              {saving ? <ActivityIndicator color={COLORS.white} /> : <Ionicons name="save-outline" size={20} color={COLORS.white} />}
              <Text style={styles.saveText}>{saving ? 'Saving...' : 'Save Changes'}</Text>
            </TouchableOpacity>
          ) : null}
        </>
      )}
    </FinanceShell>
  );
}

function Field({ label, editable, ...props }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput {...props} editable={editable} style={[styles.input, !editable && styles.readOnly]} placeholderTextColor={COLORS.muted} />
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { minHeight: 320, alignItems: 'center', justifyContent: 'center' },
  profileCard: { backgroundColor: COLORS.white, borderRadius: 18, borderWidth: 1, borderColor: COLORS.line, padding: 18, flexDirection: 'row', alignItems: 'center', ...SHADOW },
  avatar: { width: 76, height: 76, borderRadius: 38, marginRight: 15, backgroundColor: COLORS.blueSoft },
  avatarFallback: { alignItems: 'center', justifyContent: 'center' },
  profileInfo: { flex: 1 },
  name: { color: COLORS.navy, fontSize: 20, fontWeight: '900' },
  role: { marginTop: 4, color: COLORS.muted, fontSize: 13, fontWeight: '700' },
  employeeId: { marginTop: 5, color: COLORS.teal, fontSize: 12, fontWeight: '800' },
  editButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.greenSoft, alignItems: 'center', justifyContent: 'center' },
  sectionTitle: { marginTop: 24, marginBottom: 12, color: COLORS.navy, fontSize: 17, fontWeight: '900' },
  detailsCard: { backgroundColor: COLORS.white, borderRadius: 16, borderWidth: 1, borderColor: COLORS.line, padding: 15, ...SHADOW },
  field: { marginBottom: 14 },
  label: { color: COLORS.muted, fontSize: 11.5, fontWeight: '800', marginBottom: 6 },
  input: { minHeight: 48, borderWidth: 1, borderColor: COLORS.line, borderRadius: 11, paddingHorizontal: 12, color: COLORS.navy, fontSize: 14, fontWeight: '700', backgroundColor: COLORS.white },
  readOnly: { backgroundColor: '#F7F9FC', color: COLORS.navy },
  saveButton: { marginTop: 18, minHeight: 50, borderRadius: 13, backgroundColor: COLORS.teal, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  saveText: { color: COLORS.white, fontSize: 14, fontWeight: '900', marginLeft: 8 },
  disabled: { opacity: 0.65 },
});
