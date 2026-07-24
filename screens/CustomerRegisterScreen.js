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
import { registerCustomer, verifyCustomerEmail, resendCustomerOtp } from '../api/authApi';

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

// ─── Step constants ───────────────────────────────────────────────────────────
const STEP_FORM = 'FORM';
const STEP_OTP  = 'OTP';
const STEP_DONE = 'DONE';

// ─── Helpers ──────────────────────────────────────────────────────────────────
function trimVal(v) { return String(v || '').trim(); }

function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validateMobile(mobile) {
  return /^\d{10}$/.test(mobile);
}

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
  error, showToggle, onToggle, showText, maxLength,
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
          maxLength={maxLength}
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

// ─── OTP Input (6 boxes) ──────────────────────────────────────────────────────
function OtpInput({ otp, onChange }) {
  const inputs = useRef([]);

  function handleChange(text, index) {
    const digits = text.replace(/\D/g, '');
    const newOtp = otp.split('');

    if (digits.length > 1) {
      // Paste scenario
      const pasted = digits.slice(0, 6).split('');
      pasted.forEach((d, i) => { newOtp[i] = d; });
      onChange(newOtp.join(''));
      inputs.current[Math.min(5, pasted.length - 1)]?.focus();
      return;
    }

    newOtp[index] = digits;
    onChange(newOtp.join(''));

    if (digits && index < 5) {
      inputs.current[index + 1]?.focus();
    }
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
export default function CustomerRegisterScreen({ navigation }) {
  // Form state
  const [name,            setName]            = useState('');
  const [mobile,          setMobile]          = useState('');
  const [email,           setEmail]           = useState('');
  const [password,        setPassword]        = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw,          setShowPw]          = useState(false);
  const [showCpw,         setShowCpw]         = useState(false);

  // Field-level errors
  const [fieldErrors, setFieldErrors] = useState({});

  // General message
  const [error,      setError]      = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // OTP state
  const [otp,          setOtp]          = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  // Step management
  const [step,    setStep]    = useState(STEP_FORM);
  const [loading, setLoading] = useState(false);

  // Registered email (needed for OTP step)
  const [registeredEmail, setRegisteredEmail] = useState('');

  // ── Cooldown timer ──────────────────────────────────────────────────────────
  function startResendCooldown(seconds = 60) {
    setResendCooldown(seconds);
    const id = setInterval(() => {
      setResendCooldown(prev => {
        if (prev <= 1) { clearInterval(id); return 0; }
        return prev - 1;
      });
    }, 1000);
  }

  // ── Form validation ─────────────────────────────────────────────────────────
  function validateForm() {
    const errs = {};
    if (!trimVal(name))   errs.name   = 'Full name is required';
    if (!trimVal(mobile)) {
      errs.mobile = 'Mobile number is required';
    } else if (!validateMobile(trimVal(mobile))) {
      errs.mobile = 'Enter a valid 10-digit mobile number';
    }
    if (!trimVal(email)) {
      errs.email = 'Email is required';
    } else if (!validateEmail(trimVal(email))) {
      errs.email = 'Enter a valid email address';
    }
    const pwErr = validatePassword(password);
    if (pwErr) errs.password = pwErr;
    if (!trimVal(confirmPassword)) {
      errs.confirmPassword = 'Please confirm your password';
    } else if (password !== confirmPassword) {
      errs.confirmPassword = 'Passwords do not match';
    }
    return errs;
  }

  // ── Register ─────────────────────────────────────────────────────────────────
  async function handleRegister() {
    setError('');
    setSuccessMsg('');
    const errs = validateForm();
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});
    setLoading(true);

    const result = await registerCustomer({
      name:            trimVal(name),
      mobileNumber:    trimVal(mobile),
      email:           trimVal(email).toLowerCase(),
      password,
      confirmPassword,
    });

    setLoading(false);

    if (!result.ok) {
      // If already registered and verified → tell them to login
      if (
        result.message?.toLowerCase().includes('already registered') ||
        result.message?.toLowerCase().includes('please login')
      ) {
        setError('This email is already registered. Please login.');
      } else {
        setError(result.message || 'Registration failed. Please try again.');
      }
      return;
    }

    // Success → move to OTP step
    const confirmedEmail = trimVal(email).toLowerCase();
    setRegisteredEmail(confirmedEmail);
    setStep(STEP_OTP);
    startResendCooldown(60);
  }

  // ── Verify OTP ───────────────────────────────────────────────────────────────
  async function handleVerifyOtp() {
    setError('');
    setSuccessMsg('');
    if (otp.length < 6) {
      setError('Please enter the complete 6-digit OTP.');
      return;
    }
    setLoading(true);

    const result = await verifyCustomerEmail({ email: registeredEmail, otp });
    setLoading(false);

    if (!result.ok) {
      setError(result.message || 'Invalid OTP. Please try again.');
      return;
    }

    // Verified!
    setStep(STEP_DONE);
  }

  // ── Resend OTP ───────────────────────────────────────────────────────────────
  async function handleResendOtp() {
    if (resendCooldown > 0) return;
    setError('');
    setSuccessMsg('');
    setLoading(true);

    const result = await resendCustomerOtp({ email: registeredEmail });
    setLoading(false);

    if (!result.ok) {
      setError(result.message || 'Failed to resend OTP.');
      return;
    }

    setSuccessMsg('A new OTP has been sent to your email.');
    setOtp('');
    startResendCooldown(60);
  }

  // ── Go to Login ───────────────────────────────────────────────────────────────
  function goToLogin() {
    navigation.navigate('Login');
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Render helpers
  // ─────────────────────────────────────────────────────────────────────────────

  function renderFormStep() {
    return (
      <>
        <Text style={styles.stepTitle}>Create Account</Text>
        <Text style={styles.stepSub}>
          Register to explore Aurov Realty properties
        </Text>

        <ErrorBox message={error} />

        <InputField
          label="Full Name"
          icon="user"
          value={name}
          onChangeText={v => { setName(v); setFieldErrors(e => ({ ...e, name: undefined })); }}
          placeholder="Your full name"
          autoCapitalize="words"
          error={fieldErrors.name}
        />
        <InputField
          label="Mobile Number"
          icon="phone"
          value={mobile}
          onChangeText={v => { setMobile(v); setFieldErrors(e => ({ ...e, mobile: undefined })); }}
          placeholder="10-digit mobile number"
          keyboardType="phone-pad"
          maxLength={10}
          error={fieldErrors.mobile}
        />
        <InputField
          label="Email Address"
          icon="mail"
          value={email}
          onChangeText={v => { setEmail(v); setFieldErrors(e => ({ ...e, email: undefined })); }}
          placeholder="you@example.com"
          keyboardType="email-address"
          error={fieldErrors.email}
        />
        <InputField
          label="Password"
          icon="lock"
          value={password}
          onChangeText={v => { setPassword(v); setFieldErrors(e => ({ ...e, password: undefined })); }}
          placeholder="Min 6 characters"
          secureTextEntry
          showToggle
          showText={showPw}
          onToggle={() => setShowPw(p => !p)}
          error={fieldErrors.password}
        />
        <InputField
          label="Confirm Password"
          icon="lock"
          value={confirmPassword}
          onChangeText={v => { setConfirmPassword(v); setFieldErrors(e => ({ ...e, confirmPassword: undefined })); }}
          placeholder="Re-enter your password"
          secureTextEntry
          showToggle
          showText={showCpw}
          onToggle={() => setShowCpw(p => !p)}
          error={fieldErrors.confirmPassword}
        />

        <TouchableOpacity
          style={[styles.primaryBtn, loading && styles.primaryBtnDisabled]}
          onPress={handleRegister}
          activeOpacity={0.85}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color={C.white} size="small" />
          ) : (
            <Text style={styles.primaryBtnText}>Register & Send OTP</Text>
          )}
        </TouchableOpacity>

        <View style={styles.loginRow}>
          <Text style={styles.loginRowText}>Already have an account? </Text>
          <TouchableOpacity onPress={goToLogin} activeOpacity={0.8}>
            <Text style={styles.loginLink}>Login</Text>
          </TouchableOpacity>
        </View>
      </>
    );
  }

  function renderOtpStep() {
    return (
      <>
        {/* Back to form */}
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => { setStep(STEP_FORM); setError(''); setOtp(''); }}
          activeOpacity={0.75}
        >
          <Ionicons name="arrow-back" size={20} color={C.navy} />
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>

        <View style={styles.otpIconWrap}>
          <Ionicons name="mail-open-outline" size={48} color={C.blue} />
        </View>

        <Text style={styles.stepTitle}>Verify Your Email</Text>
        <Text style={styles.stepSub}>
          We sent a 6-digit OTP to{'\n'}
          <Text style={styles.emailHighlight}>{registeredEmail}</Text>
        </Text>

        <ErrorBox message={error} />
        <SuccessBox message={successMsg} />

        <OtpInput otp={otp} onChange={setOtp} />

        <TouchableOpacity
          style={[styles.primaryBtn, loading && styles.primaryBtnDisabled]}
          onPress={handleVerifyOtp}
          activeOpacity={0.85}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color={C.white} size="small" />
          ) : (
            <Text style={styles.primaryBtnText}>Verify OTP</Text>
          )}
        </TouchableOpacity>

        <View style={styles.resendRow}>
          <Text style={styles.resendText}>Didn't receive OTP? </Text>
          <TouchableOpacity
            onPress={handleResendOtp}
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
        <View style={styles.doneIconCircle}>
          <Ionicons name="checkmark-circle" size={72} color={C.green} />
        </View>
        <Text style={styles.doneTitle}>Email Verified!</Text>
        <Text style={styles.doneSub}>
          Your account has been created successfully.{'\n'}You can now login with your credentials.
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
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          automaticallyAdjustKeyboardInsets
        >
          {/* Header */}
          <View style={styles.header}>
            {step !== STEP_DONE && (
              <TouchableOpacity
                style={styles.headerBack}
                onPress={step === STEP_FORM ? goToLogin : () => { setStep(STEP_FORM); setError(''); setOtp(''); }}
                activeOpacity={0.75}
              >
                <Ionicons name="arrow-back" size={24} color={C.navy} />
              </TouchableOpacity>
            )}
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
              <View style={[styles.stepConnector, step === STEP_OTP && styles.stepConnectorActive]} />
              <View style={[styles.stepDot, step === STEP_OTP && styles.stepDotActive]} />
              <View style={styles.stepConnector} />
              <View style={styles.stepDot} />
            </View>
          )}

          {/* Card */}
          <View style={styles.card}>
            {step === STEP_FORM && renderFormStep()}
            {step === STEP_OTP  && renderOtpStep()}
            {step === STEP_DONE && renderDoneStep()}
          </View>

          {/* Terms note */}
          {step === STEP_FORM && (
            <Text style={styles.termsNote}>
              By registering, you agree to Aurov Realty's Terms of Service and Privacy Policy.
            </Text>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: C.bg,
  },
  keyboardView: {
    flex: 1,
  },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'android' ? 28 : 16,
    paddingBottom: Platform.OS === 'android' ? 120 : 70,
    flexGrow: 1,
  },

  // Header
  header: {
    alignItems: 'center',
    marginBottom: 20,
  },
  headerBack: {
    alignSelf: 'flex-start',
    padding: 6,
    marginBottom: 8,
  },
  logoWrap: {
    alignItems: 'center',
  },
  logo: {
    width: 100,
    height: 72,
    marginBottom: 6,
  },
  tagLineRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tagLine: {
    width: 40,
    height: 1,
    backgroundColor: C.gold,
    marginHorizontal: 8,
  },
  brandTag: {
    fontSize: 12,
    color: C.gold,
    fontWeight: '600',
    letterSpacing: 2,
  },

  // Step indicator
  stepIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  stepDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: C.border,
  },
  stepDotActive: {
    backgroundColor: C.blue,
  },
  stepConnector: {
    flex: 1,
    height: 2,
    backgroundColor: C.border,
    marginHorizontal: 4,
    maxWidth: 60,
  },
  stepConnectorActive: {
    backgroundColor: C.blue,
  },

  // Card
  card: {
    backgroundColor: C.white,
    borderRadius: 24,
    padding: 24,
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
    marginBottom: 16,
  },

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
  emailHighlight: {
    color: C.navy,
    fontWeight: '700',
  },

  // Error / Success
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
  errorText: {
    flex: 1,
    marginLeft: 8,
    color: C.red,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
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
  successText: {
    flex: 1,
    marginLeft: 8,
    color: C.green,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },

  // Input field
  fieldWrap: {
    marginBottom: 16,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: C.text,
    marginBottom: 6,
    marginLeft: 2,
  },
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
  inputRowError: {
    borderColor: C.red,
    backgroundColor: '#FFF8F8',
  },
  inputIcon: {
    marginRight: 10,
  },
  inputField: {
    flex: 1,
    fontSize: 15,
    color: C.text,
    fontWeight: '500',
  },
  eyeBtn: {
    paddingLeft: 10,
    paddingVertical: 4,
  },
  fieldError: {
    marginTop: 4,
    marginLeft: 2,
    fontSize: 12,
    color: C.red,
    fontWeight: '600',
  },

  // OTP
  otpIconWrap: {
    alignItems: 'center',
    marginBottom: 16,
  },
  otpRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 20,
  },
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
  otpBoxFilled: {
    borderColor: C.blue,
    backgroundColor: C.blueLight,
  },

  // Resend
  resendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 18,
  },
  resendText: {
    fontSize: 14,
    color: C.sub,
  },
  resendLink: {
    fontSize: 14,
    color: C.blue,
    fontWeight: '700',
  },
  resendLinkDisabled: {
    color: C.sub,
  },

  // Back button
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  backBtnText: {
    fontSize: 15,
    color: C.navy,
    fontWeight: '700',
    marginLeft: 6,
  },

  // Primary button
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
  primaryBtnDisabled: {
    opacity: 0.65,
  },
  primaryBtnText: {
    color: C.white,
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.3,
  },

  // Login row
  loginRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 20,
  },
  loginRowText: {
    fontSize: 14,
    color: C.sub,
  },
  loginLink: {
    fontSize: 14,
    color: C.blue,
    fontWeight: '700',
  },

  // Done step
  doneWrap: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  doneIconCircle: {
    marginBottom: 20,
  },
  doneTitle: {
    fontSize: 26,
    fontWeight: '900',
    color: C.navy,
    marginBottom: 12,
  },
  doneSub: {
    fontSize: 15,
    color: C.sub,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 30,
  },

  // Terms
  termsNote: {
    fontSize: 12,
    color: C.sub,
    textAlign: 'center',
    lineHeight: 17,
    paddingHorizontal: 10,
  },
});
