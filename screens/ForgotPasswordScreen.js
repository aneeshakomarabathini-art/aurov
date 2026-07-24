import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  StatusBar,
  Platform,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Image,
} from 'react-native';
import { Ionicons, Feather } from '@expo/vector-icons';
import { sendForgotPasswordOtp, resetPassword } from '../api/authApi';

// ─── Colors ───────────────────────────────────────────────────────────────────
const C = {
  navy:       '#0C2E78',
  blue:       '#1D8AA7',
  blueLight:  '#EAF6FB',
  gold:       '#C5A25B',
  green:      '#1DB87E',
  greenLight: '#E6FAF3',
  red:        '#D92D20',
  redLight:   '#FFE7E5',
  text:       '#24324A',
  sub:        '#6B768A',
  border:     '#D9E0EA',
  white:      '#FFFFFF',
  bg:         '#F5F8FF',
};

const STEP_EMAIL = 'EMAIL';
const STEP_RESET = 'RESET';
const STEP_DONE  = 'DONE';

function trimVal(v) { return String(v || '').trim(); }
function validateEmail(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e); }
function validatePassword(pw) {
  if (pw.length < 6) return 'Password must be at least 6 characters';
  return null;
}

// ─── Sub-components ───────────────────────────────────────────────────────────
function ErrorBox({ message }) {
  if (!message) return null;
  return (
    <View style={styles.errorBox}>
      <Ionicons name="alert-circle-outline" size={17} color={C.red} />
      <Text style={styles.errorText}>{message}</Text>
    </View>
  );
}

function SuccessBox({ message }) {
  if (!message) return null;
  return (
    <View style={styles.successBox}>
      <Ionicons name="checkmark-circle-outline" size={17} color={C.green} />
      <Text style={styles.successText}>{message}</Text>
    </View>
  );
}

function InputField({
  label, icon, value, onChangeText, placeholder,
  secureTextEntry, keyboardType, autoCapitalize,
  error, showToggle, onToggle, showText,
}) {
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={[styles.inputRow, error && styles.inputRowError]}>
        <Feather name={icon} size={20} color={error ? C.red : C.sub} style={styles.inputIcon} />
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#9BA5B5"
          secureTextEntry={secureTextEntry && !showText}
          keyboardType={keyboardType || 'default'}
          autoCapitalize={autoCapitalize || 'none'}
          autoCorrect={false}
          style={styles.inputField}
        />
        {showToggle && (
          <TouchableOpacity onPress={onToggle} style={styles.eyeBtn} activeOpacity={0.75}>
            <Ionicons
              name={showText ? 'eye-outline' : 'eye-off-outline'}
              size={22}
              color={C.sub}
            />
          </TouchableOpacity>
        )}
      </View>
      {!!error && <Text style={styles.fieldError}>{error}</Text>}
    </View>
  );
}

