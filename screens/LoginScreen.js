/**
 * LoginScreen.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Single real-app login for Aurov Realty.
 * No role selection buttons.
 * User enters credentials once; backend returns the role; app opens the matching portal.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  ImageBackground,
  TextInput,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  StatusBar,
  Platform,
  ActivityIndicator,
  KeyboardAvoidingView,
} from 'react-native';
import { Ionicons, Feather } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { loginUser, changePassword } from '../api/authApi';
import { useApp } from '../context/AppContext';

// ─── Constants ────────────────────────────────────────────────────────────────
const COLORS = {
  navy: '#0C2E78',
  blue: '#1D8AA7',
  green: '#38C61A',
  red: '#D92D20',
  redSoft: '#FFE7E5',
  orange: '#F57C00',
  orangeSoft: '#FFF4DE',
  text: '#24324A',
  subText: '#6B768A',
  border: '#D9E0EA',
  white: '#FFFFFF',
  card: '#FFFFFF',
  lightBlue: '#EAF6FB',
  successSoft: '#EAF8E7',
};

/**
 * Backend role → React Navigation route.
 * Login is decided only by credentials and backend role, like a real app.
 */
const ROLE_SCREEN_MAP = {
  CUSTOMER: 'CustomerHome',
  OPERATION_HEAD: 'OperationsDashboard',
  ADMIN: 'AdminDashboard',
  SALES_EXECUTIVE: 'EmployeeDashboard',
  SALES_MANAGER: 'SMDashboard',
  TELE_CALLER: 'TEDashboard',
  TELE_CALLER_MANAGER: 'TMDashboard',
  MARKETING_EXECUTIVE: 'MEDashboard',
  MARKETING_MANAGER: 'MarketingManagerDashboard',
  HR_ADMINISTRATION: 'HRDashboard',
  HR_ADMIN: 'HRDashboard',
  ACCOUNTS_FINANCE: 'CustomerPayments',
  ACCOUNT_FINANCE: 'CustomerPayments',
  MANAGING_DIRECTOR: 'AdminDashboard',
};

const ROLE_LABEL_MAP = {
  CUSTOMER: 'Customer',
  OPERATION_HEAD: 'Operations Head',
  ADMIN: 'Admin',
  SALES_EXECUTIVE: 'Sales Executive',
  SALES_MANAGER: 'Sales Manager',
  TELE_CALLER: 'Tele Caller',
  TELE_CALLER_MANAGER: 'Tele Caller Manager',
  MARKETING_EXECUTIVE: 'Marketing Executive',
  MARKETING_MANAGER: 'Marketing Manager',
  HR_ADMINISTRATION: 'HR & Administration',
  HR_ADMIN: 'HR & Administration',
  ACCOUNTS_FINANCE: 'Accounts & Finance',
  ACCOUNT_FINANCE: 'Accounts & Finance',
  MANAGING_DIRECTOR: 'Managing Director',
};

// ─── Storage keys ──────────────────────────────────────────────────────────────
const STORAGE_AUTH_TOKEN = 'AUTH_TOKEN';
const STORAGE_AUTH_USER = 'AUTH_USER';
const STEP_LOGIN = 'LOGIN';
const STEP_FORCE_PASSWORD_RESET = 'FORCE_PASSWORD_RESET';

// ─── Helpers ──────────────────────────────────────────────────────────────────
function clean(value) {
  return String(value || '').trim();
}

function normalizeRole(role) {
  return String(role || '')
    .trim()
    .toUpperCase()
    .replace(/&/g, ' AND ')
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
}

function getRoleLabel(role) {
  const normalizedRole = normalizeRole(role);
  return ROLE_LABEL_MAP[normalizedRole] || normalizedRole.replace(/_/g, ' ');
}

async function persistAuthData(token, user) {
  try {
    const normalizedRole = normalizeRole(user && user.role);
    const authUser = { ...(user || {}), role: normalizedRole };
    const authJson = JSON.stringify(authUser);
    const commonRows = [
      [STORAGE_AUTH_TOKEN, token],
      [STORAGE_AUTH_USER, authJson],
      ['CURRENT_USER', authJson],
      ['LOGGED_IN_USER', authJson],
      ['CURRENT_ROLE', normalizedRole.toLowerCase()],
      ['LOGIN_ROLE', normalizedRole.toLowerCase()],
    ];

    const roleRows = normalizedRole === 'CUSTOMER'
      ? [
          ['CURRENT_CUSTOMER', authJson],
          ['AUTH_CUSTOMER', authJson],
          ['CUSTOMER_PROFILE', authJson],
        ]
      : [
          ['LOGGED_IN_EMPLOYEE', authJson],
          ['AUTH_EMPLOYEE', authJson],
          ['EMPLOYEE_PROFILE', authJson],
          ['STAFF_USER', authJson],
          ['STAFF_AUTH', authJson],
          ['EMPLOYEE_AUTH', authJson],
        ];

    await AsyncStorage.multiSet([...commonRows, ...roleRows]);
  } catch (_) {
    // Non-fatal. Navigation can still continue.
  }
}

