import React, { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { CommonActions, useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import { ExecutiveScreen, Card, COLORS } from './TECommon';
import ChangePasswordProfileButton from '../../components/ChangePasswordProfileButton';
import { useApp } from '../../context/AppContext';
import { fetchBackendProfile, saveBackendProfile } from '../../utils/profileSync';
import {
  clearStoredAuthProfile,
  displayValue,
  EMPLOYEE_PROFILE_KEYS,
  getDisplayEmail,
  getDisplayEmployeeId,
  getDisplayName,
  getDisplayPhone,
  getRoleLabel,
  normalizeProfile,
  readStoredAuthProfile,
} from '../../utils/authProfile';

export default function TEProfileScreen({ navigation, route }) {
  const app = useApp();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editingBasic, setEditingBasic] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [draft, setDraft] = useState({ name: '', phone: '', department: '' });

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setMessage('');
    const [backendProfile, storedProfile] = await Promise.all([
      fetchBackendProfile(app).catch(() => ({ ok: false })),
      readStoredAuthProfile(EMPLOYEE_PROFILE_KEYS),
    ]);
    const source = backendProfile?.ok
      ? backendProfile.data
      : storedProfile || route?.params?.employee || route?.params?.user || {};
    setProfile(normalizeProfile(source));
    if (!backendProfile?.ok && !storedProfile) {
      setMessage(backendProfile?.message || 'Unable to load profile from backend.');
    }
    setLoading(false);
  }, [app, route?.params?.employee, route?.params?.user]);

  useFocusEffect(useCallback(() => { loadProfile(); }, [loadProfile]));

  const employee = normalizeProfile(profile || {});
  const employeeName = getDisplayName(employee, 'Not added');
  const employeePhone = getDisplayPhone(employee, 'Not added');
  const department = displayValue(employee.department, 'CRM / Tele Calling');

  function startEditBasic() {
    setDraft({
      name: employeeName === 'Not added' ? '' : employeeName,
      phone: employeePhone === 'Not added' ? '' : employeePhone,
      department,
    });
    setEditingBasic(true);
    setMessage('');
  }

  async function saveBasicInfo() {
    const name = String(draft.name || '').trim();
    const phone = String(draft.phone || '').trim();
    if (!name || !phone) {
      setMessage('Name and phone are required.');
      return;
    }

    setSaving(true);
    const result = await saveBackendProfile({
      name,
      phone,
      department: String(draft.department || '').trim(),
    }, app);
    setSaving(false);

    if (!result.ok) {
      setMessage(result.message || 'Unable to save basic information.');
      return;
    }

    setProfile(normalizeProfile(result.data));
    setEditingBasic(false);
    setMessage('Basic information saved in database.');
  }

  async function handleLogout() {
    await clearStoredAuthProfile();
    if (app?.logout) await app.logout();
    navigation.dispatch(CommonActions.reset({ index: 0, routes: [{ name: 'Login' }] }));
  }

  return (
    <ExecutiveScreen navigation={navigation} title="Executive Profile" subtitle="Manage your basic information." active="Profile">
      {loading ? (
        <Card>
          <View style={localStyles.loading}>
            <ActivityIndicator color={COLORS.green} />
            <Text style={localStyles.loadingText}>Loading profile...</Text>
          </View>
        </Card>
      ) : (
        <Card>
          <View style={localStyles.titleRow}>
            <Text style={localStyles.sectionTitle}>Basic Information</Text>
            <TouchableOpacity onPress={editingBasic ? saveBasicInfo : startEditBasic} disabled={saving}>
              {saving ? (
                <ActivityIndicator size="small" color={COLORS.green} />
              ) : (
                <Ionicons name={editingBasic ? 'checkmark-circle-outline' : 'create-outline'} size={23} color={COLORS.green} />
              )}
            </TouchableOpacity>
          </View>

          {editingBasic ? (
            <>
              <EditField label="Name" value={draft.name} onChangeText={value => setDraft(current => ({ ...current, name: value }))} />
              <EditField label="Phone" value={draft.phone} onChangeText={value => setDraft(current => ({ ...current, phone: value }))} keyboardType="phone-pad" />
              <EditField label="Department" value={draft.department} onChangeText={value => setDraft(current => ({ ...current, department: value }))} />
              <TouchableOpacity style={localStyles.cancel} onPress={() => setEditingBasic(false)} disabled={saving}>
                <Text style={localStyles.cancelText}>Cancel</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <ProfileRow icon="person-outline" label="Name" value={employeeName} />
              <ProfileRow icon="id-card-outline" label="Employee ID" value={getDisplayEmployeeId(employee, 'Not added')} />
              <ProfileRow icon="mail-outline" label="Email" value={getDisplayEmail(employee, 'Not added')} />
              <ProfileRow icon="call-outline" label="Phone" value={employeePhone} />
              <ProfileRow icon="briefcase-outline" label="Role" value={getRoleLabel(employee.role || employee.designation, 'CRM Executive')} />
              <ProfileRow icon="business-outline" label="Department" value={department} />
            </>
          )}
        </Card>
      )}

      {message ? (
        <View style={localStyles.message}>
          <Text style={localStyles.messageText}>{message}</Text>
        </View>
      ) : null}

      <ChangePasswordProfileButton navigation={navigation} compact />
      <TouchableOpacity activeOpacity={0.85} style={localStyles.logoutButton} onPress={handleLogout}>
        <Ionicons name="log-out-outline" size={20} color={COLORS.white} />
        <Text style={localStyles.logoutText}>Logout</Text>
      </TouchableOpacity>
    </ExecutiveScreen>
  );
}

