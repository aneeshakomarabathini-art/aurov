import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { changePassword } from '../api/authApi';
import { useApp } from '../context/AppContext';
import { getDisplayEmail, normalizeProfile } from '../utils/authProfile';

const COLORS = {
  navy: '#082B5F',
  teal: '#008D95',
  green: '#159447',
  red: '#D92D20',
  text: '#24314D',
  muted: '#667085',
  line: '#E2E8F0',
  white: '#FFFFFF',
  bg: '#F7FBFF',
  softTeal: '#EAF9F8',
  softGreen: '#EAF8EE',
  softRed: '#FFF1F1',
};

function PasswordField({ label, value, onChangeText, visible, onToggle, error, autoFocus = false }) {
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputRow, error && styles.inputRowError]}>
        <Ionicons name="lock-closed-outline" size={19} color={COLORS.teal} />
        <TextInput
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoCorrect={false}
          autoFocus={autoFocus}
          placeholder={`Enter ${label.toLowerCase()}`}
          placeholderTextColor="#98A2B3"
          style={styles.input}
          returnKeyType="next"
        />
        <TouchableOpacity activeOpacity={0.8} onPress={onToggle} style={styles.eyeButton}>
          <Ionicons name={visible ? 'eye-off-outline' : 'eye-outline'} size={21} color={COLORS.muted} />
        </TouchableOpacity>
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

