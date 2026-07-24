import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { OperationsShell, COLORS } from './OperationsShared';
import { useApp } from '../../context/AppContext';
import { normalizeProfile } from '../../utils/authProfile';
import { fetchBackendProfile, saveBackendProfile } from '../../utils/profileSync';

const EMPTY_FORM = {
  name: '',
  phone: '',
  alternatePhone: '',
  email: '',
  dateOfBirth: '',
  gender: '',
  occupation: '',
  department: '',
  designation: '',
  branch: '',
  address: '',
  city: '',
  state: '',
  pincode: '',
  emergencyContact: '',
};

const FIELD_GROUPS = [
  {
    title: 'Basic Information',
    fields: [
      { key: 'name', label: 'Full Name', icon: 'person-outline', required: true },
      { key: 'phone', label: 'Phone Number', icon: 'call-outline', keyboardType: 'phone-pad', required: true },
      { key: 'alternatePhone', label: 'Alternate Phone', icon: 'phone-portrait-outline', keyboardType: 'phone-pad' },
      { key: 'email', label: 'Email Address', icon: 'mail-outline', keyboardType: 'email-address', autoCapitalize: 'none', required: true },
      { key: 'dateOfBirth', label: 'Date of Birth', icon: 'calendar-outline', placeholder: 'YYYY-MM-DD' },
      { key: 'gender', label: 'Gender', icon: 'male-female-outline' },
      { key: 'occupation', label: 'Occupation', icon: 'briefcase-outline' },
    ],
  },
  {
    title: 'Work Information',
    fields: [
      { key: 'department', label: 'Department', icon: 'business-outline' },
      { key: 'designation', label: 'Designation', icon: 'ribbon-outline' },
      { key: 'branch', label: 'Branch / Work Location', icon: 'location-outline' },
    ],
  },
  {
    title: 'Address & Emergency',
    fields: [
      { key: 'address', label: 'Address', icon: 'home-outline', multiline: true },
      { key: 'city', label: 'City', icon: 'business-outline' },
      { key: 'state', label: 'State', icon: 'map-outline' },
      { key: 'pincode', label: 'Pincode', icon: 'navigate-outline', keyboardType: 'number-pad' },
      { key: 'emergencyContact', label: 'Emergency Contact', icon: 'medkit-outline', keyboardType: 'phone-pad' },
    ],
  },
];

function toForm(profile = {}) {
  const normalized = normalizeProfile(profile || {});
  return {
    name: normalized.name || normalized.fullName || '',
    phone: normalized.phone || normalized.mobile || normalized.mobileNumber || '',
    alternatePhone: normalized.alternatePhone || '',
    email: normalized.email || '',
    dateOfBirth: normalized.dateOfBirth || normalized.dob || '',
    gender: normalized.gender || '',
    occupation: normalized.occupation || '',
    department: normalized.department || '',
    designation: normalized.designation || '',
    branch: normalized.branch || normalized.location || '',
    address: normalized.address || '',
    city: normalized.city || '',
    state: normalized.state || '',
    pincode: normalized.pincode || '',
    emergencyContact: normalized.emergencyContact || '',
  };
}