function ProfileRow({ icon, label, value }) {
  return (
    <View style={localStyles.row}>
      <View style={localStyles.icon}><Ionicons name={icon} size={19} color={COLORS.green} /></View>
      <View style={{ flex: 1 }}>
        <Text style={localStyles.label}>{label}</Text>
        <Text style={localStyles.value}>{value}</Text>
      </View>
    </View>
  );
}

function EditField({ label, ...props }) {
  return (
    <View style={localStyles.field}>
      <Text style={localStyles.label}>{label}</Text>
      <TextInput
        {...props}
        style={localStyles.input}
        placeholder={`Enter ${label.toLowerCase()}`}
        placeholderTextColor={COLORS.muted}
      />
    </View>
  );
}

const localStyles = StyleSheet.create({
  loading: { minHeight: 130, alignItems: 'center', justifyContent: 'center' },
  loadingText: { color: COLORS.muted, fontWeight: '800', marginTop: 10 },
  titleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 5 },
  sectionTitle: { flex: 1, color: COLORS.navy, fontSize: 17, fontWeight: '900' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: COLORS.line },
  icon: { width: 38, height: 38, borderRadius: 12, backgroundColor: COLORS.softGreen, alignItems: 'center', justifyContent: 'center', marginRight: 11 },
  label: { color: COLORS.muted, fontSize: 11, fontWeight: '800' },
  value: { color: COLORS.navy, fontSize: 14, fontWeight: '800', marginTop: 3 },
  field: { marginTop: 12 },
  input: { minHeight: 46, borderWidth: 1, borderColor: COLORS.line, borderRadius: 13, paddingHorizontal: 12, color: COLORS.navy, fontWeight: '700', marginTop: 6 },
  cancel: { alignSelf: 'flex-end', marginTop: 12, padding: 8 },
  cancelText: { color: COLORS.red, fontWeight: '900' },
  message: { backgroundColor: COLORS.softOrange, borderRadius: 14, padding: 12, marginBottom: 12 },
  messageText: { color: COLORS.navy, fontWeight: '800' },
  logoutButton: { minHeight: 50, borderRadius: 15, backgroundColor: COLORS.red, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  logoutText: { color: COLORS.white, fontWeight: '900', marginLeft: 8 },
});