// ─── Sub-components ───────────────────────────────────────────────────────────
function LoginErrorBox({ message }) {
  if (!message) return null;
  return (
    <View style={styles.errorBox}>
      <Ionicons name="alert-circle-outline" size={18} color={COLORS.red} />
      <Text style={styles.errorText}>{message}</Text>
    </View>
  );
}

function InfoBox({ message }) {
  if (!message) return null;
  return (
    <View style={styles.infoBox}>
      <Ionicons name="information-circle-outline" size={18} color={COLORS.blue} />
      <Text style={styles.infoText}>{message}</Text>
    </View>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function LoginScreen({ navigation }) {
  const app = useApp();
  const [step, setStep] = useState(STEP_LOGIN);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [pendingLogin, setPendingLogin] = useState(null);

  function openDashboard(screenName, params = {}) {
    try {
      navigation.reset({
        index: 0,
        routes: [{ name: screenName, params }],
      });
    } catch (_) {
      navigation.navigate(screenName, params);
    }
  }

  async function handleLogin() {
    setError('');
    setInfoMsg('');

    const emailValue = clean(email).toLowerCase();
    const passwordValue = clean(password);

    if (!emailValue) {
      setError('Please enter your email address.');
      return;
    }
    if (!passwordValue) {
      setError('Please enter your password.');
      return;
    }

    setLoading(true);
    const result = await loginUser({ email: emailValue, password: passwordValue });
    setLoading(false);

    if (!result.ok) {
      const message = result.message || '';
      const lowerMessage = message.toLowerCase();

      if (lowerMessage.includes('not found') || lowerMessage.includes('no account')) {
        setError('Account not found. Please check your email or register as a customer.');
        setInfoMsg('Customers can create a new account from the Register button below. Employees receive credentials from Operations Head.');
        return;
      }

      if (lowerMessage.includes('verify email') || lowerMessage.includes('email otp')) {
        setError('Please verify your email OTP before login.');
        return;
      }

      if (lowerMessage.includes('not active')) {
        setError('Your account is not active. Please contact the office/admin.');
        return;
      }

      if (lowerMessage.includes('invalid email') || lowerMessage.includes('invalid')) {
        setError('Invalid email or password. Please check your credentials.');
        return;
      }

      setError(message || 'Login failed. Please try again.');
      return;
    }

    const { token, user } = result.data || {};
    if (!token || !user) {
      setError('Unexpected server response. Please restart the app and try again.');
      return;
    }

    const userRole = normalizeRole(user.role);
    const targetScreen = ROLE_SCREEN_MAP[userRole];

    if (!targetScreen) {
      setError('Your role is not configured in the app. Please contact admin.');
      return;
    }

    const normalizedUser = { ...user, role: userRole };

    if (normalizedUser.mustChangePassword && userRole !== 'CUSTOMER') {
      setPendingLogin({
        token,
        user: normalizedUser,
        targetScreen,
        roleLabel: getRoleLabel(userRole),
        currentPassword: passwordValue,
        email: emailValue,
      });
      setNewPassword('');
      setConfirmPassword('');
      setShowNewPassword(false);
      setShowConfirmPassword(false);
      setStep(STEP_FORCE_PASSWORD_RESET);
      setInfoMsg('For security, please create your own password before entering the portal.');
      setError('');
      return;
    }

    await persistAuthData(token, normalizedUser);
    app.setAuth(normalizedUser, userRole);
    await app.refreshFromBackend().catch(() => null);

    openDashboard(targetScreen, {
      user: normalizedUser,
      token,
      role: userRole,
      roleLabel: getRoleLabel(userRole),
    });
  }

  async function handleForcePasswordChange() {
    setError('');
    setInfoMsg('');

    if (!pendingLogin) {
      setStep(STEP_LOGIN);
      setError('Login session expired. Please login again.');
      return;
    }

    const newPasswordValue = clean(newPassword);
    const confirmPasswordValue = clean(confirmPassword);

    if (!newPasswordValue) {
      setError('Please enter your new password.');
      return;
    }
    if (newPasswordValue.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (newPasswordValue === pendingLogin.currentPassword) {
      setError('New password should be different from the temporary password.');
      return;
    }
    if (!confirmPasswordValue) {
      setError('Please confirm your new password.');
      return;
    }
    if (newPasswordValue !== confirmPasswordValue) {
      setError('New password and confirm password do not match.');
      return;
    }

    setLoading(true);
    const result = await changePassword({
      email: pendingLogin.email,
      currentPassword: pendingLogin.currentPassword,
      newPassword: newPasswordValue,
      confirmPassword: confirmPasswordValue,
    }, pendingLogin.token);
    setLoading(false);

    if (!result.ok) {
      setError(result.message || 'Password reset failed. Please try again.');
      return;
    }

    const updatedUser = { ...pendingLogin.user, mustChangePassword: false };
    await persistAuthData(pendingLogin.token, updatedUser);
    app.setAuth(updatedUser, updatedUser.role);
    await app.refreshFromBackend().catch(() => null);

    openDashboard(pendingLogin.targetScreen, {
      user: updatedUser,
      token: pendingLogin.token,
      role: updatedUser.role,
      roleLabel: pendingLogin.roleLabel,
    });
  }

  function backToLoginFromReset() {
    setPendingLogin(null);
    setNewPassword('');
    setConfirmPassword('');
    setError('');
    setInfoMsg('');
    setStep(STEP_LOGIN);
  }

  function renderForcePasswordReset() {
    return (
      <View style={styles.formCard}>
        <View style={styles.autoLoginBox}>
          <View style={styles.autoLoginIcon}>
            <Ionicons name="key-outline" size={28} color={COLORS.blue} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.autoLoginTitle}>Reset Temporary Password</Text>
            <Text style={styles.autoLoginSub}>
              This is your first employee login. Create a new password to continue.
            </Text>
          </View>
        </View>

        <InfoBox message={infoMsg} />
        <LoginErrorBox message={error} />

        <View style={styles.lockNoticeBox}>
          <Ionicons name="shield-checkmark-outline" size={21} color={COLORS.green} />
          <Text style={styles.lockNoticeText}>
            Email: {pendingLogin?.email || clean(email).toLowerCase()}
          </Text>
        </View>

        <View style={styles.inputWrap}>
          <Feather
            name="lock"
            size={22}
            color={COLORS.subText}
            style={styles.inputIcon}
          />
          <TextInput
            value={newPassword}
            onChangeText={value => {
              setNewPassword(value);
              setError('');
            }}
            placeholder="New password"
            placeholderTextColor="#8D97A8"
            secureTextEntry={!showNewPassword}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="next"
            style={styles.input}
          />
          <TouchableOpacity
            onPress={() => setShowNewPassword(prev => !prev)}
            style={styles.eyeBtn}
            activeOpacity={0.75}
          >
            <Ionicons
              name={showNewPassword ? 'eye-outline' : 'eye-off-outline'}
              size={24}
              color={COLORS.subText}
            />
          </TouchableOpacity>
        </View>

        <View style={styles.inputWrap}>
          <Feather
            name="lock"
            size={22}
            color={COLORS.subText}
            style={styles.inputIcon}
          />
          <TextInput
            value={confirmPassword}
            onChangeText={value => {
              setConfirmPassword(value);
              setError('');
            }}
            placeholder="Confirm new password"
            placeholderTextColor="#8D97A8"
            secureTextEntry={!showConfirmPassword}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="done"
            onSubmitEditing={handleForcePasswordChange}
            style={styles.input}
          />
          <TouchableOpacity
            onPress={() => setShowConfirmPassword(prev => !prev)}
            style={styles.eyeBtn}
            activeOpacity={0.75}
          >
            <Ionicons
              name={showConfirmPassword ? 'eye-outline' : 'eye-off-outline'}
              size={24}
              color={COLORS.subText}
            />
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          activeOpacity={0.9}
          style={[styles.primaryButton, loading && styles.primaryButtonDisabled]}
          onPress={handleForcePasswordChange}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color={COLORS.white} size="small" />
          ) : (
            <Text style={styles.primaryButtonText}>Save Password & Continue</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          style={styles.secondaryButton}
          onPress={backToLoginFromReset}
          disabled={loading}
        >
          <Text style={styles.secondaryButtonText}>Back to Login</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ImageBackground
      source={require('../assets/images/loginbackground.png')}
      resizeMode="cover"
      style={styles.bg}
    >
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="dark-content" backgroundColor="transparent" translucent />

        <KeyboardAvoidingView
          style={styles.keyboardView}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            automaticallyAdjustKeyboardInsets
          >
            {/* Logo */}
            <View style={styles.logoSection}>
              <Image
                source={require('../assets/images/aurovlogo.png')}
                resizeMode="contain"
                style={styles.logo}
              />
              <View style={styles.tagLineRow}>
                <View style={styles.tagLine} />
                <Text style={styles.brandTag}>Elevate Life</Text>
                <View style={styles.tagLine} />
              </View>
            </View>

            {/* Heading */}
            <View style={styles.headerSection}>
              <Text style={styles.heading}>Welcome to Aurov Realty</Text>
              <Text style={styles.subHeading}>Login with your registered credentials</Text>
            </View>

            {/* Banner */}
            <View style={styles.bannerCard}>
              <Image
                source={require('../assets/images/loginbanner.png')}
                resizeMode="cover"
                style={styles.bannerImage}
              />
            </View>

            {/* Login form / First-login password reset */}
            {step === STEP_FORCE_PASSWORD_RESET ? renderForcePasswordReset() : (
            <View style={styles.formCard}>
              <View style={styles.autoLoginBox}>
                <View style={styles.autoLoginIcon}>
                  <Ionicons name="shield-checkmark-outline" size={28} color={COLORS.blue} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.autoLoginTitle}>Secure Login</Text>
                  <Text style={styles.autoLoginSub}>
                    Customer, employee, and admin portals open automatically based on your account role.
                  </Text>
                </View>
              </View>

              <LoginErrorBox message={error} />
              <InfoBox message={infoMsg} />

              {/* Email */}
              <View style={styles.inputWrap}>
                <Feather
                  name="mail"
                  size={22}
                  color={COLORS.subText}
                  style={styles.inputIcon}
                />
                <TextInput
                  value={email}
                  onChangeText={value => {
                    setEmail(value);
                    setError('');
                    setInfoMsg('');
                  }}
                  placeholder="Email address"
                  placeholderTextColor="#8D97A8"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={styles.input}
                />
              </View>

              {/* Password */}
              <View style={styles.inputWrap}>
                <Feather
                  name="lock"
                  size={22}
                  color={COLORS.subText}
                  style={styles.inputIcon}
                />
                <TextInput
                  value={password}
                  onChangeText={value => {
                    setPassword(value);
                    setError('');
                    setInfoMsg('');
                  }}
                  placeholder="Password"
                  placeholderTextColor="#8D97A8"
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={styles.input}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword(prev => !prev)}
                  style={styles.eyeBtn}
                  activeOpacity={0.75}
                >
                  <Ionicons
                    name={showPassword ? 'eye-outline' : 'eye-off-outline'}
                    size={24}
                    color={COLORS.subText}
                  />
                </TouchableOpacity>
              </View>

              <View style={styles.forgotRow}>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => navigation.navigate('ForgotPassword')}
                >
                  <Text style={styles.forgotText}>Forgot password?</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                activeOpacity={0.9}
                style={[styles.primaryButton, loading && styles.primaryButtonDisabled]}
                onPress={handleLogin}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color={COLORS.white} size="small" />
                ) : (
                  <Text style={styles.primaryButtonText}>Login</Text>
                )}
              </TouchableOpacity>

              <View style={styles.registerRow}>
                <Text style={styles.registerRowText}>New customer? </Text>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => navigation.navigate('CustomerRegister')}
                >
                  <Text style={styles.registerLink}>Register</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.employeeHintBox}>
                <Ionicons name="id-card-outline" size={20} color={COLORS.orange} />
                <Text style={styles.employeeHintText}>
                  Employees do not register themselves. First login uses the temporary password sent by Operations Head, then password reset is required.
                </Text>
              </View>
            </View>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ImageBackground>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  bg: { flex: 1, backgroundColor: '#F9FCFE' },
  safeArea: { flex: 1 },
  keyboardView: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'android' ? 30 : 18,
    paddingBottom: Platform.OS === 'android' ? 110 : 70,
    flexGrow: 1,
  },

  // Logo
  logoSection: { alignItems: 'center', marginTop: 10 },
  logo: { width: 120, height: 90, marginBottom: 6 },
  tagLineRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  tagLine: { width: 55, height: 1, backgroundColor: '#C5A25B', marginHorizontal: 10 },
  brandTag: { fontSize: 14, color: '#C5A25B', fontWeight: '500', letterSpacing: 2 },

  // Heading
  headerSection: { alignItems: 'center', marginTop: 22, marginBottom: 18 },
  heading: { fontSize: 22, fontWeight: '800', color: COLORS.navy, textAlign: 'center' },
  subHeading: { marginTop: 8, fontSize: 14, color: COLORS.subText, textAlign: 'center' },

  // Banner
  bannerCard: {
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: COLORS.white,
    elevation: 6,
    marginBottom: 22,
  },
  bannerImage: { width: '100%', height: 180 },

  // Form card
  formCard: { backgroundColor: 'transparent' },
  autoLoginBox: {
    minHeight: 78,
    borderRadius: 20,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
    elevation: 2,
  },
  autoLoginIcon: {
    width: 50,
    height: 50,
    borderRadius: 18,
    backgroundColor: COLORS.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  autoLoginTitle: { color: COLORS.navy, fontSize: 17, fontWeight: '900' },
  autoLoginSub: { marginTop: 3, color: COLORS.subText, fontSize: 12.5, fontWeight: '600', lineHeight: 17 },

  // Error / Info
  errorBox: {
    borderRadius: 14,
    backgroundColor: COLORS.redSoft,
    borderWidth: 1,
    borderColor: '#F4B6B4',
    paddingHorizontal: 11,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 13,
  },
  errorText: { flex: 1, marginLeft: 7, color: COLORS.red, fontSize: 12.3, lineHeight: 17, fontWeight: '700' },

  infoBox: {
    borderRadius: 14,
    backgroundColor: COLORS.lightBlue,
    borderWidth: 1,
    borderColor: '#B8E0EC',
    paddingHorizontal: 11,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 13,
  },
  infoText: { flex: 1, marginLeft: 7, color: COLORS.blue, fontSize: 12.3, lineHeight: 17, fontWeight: '700' },

  // Inputs
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: 18,
    borderWidth: 1.2,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    height: 64,
    marginBottom: 16,
    elevation: 1,
  },
  inputIcon: { marginRight: 12 },
  input: { flex: 1, fontSize: 16, color: COLORS.text, fontWeight: '600' },
  eyeBtn: { paddingLeft: 10, paddingVertical: 6 },

  // Forgot
  forgotRow: { alignItems: 'flex-end', marginTop: -4, marginBottom: 20 },
  forgotText: { fontSize: 14, color: COLORS.blue, fontWeight: '700' },

  // Primary button
  primaryButton: {
    height: 66,
    borderRadius: 18,
    backgroundColor: COLORS.navy,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 5,
  },
  primaryButtonDisabled: { opacity: 0.65 },
  primaryButtonText: { color: COLORS.white, fontSize: 18, fontWeight: '900' },

  // Register row
  registerRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 20 },
  registerRowText: { fontSize: 14, color: COLORS.subText },
  registerLink: { fontSize: 14, color: COLORS.blue, fontWeight: '700' },

  // Employee hint
  employeeHintBox: {
    marginTop: 18,
    borderRadius: 14,
    backgroundColor: COLORS.orangeSoft,
    borderWidth: 1,
    borderColor: '#F6D198',
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  employeeHintText: {
    flex: 1,
    marginLeft: 8,
    color: COLORS.orange,
    fontSize: 12.5,
    lineHeight: 17,
    fontWeight: '700',
  },
  lockNoticeBox: {
    marginBottom: 14,
    borderRadius: 14,
    backgroundColor: COLORS.successSoft,
    borderWidth: 1,
    borderColor: '#BDE8B8',
    paddingHorizontal: 12,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
  },
  lockNoticeText: {
    flex: 1,
    marginLeft: 8,
    color: COLORS.green,
    fontSize: 12.5,
    lineHeight: 17,
    fontWeight: '800',
  },
  secondaryButton: {
    height: 54,
    borderRadius: 16,
    borderWidth: 1.2,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
  },
  secondaryButtonText: {
    color: COLORS.navy,
    fontSize: 15,
    fontWeight: '900',
  },
});