// ─── 6-box OTP input ──────────────────────────────────────────────────────────
function OtpInput({ otp, onChange }) {
  const inputs = useRef([]);

  function handleChange(text, index) {
    const digits = text.replace(/\D/g, '');
    const newOtp = otp.split('');

    if (digits.length > 1) {
      const pasted = digits.slice(0, 6).split('');
      pasted.forEach((d, i) => { newOtp[i] = d; });
      onChange(newOtp.join(''));
      inputs.current[Math.min(5, pasted.length - 1)]?.focus();
      return;
    }

    newOtp[index] = digits;
    onChange(newOtp.join(''));
    if (digits && index < 5) inputs.current[index + 1]?.focus();
  }

  function handleKeyPress(event, index) {
    if (event.nativeEvent.key === 'Backspace' && !otp[index] && index > 0) {
      const newOtp = otp.split('');
      newOtp[index - 1] = '';
      onChange(newOtp.join(''));
      inputs.current[index - 1]?.focus();
    }
  }

  return (
    <View style={styles.otpRow}>
      {[0, 1, 2, 3, 4, 5].map(i => (
        <TextInput
          key={i}
          ref={ref => { inputs.current[i] = ref; }}
          value={otp[i] || ''}
          onChangeText={text => handleChange(text, i)}
          onKeyPress={event => handleKeyPress(event, i)}
          style={[styles.otpBox, otp[i] && styles.otpBoxFilled]}
          keyboardType="number-pad"
          maxLength={6}
          selectTextOnFocus
        />
      ))}
    </View>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────
export default function ForgotPasswordScreen({ navigation }) {
  const [step, setStep] = useState(STEP_EMAIL);

  // Step 1 – Email
  const [email, setEmail]         = useState('');
  const [emailError, setEmailError] = useState('');

  // Step 2 – OTP + new password
  const [otp,             setOtp]             = useState('');
  const [newPassword,     setNewPassword]     = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPw,       setShowNewPw]       = useState(false);
  const [showCpw,         setShowCpw]         = useState(false);
  const [fieldErrors,     setFieldErrors]     = useState({});
  const [resendCooldown,  setResendCooldown]  = useState(0);

  // Shared
  const [loading,     setLoading]     = useState(false);
  const [error,       setError]       = useState('');
  const [successMsg,  setSuccessMsg]  = useState('');

  const confirmedEmail = trimVal(email).toLowerCase();

  // ── Cooldown ────────────────────────────────────────────────────────────────
  function startCooldown(seconds = 60) {
    setResendCooldown(seconds);
    const id = setInterval(() => {
      setResendCooldown(prev => {
        if (prev <= 1) { clearInterval(id); return 0; }
        return prev - 1;
      });
    }, 1000);
  }

  // ── Step 1: Send OTP ─────────────────────────────────────────────────────────
  async function handleSendOtp() {
    setError('');
    setEmailError('');
    const em = trimVal(email).toLowerCase();
    if (!em) { setEmailError('Email is required'); return; }
    if (!validateEmail(em)) { setEmailError('Enter a valid email address'); return; }

    setLoading(true);
    const result = await sendForgotPasswordOtp({ email: em });
    setLoading(false);

    if (!result.ok) {
      // Friendly message for account not found
      if (
        result.message?.toLowerCase().includes('not found') ||
        result.message?.toLowerCase().includes('no account')
      ) {
        setError('No account found with this email. Please register first.');
      } else {
        setError(result.message || 'Failed to send OTP. Please try again.');
      }
      return;
    }

    setStep(STEP_RESET);
    startCooldown(60);
  }

  // ── Resend OTP ───────────────────────────────────────────────────────────────
  async function handleResend() {
    if (resendCooldown > 0) return;
    setError('');
    setSuccessMsg('');
    setLoading(true);
    const result = await sendForgotPasswordOtp({ email: confirmedEmail });
    setLoading(false);

    if (!result.ok) {
      setError(result.message || 'Failed to resend OTP.');
      return;
    }
    setSuccessMsg('A new OTP has been sent to your email.');
    setOtp('');
    startCooldown(60);
  }

  // ── Step 2: Reset Password ───────────────────────────────────────────────────
  async function handleResetPassword() {
    setError('');
    setSuccessMsg('');
    const errs = {};

    if (otp.length < 6) errs.otp = 'Please enter the complete 6-digit OTP';
    const pwErr = validatePassword(newPassword);
    if (pwErr) errs.newPassword = pwErr;
    if (!trimVal(confirmPassword)) {
      errs.confirmPassword = 'Please confirm your new password';
    } else if (newPassword !== confirmPassword) {
      errs.confirmPassword = 'Passwords do not match';
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});

    setLoading(true);
    const result = await resetPassword({
      email: confirmedEmail,
      otp,
      newPassword,
      confirmPassword,
    });
    setLoading(false);

    if (!result.ok) {
      setError(result.message || 'Failed to reset password. Please try again.');
      return;
    }

    setStep(STEP_DONE);
  }

  function goToLogin() { navigation.navigate('Login'); }

  // ─────────────────────────────────────────────────────────────────────────────
  function renderEmailStep() {
    return (
      <>
        <View style={styles.iconWrap}>
          <Ionicons name="key-outline" size={48} color={C.blue} />
        </View>
        <Text style={styles.stepTitle}>Forgot Password?</Text>
        <Text style={styles.stepSub}>
          Enter your registered email address and we'll send you an OTP to reset your password.
        </Text>

        <ErrorBox message={error} />

        <InputField
          label="Email Address"
          icon="mail"
          value={email}
          onChangeText={v => { setEmail(v); setEmailError(''); setError(''); }}
          placeholder="you@example.com"
          keyboardType="email-address"
          error={emailError}
        />

        <TouchableOpacity
          style={[styles.primaryBtn, loading && styles.primaryBtnDisabled]}
          onPress={handleSendOtp}
          activeOpacity={0.85}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color={C.white} size="small" />
          ) : (
            <Text style={styles.primaryBtnText}>Send OTP</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity style={styles.backToLoginBtn} onPress={goToLogin} activeOpacity={0.8}>
          <Ionicons name="arrow-back" size={16} color={C.blue} />
          <Text style={styles.backToLoginText}>Back to Login</Text>
        </TouchableOpacity>
      </>
    );
  }

  function renderResetStep() {
    return (
      <>
        <View style={styles.iconWrap}>
          <Ionicons name="mail-open-outline" size={48} color={C.blue} />
        </View>
        <Text style={styles.stepTitle}>Enter OTP</Text>
        <Text style={styles.stepSub}>
          OTP sent to{'\n'}
          <Text style={styles.emailHighlight}>{confirmedEmail}</Text>
        </Text>

        <ErrorBox message={error} />
        <SuccessBox message={successMsg} />

        <Text style={styles.fieldLabel}>Enter 6-digit OTP</Text>
        <OtpInput otp={otp} onChange={setOtp} />
        {!!fieldErrors.otp && <Text style={styles.fieldError}>{fieldErrors.otp}</Text>}

        <InputField
          label="New Password"
          icon="lock"
          value={newPassword}
          onChangeText={v => { setNewPassword(v); setFieldErrors(e => ({ ...e, newPassword: undefined })); setError(''); }}
          placeholder="Min 6 characters"
          secureTextEntry
          showToggle
          showText={showNewPw}
          onToggle={() => setShowNewPw(p => !p)}
          error={fieldErrors.newPassword}
        />
        <InputField
          label="Confirm New Password"
          icon="lock"
          value={confirmPassword}
          onChangeText={v => { setConfirmPassword(v); setFieldErrors(e => ({ ...e, confirmPassword: undefined })); setError(''); }}
          placeholder="Re-enter new password"
          secureTextEntry
          showToggle
          showText={showCpw}
          onToggle={() => setShowCpw(p => !p)}
          error={fieldErrors.confirmPassword}
        />

        <TouchableOpacity
          style={[styles.primaryBtn, loading && styles.primaryBtnDisabled]}
          onPress={handleResetPassword}
          activeOpacity={0.85}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color={C.white} size="small" />
          ) : (
            <Text style={styles.primaryBtnText}>Reset Password</Text>
          )}
        </TouchableOpacity>

        <View style={styles.resendRow}>
          <Text style={styles.resendText}>Didn't receive OTP? </Text>
          <TouchableOpacity
            onPress={handleResend}
            disabled={resendCooldown > 0 || loading}
            activeOpacity={0.8}
          >
            <Text style={[
              styles.resendLink,
              (resendCooldown > 0 || loading) && styles.resendLinkDisabled,
            ]}>
              {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend OTP'}
            </Text>
          </TouchableOpacity>
        </View>
      </>
    );
  }

  function renderDoneStep() {
    return (
      <View style={styles.doneWrap}>
        <Ionicons name="checkmark-circle" size={72} color={C.green} />
        <Text style={styles.doneTitle}>Password Reset!</Text>
        <Text style={styles.doneSub}>
          Your password has been reset successfully.{'\n'}Please login with your new password.
        </Text>
        <TouchableOpacity style={styles.primaryBtn} onPress={goToLogin} activeOpacity={0.85}>
          <Text style={styles.primaryBtnText}>Go to Login</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor={C.bg} />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity
              style={styles.headerBack}
              onPress={step === STEP_DONE ? goToLogin : () => {
                if (step === STEP_RESET) { setStep(STEP_EMAIL); setError(''); setOtp(''); }
                else goToLogin();
              }}
              activeOpacity={0.75}
            >
              <Ionicons name="arrow-back" size={24} color={C.navy} />
            </TouchableOpacity>
            <View style={styles.logoWrap}>
              <Image
                source={require('../assets/images/aurovlogo.png')}
                style={styles.logo}
                resizeMode="contain"
              />
            </View>
            <View style={styles.tagLineRow}>
              <View style={styles.tagLine} />
              <Text style={styles.brandTag}>Elevate Life</Text>
              <View style={styles.tagLine} />
            </View>
          </View>

          {/* Step indicator */}
          {step !== STEP_DONE && (
            <View style={styles.stepIndicator}>
              <View style={[styles.stepDot, styles.stepDotActive]} />
              <View style={[styles.stepConnector, step === STEP_RESET && styles.stepConnectorActive]} />
              <View style={[styles.stepDot, step === STEP_RESET && styles.stepDotActive]} />
              <View style={styles.stepConnector} />
              <View style={styles.stepDot} />
            </View>
          )}

          {/* Card */}
          <View style={styles.card}>
            {step === STEP_EMAIL && renderEmailStep()}
            {step === STEP_RESET && renderResetStep()}
            {step === STEP_DONE  && renderDoneStep()}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'android' ? 28 : 16,
    paddingBottom: 40,
  },

  header: { alignItems: 'center', marginBottom: 20 },
  headerBack: { alignSelf: 'flex-start', padding: 6, marginBottom: 8 },
  logoWrap: { alignItems: 'center' },
  logo: { width: 100, height: 72, marginBottom: 6 },
  tagLineRow: { flexDirection: 'row', alignItems: 'center' },
  tagLine: { width: 40, height: 1, backgroundColor: C.gold, marginHorizontal: 8 },
  brandTag: { fontSize: 12, color: C.gold, fontWeight: '600', letterSpacing: 2 },

  stepIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  stepDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: C.border },
  stepDotActive: { backgroundColor: C.blue },
  stepConnector: {
    flex: 1, height: 2, backgroundColor: C.border,
    marginHorizontal: 4, maxWidth: 60,
  },
  stepConnectorActive: { backgroundColor: C.blue },

  card: {
    backgroundColor: C.white,
    borderRadius: 24,
    padding: 24,
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
  },

  iconWrap: { alignItems: 'center', marginBottom: 16 },

  stepTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: C.navy,
    textAlign: 'center',
    marginBottom: 6,
  },
  stepSub: {
    fontSize: 14,
    color: C.sub,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  emailHighlight: { color: C.navy, fontWeight: '700' },

  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.redLight,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#F4B6B4',
  },
  errorText: { flex: 1, marginLeft: 8, color: C.red, fontSize: 13, lineHeight: 18, fontWeight: '600' },

  successBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.greenLight,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#A8EDD4',
  },
  successText: { flex: 1, marginLeft: 8, color: C.green, fontSize: 13, lineHeight: 18, fontWeight: '600' },

  fieldWrap: { marginBottom: 16 },
  fieldLabel: { fontSize: 13, fontWeight: '700', color: C.text, marginBottom: 6, marginLeft: 2 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F7F9FC',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: C.border,
    paddingHorizontal: 14,
    height: 56,
  },
  inputRowError: { borderColor: C.red, backgroundColor: '#FFF8F8' },
  inputIcon: { marginRight: 10 },
  inputField: { flex: 1, fontSize: 15, color: C.text, fontWeight: '500' },
  eyeBtn: { paddingLeft: 10, paddingVertical: 4 },
  fieldError: { marginTop: 4, marginLeft: 2, fontSize: 12, color: C.red, fontWeight: '600' },

  otpRow: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 16 },
  otpBox: {
    width: 48,
    height: 56,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: C.border,
    backgroundColor: '#F7F9FC',
    textAlign: 'center',
    fontSize: 22,
    fontWeight: '800',
    color: C.navy,
  },
  otpBoxFilled: { borderColor: C.blue, backgroundColor: C.blueLight },

  primaryBtn: {
    height: 58,
    borderRadius: 16,
    backgroundColor: C.navy,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: C.navy,
    shadowOpacity: 0.3,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
    marginTop: 8,
  },
  primaryBtnDisabled: { opacity: 0.65 },
  primaryBtnText: { color: C.white, fontSize: 16, fontWeight: '800', letterSpacing: 0.3 },

  backToLoginBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 20 },
  backToLoginText: { marginLeft: 6, color: C.blue, fontWeight: '700', fontSize: 14 },

  resendRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 18 },
  resendText: { fontSize: 14, color: C.sub },
  resendLink: { fontSize: 14, color: C.blue, fontWeight: '700' },
  resendLinkDisabled: { color: C.sub },

  doneWrap: { alignItems: 'center', paddingVertical: 20 },
  doneTitle: { fontSize: 26, fontWeight: '900', color: C.navy, marginTop: 16, marginBottom: 12 },
  doneSub: { fontSize: 15, color: C.sub, textAlign: 'center', lineHeight: 22, marginBottom: 30 },
});