export default function ChangePasswordScreen({ navigation }) {
  const app = useApp();
  const user = useMemo(
    () => normalizeProfile(app?.auth?.user || app?.currentUser || app?.user || {}),
    [app?.auth?.user, app?.currentUser, app?.user]
  );
  const email = getDisplayEmail(user, '');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [success, setSuccess] = useState(false);
  const [saving, setSaving] = useState(false);

  const updateValue = (setter, key) => value => {
    setter(value);
    setErrors(old => ({ ...old, [key]: '' }));
    setMessage('');
    setSuccess(false);
  };

  const validate = () => {
    const next = {};
    const current = String(currentPassword || '');
    const nextPassword = String(newPassword || '');
    const confirmation = String(confirmPassword || '');

    if (!current) next.currentPassword = 'Current password is required.';
    if (!nextPassword) {
      next.newPassword = 'New password is required.';
    } else if (nextPassword.length < 6) {
      next.newPassword = 'Use at least 6 characters.';
    } else if (nextPassword === current) {
      next.newPassword = 'New password must be different from current password.';
    }
    if (!confirmation) {
      next.confirmPassword = 'Please confirm your new password.';
    } else if (confirmation !== nextPassword) {
      next.confirmPassword = 'New password and confirm password do not match.';
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async () => {
    if (!validate() || saving) return;

    setSaving(true);
    setMessage('');
    setSuccess(false);
    const result = await changePassword({
      email,
      currentPassword,
      newPassword,
      confirmPassword,
    });
    setSaving(false);

    if (!result?.ok) {
      setMessage(result?.message || 'Unable to change password. Please try again.');
      return;
    }

    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setSuccess(true);
    setMessage('Password changed successfully. Use the new password for your next login.');
  };

  const goBack = () => {
    if (navigation?.canGoBack?.()) navigation.goBack();
    else navigation?.navigate?.('Login');
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <TouchableOpacity activeOpacity={0.8} style={styles.backButton} onPress={goBack}>
            <Ionicons name="arrow-back" size={23} color={COLORS.navy} />
          </TouchableOpacity>
          <View style={styles.headerText}>
            <Text style={styles.headerTitle}>Change Password</Text>
            <Text style={styles.headerSubtitle}>Protect your account with a new password</Text>
          </View>
          <View style={styles.headerLock}>
            <Ionicons name="shield-checkmark-outline" size={23} color={COLORS.teal} />
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={styles.heroCard}>
            <View style={styles.heroIcon}>
              <Ionicons name="key-outline" size={30} color={COLORS.teal} />
            </View>
            <View style={styles.heroTextBox}>
              <Text style={styles.heroTitle}>Secure password update</Text>
              <Text style={styles.heroText}>
                Enter your current password, then choose and confirm a different new password.
              </Text>
            </View>
          </View>

          <View style={styles.formCard}>
            <PasswordField
              label="Current Password"
              value={currentPassword}
              onChangeText={updateValue(setCurrentPassword, 'currentPassword')}
              visible={showCurrent}
              onToggle={() => setShowCurrent(value => !value)}
              error={errors.currentPassword}
              autoFocus
            />
            <PasswordField
              label="New Password"
              value={newPassword}
              onChangeText={updateValue(setNewPassword, 'newPassword')}
              visible={showNew}
              onToggle={() => setShowNew(value => !value)}
              error={errors.newPassword}
            />
            <PasswordField
              label="Confirm New Password"
              value={confirmPassword}
              onChangeText={updateValue(setConfirmPassword, 'confirmPassword')}
              visible={showConfirm}
              onToggle={() => setShowConfirm(value => !value)}
              error={errors.confirmPassword}
            />

            <View style={styles.ruleBox}>
              <Ionicons name="information-circle-outline" size={19} color={COLORS.teal} />
              <Text style={styles.ruleText}>Use at least 6 characters and do not reuse your current password.</Text>
            </View>

            {message ? (
              <View style={[styles.messageBox, success ? styles.successBox : styles.failureBox]}>
                <Ionicons
                  name={success ? 'checkmark-circle-outline' : 'alert-circle-outline'}
                  size={20}
                  color={success ? COLORS.green : COLORS.red}
                />
                <Text style={[styles.messageText, { color: success ? COLORS.green : COLORS.red }]}>{message}</Text>
              </View>
            ) : null}

            <TouchableOpacity
              activeOpacity={0.88}
              style={[styles.submitButton, saving && styles.disabledButton]}
              onPress={submit}
              disabled={saving}
            >
              {saving ? <ActivityIndicator size="small" color={COLORS.white} /> : <Ionicons name="checkmark-circle-outline" size={20} color={COLORS.white} />}
              <Text style={styles.submitText}>{saving ? 'Updating Password...' : 'Update Password'}</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safeArea: { flex: 1, backgroundColor: COLORS.white },
  header: { minHeight: 72, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: COLORS.line, backgroundColor: COLORS.white },
  backButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.softTeal, alignItems: 'center', justifyContent: 'center' },
  headerText: { flex: 1, marginHorizontal: 12 },
  headerTitle: { color: COLORS.navy, fontSize: 19, fontWeight: '900' },
  headerSubtitle: { color: COLORS.muted, fontSize: 11.5, fontWeight: '600', marginTop: 3 },
  headerLock: { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.softTeal, alignItems: 'center', justifyContent: 'center' },
  content: { flexGrow: 1, padding: 18, paddingBottom: 36, backgroundColor: COLORS.bg },
  heroCard: { borderRadius: 18, backgroundColor: COLORS.softTeal, padding: 15, flexDirection: 'row', alignItems: 'center', marginBottom: 15 },
  heroIcon: { width: 56, height: 56, borderRadius: 20, backgroundColor: COLORS.white, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  heroTextBox: { flex: 1 },
  heroTitle: { color: COLORS.navy, fontSize: 16, fontWeight: '900' },
  heroText: { color: COLORS.text, fontSize: 12, lineHeight: 18, fontWeight: '600', marginTop: 4 },
  formCard: { borderRadius: 20, borderWidth: 1, borderColor: COLORS.line, backgroundColor: COLORS.white, padding: 16 },
  fieldWrap: { marginBottom: 15 },
  label: { color: COLORS.navy, fontSize: 12.5, fontWeight: '900', marginBottom: 7 },
  inputRow: { minHeight: 50, borderWidth: 1, borderColor: COLORS.line, borderRadius: 14, flexDirection: 'row', alignItems: 'center', paddingLeft: 13, backgroundColor: COLORS.white },
  inputRowError: { borderColor: COLORS.red, backgroundColor: '#FFF9F8' },
  input: { flex: 1, minHeight: 48, color: COLORS.text, fontSize: 14, fontWeight: '700', paddingHorizontal: 10 },
  eyeButton: { width: 45, height: 48, alignItems: 'center', justifyContent: 'center' },
  errorText: { color: COLORS.red, fontSize: 11, fontWeight: '700', marginTop: 5 },
  ruleBox: { borderRadius: 13, backgroundColor: COLORS.softTeal, padding: 11, flexDirection: 'row', alignItems: 'flex-start', marginBottom: 14 },
  ruleText: { flex: 1, marginLeft: 8, color: COLORS.text, fontSize: 11.5, lineHeight: 17, fontWeight: '700' },
  messageBox: { borderRadius: 13, borderWidth: 1, padding: 11, flexDirection: 'row', alignItems: 'flex-start', marginBottom: 14 },
  successBox: { backgroundColor: COLORS.softGreen, borderColor: '#B7E3C5' },
  failureBox: { backgroundColor: COLORS.softRed, borderColor: '#F3B7B2' },
  messageText: { flex: 1, marginLeft: 8, fontSize: 12, lineHeight: 17, fontWeight: '800' },
  submitButton: { minHeight: 50, borderRadius: 14, backgroundColor: COLORS.teal, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  disabledButton: { opacity: 0.65 },
  submitText: { color: COLORS.white, fontSize: 14, fontWeight: '900', marginLeft: 8 },
});