export default function OperationsPersonalDetailsScreen({ navigation }) {
  const app = useApp();
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState({ type: '', text: '' });

  const localProfile = useMemo(
    () => app?.auth?.user || app?.currentUser || app?.profiles?.operationsHead || {},
    [app?.auth?.user, app?.currentUser, app?.profiles?.operationsHead]
  );

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoading(true);
      setStatus({ type: '', text: '' });
      setForm(toForm(localProfile));
      fetchBackendProfile(app)
        .then(result => {
          if (!active) return;
          if (result?.ok) {
            setForm(toForm(result.data));
          } else {
            setStatus({ type: 'error', text: result?.message || 'Unable to load saved profile.' });
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [app, localProfile])
  );

  const updateField = (key, value) => {
    setForm(current => ({ ...current, [key]: value }));
    if (status.text) setStatus({ type: '', text: '' });
  };

  const save = async () => {
    const name = form.name.trim();
    const phone = form.phone.trim();
    const email = form.email.trim().toLowerCase();

    if (!name || !phone || !email) {
      setStatus({ type: 'error', text: 'Full name, phone number and email address are required.' });
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setStatus({ type: 'error', text: 'Enter a valid email address.' });
      return;
    }

    setSaving(true);
    setStatus({ type: '', text: '' });
    const result = await saveBackendProfile({
      name,
      phone,
      mobileNumber: phone,
      email,
      alternatePhone: form.alternatePhone.trim(),
      dateOfBirth: form.dateOfBirth.trim(),
      gender: form.gender.trim(),
      occupation: form.occupation.trim(),
      department: form.department.trim(),
      designation: form.designation.trim(),
      branch: form.branch.trim(),
      address: form.address.trim(),
      city: form.city.trim(),
      state: form.state.trim(),
      pincode: form.pincode.trim(),
      emergencyContact: form.emergencyContact.trim(),
    }, app);
    setSaving(false);

    if (!result?.ok) {
      setStatus({ type: 'error', text: result?.message || 'Profile details were not saved.' });
      return;
    }

    setForm(toForm(result.data));
    setStatus({ type: 'success', text: 'Personal details saved successfully in the database.' });
  };

  return (
    <OperationsShell navigation={navigation} active="Profile" hideBack={false}>
      <View style={styles.titleRow}>
        <View style={styles.titleIcon}>
          <Ionicons name="person-outline" size={24} color={COLORS.teal} />
        </View>
        <View style={styles.titleTextWrap}>
          <Text style={styles.title}>Personal Details</Text>
          <Text style={styles.subtitle}>Update the information stored for your account.</Text>
        </View>
      </View>

      {loading ? (
        <View style={styles.loadingCard}>
          <ActivityIndicator color={COLORS.teal} />
          <Text style={styles.loadingText}>Loading saved details...</Text>
        </View>
      ) : (
        <>
          {FIELD_GROUPS.map(group => (
            <View key={group.title}>
              <Text style={styles.sectionTitle}>{group.title}</Text>
              <View style={styles.formCard}>
                {group.fields.map((field, index) => (
                  <View
                    key={field.key}
                    style={[styles.fieldWrap, index === group.fields.length - 1 && styles.fieldWrapLast]}
                  >
                    <Text style={styles.label}>
                      {field.label}{field.required ? <Text style={styles.required}> *</Text> : null}
                    </Text>
                    <View style={[styles.inputRow, field.multiline && styles.inputRowMultiline]}>
                      <Ionicons name={field.icon} size={19} color={COLORS.teal} style={styles.inputIcon} />
                      <TextInput
                        value={form[field.key]}
                        onChangeText={value => updateField(field.key, value)}
                        placeholder={field.placeholder || `Enter ${field.label.toLowerCase()}`}
                        placeholderTextColor="#9AA5B5"
                        keyboardType={field.keyboardType || 'default'}
                        autoCapitalize={field.autoCapitalize || 'sentences'}
                        multiline={field.multiline}
                        textAlignVertical={field.multiline ? 'top' : 'center'}
                        style={[styles.input, field.multiline && styles.multilineInput]}
                      />
                    </View>
                  </View>
                ))}
              </View>
            </View>
          ))}

          {status.text ? (
            <View style={[styles.statusCard, status.type === 'success' ? styles.successCard : styles.errorCard]}>
              <Ionicons
                name={status.type === 'success' ? 'checkmark-circle-outline' : 'alert-circle-outline'}
                size={20}
                color={status.type === 'success' ? COLORS.green : COLORS.red}
              />
              <Text style={[styles.statusText, { color: status.type === 'success' ? COLORS.green : COLORS.red }]}>
                {status.text}
              </Text>
            </View>
          ) : null}

          <TouchableOpacity
            activeOpacity={0.86}
            style={[styles.saveButton, saving && styles.saveButtonDisabled]}
            disabled={saving}
            onPress={save}
          >
            {saving ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <>
                <Ionicons name="save-outline" size={20} color={COLORS.white} />
                <Text style={styles.saveText}>Save Personal Details</Text>
              </>
            )}
          </TouchableOpacity>
        </>
      )}
    </OperationsShell>
  );
}

const styles = StyleSheet.create({
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 18,
    marginBottom: 8,
  },
  titleIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: '#E7F8F7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  titleTextWrap: { flex: 1 },
  title: { color: COLORS.navy, fontSize: 23, fontWeight: '900' },
  subtitle: { color: COLORS.text, fontSize: 12.5, lineHeight: 18, marginTop: 3 },
  loadingCard: {
    minHeight: 150,
    marginTop: 20,
    backgroundColor: COLORS.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: { color: COLORS.muted, fontSize: 12.5, fontWeight: '700', marginTop: 10 },
  sectionTitle: {
    color: COLORS.navy,
    fontSize: 16,
    fontWeight: '900',
    marginTop: 20,
    marginBottom: 9,
  },
  formCard: {
    backgroundColor: COLORS.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingHorizontal: 14,
  },
  fieldWrap: { paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: COLORS.line },
  fieldWrapLast: { borderBottomWidth: 0 },
  label: { color: COLORS.navy, fontSize: 12.5, fontWeight: '800', marginBottom: 7 },
  required: { color: COLORS.red },
  inputRow: {
    minHeight: 48,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.bg,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  inputRowMultiline: { alignItems: 'flex-start', paddingTop: 12 },
  inputIcon: { marginRight: 9 },
  input: { flex: 1, color: COLORS.navy, fontSize: 13.5, fontWeight: '600', paddingVertical: 0 },
  multilineInput: { minHeight: 78, paddingTop: 0, paddingBottom: 8 },
  statusCard: {
    marginTop: 16,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  successCard: { backgroundColor: COLORS.greenSoft, borderColor: '#B9E4CF' },
  errorCard: { backgroundColor: COLORS.redSoft, borderColor: '#F3C5CA' },
  statusText: { flex: 1, marginLeft: 8, fontSize: 12, lineHeight: 17, fontWeight: '700' },
  saveButton: {
    minHeight: 52,
    marginTop: 18,
    marginBottom: 18,
    borderRadius: 15,
    backgroundColor: COLORS.teal,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButtonDisabled: { opacity: 0.6 },
  saveText: { color: COLORS.white, fontSize: 14.5, fontWeight: '900', marginLeft: 8 },
});
