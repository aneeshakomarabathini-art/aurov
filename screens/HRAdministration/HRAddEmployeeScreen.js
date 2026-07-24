import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  SafeAreaView,
  Platform,
  Alert,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import HRBottomNavigation from '../../navigation/HRBottomNavigation';
import { useApp } from '../../context/AppContext';

const LOGO = require('../../assets/images/homelogo.png');

const COLORS = {
  navy: '#082B5F',
  teal: '#008B8B',
  tealSoft: '#E7F8F7',
  green: '#2F8A19',
  greenSoft: '#EAF8E4',
  orange: '#F57C00',
  orangeSoft: '#FFF0DF',
  red: '#D92D20',
  redSoft: '#FFE7E5',
  text: '#24314D',
  muted: '#667085',
  line: '#E2E8F0',
  white: '#FFFFFF',
  bg: '#FBFEFF',
};

const CARD_SHADOW = {
  shadowColor: '#0B1F3D',
  shadowOpacity: 0.06,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 5 },
  elevation: 3,
};

const DEPARTMENTS = ['Sales', 'CRM', 'Marketing', 'HR', 'Accounts', 'Operations'];

const ROLES = [
  'Sales Executive',
  'Sales Manager',
  'Tele Caller',
  'Marketing Executive',
  'Marketing Manager',
  'HR Executive',
  'Accounts Executive',
  'Operations Executive',
];

const LOCATIONS = ['Hyderabad', 'Vijayawada', 'Bengaluru', 'Remote'];

const STATUS = ['Active', 'On Notice', 'Inactive'];

export default function HRAddEmployeeScreen({ navigation, route }) {
  const { width, height } = useWindowDimensions();
  const isSmallMobile = width <= 390;
  const app = useApp();
  const [saving, setSaving] = useState(false);

  const mode = route?.params?.mode || 'add';
  const employee = route?.params?.employee || null;
  const isEdit = mode === 'edit' && employee;

  const generatedId = useMemo(() => {
    if (employee?.employeeId) return employee.employeeId;
    if (employee?.id) return employee.id;
    const random = Math.floor(100 + Math.random() * 899);
    return `EMP-${random}`;
  }, [employee?.employeeId, employee?.id]);

  const [form, setForm] = useState({
    fullName: employee?.name || employee?.fullName || '',
    employeeId: employee?.employeeId || generatedId,
    department: employee?.department || '',
    role: employee?.role || '',
    phone: employee?.phone || employee?.mobile || employee?.mobileNumber || '',
    email: employee?.email || '',
    joiningDate: employee?.joiningDate || '',
    workLocation: employee?.location || employee?.branch || '',
    reportingManager: employee?.manager || '',
    address: employee?.address || '',
    emergencyContact: employee?.emergencyContact || '',
    status: normalizeStatusLabel(employee?.status, employee?.active),
    idProof: '',
    offerLetter: '',
    joiningLetter: '',
  });

  const [dropdown, setDropdown] = useState('');

  const update = (key, value) => {
    setForm(prev => ({ ...prev, [key]: value }));
  };

  const makeInitials = name => {
    const parts = name.trim().split(' ').filter(Boolean);
    if (!parts.length) return 'HR';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  };

  const submitEmployee = async () => {
    if (!isEdit) {
      Alert.alert('Not allowed', 'HR cannot add new employees. Employee creation is handled by Operation Head / Managing Director.');
      navigation?.goBack?.();
      return;
    }

    if (!form.fullName.trim() || !form.phone.trim() || !form.email.trim() || !form.role.trim()) {
      Alert.alert('Missing details', 'Please enter name, phone, email and role before saving.');
      return;
    }

    const employeeKey = employee?.employeeId || employee?.id || form.employeeId || generatedId;
    const payload = {
      name: form.fullName.trim(),
      fullName: form.fullName.trim(),
      mobileNumber: form.phone.trim(),
      phone: form.phone.trim(),
      mobile: form.phone.trim(),
      email: form.email.trim(),
      role: form.role,
      employeeId: form.employeeId || employeeKey,
      department: form.department || 'HR',
      designation: form.role || 'Employee',
      branch: form.workLocation || 'Hyderabad',
      location: form.workLocation || 'Hyderabad',
      status: normalizeStatusForApi(form.status),
      active: normalizeStatusForApi(form.status) !== 'INACTIVE',
      address: form.address,
      emergencyContact: form.emergencyContact,
      manager: form.reportingManager || '',
      reportingManager: form.reportingManager || '',
      initials: makeInitials(form.fullName || 'Employee'),
    };

    try {
      setSaving(true);
      const result = await app?.updateEmployee?.(employeeKey, payload);
      if (!result?.success) {
        Alert.alert('Update failed', result?.message || 'Unable to update employee. Please check backend.');
        return;
      }

      const updatedEmployee = {
        ...employee,
        ...payload,
        ...(result.employee || {}),
        status: normalizeStatusLabel((result.employee || payload).status, (result.employee || payload).active),
      };
      Alert.alert('Success', 'Employee updated successfully.');
      navigation?.navigate?.('HREmployeeDetails', { employee: updatedEmployee, activeTab: 'Profile' });
    } catch (error) {
      Alert.alert('Update failed', error?.message || 'Unable to update employee.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView
      style={[
        styles.safe,
        Platform.OS === 'web' ? { width, height, overflow: 'hidden' } : null,
      ]}
    >
      <View style={styles.page}>
        <View style={styles.bgBlobOne} />

        <ScrollView
          style={styles.scroll}
          showsVerticalScrollIndicator={false}
          bounces={false}
          overScrollMode="never"
          contentContainerStyle={[
            styles.scrollContent,
            isSmallMobile && styles.scrollContentMobile,
          ]}
        >
          <View style={styles.header}>
            <TouchableOpacity
              activeOpacity={0.85}
              style={styles.backButton}
              onPress={() => navigation?.goBack?.()}
            >
              <Ionicons name="chevron-back" size={23} color={COLORS.navy} />
            </TouchableOpacity>

            <Image source={LOGO} style={styles.logoImage} resizeMode="contain" />

            <TouchableOpacity activeOpacity={0.85} style={styles.menuButton}>
              <Ionicons name="menu" size={21} color={COLORS.navy} />
            </TouchableOpacity>
          </View>

          <Text style={styles.title}>{isEdit ? 'Edit Employee' : 'Employee Edit Access'}</Text>
          <Text style={styles.subtitle}>
            {isEdit
              ? 'Update employee record and HR details.'
              : 'HR cannot add employees. Use Operation Head / Managing Director employee management.'}
          </Text>

          <View style={styles.formCard}>
            <View style={styles.twoColumnRow}>
              <View style={styles.halfField}>
                <FormInput
                  label="Full Name"
                  required
                  value={form.fullName}
                  placeholder="Enter full name"
                  onChangeText={v => update('fullName', v)}
                />
              </View>

              <View style={styles.halfField}>
                <FormInput
                  label="Employee ID"
                  value={form.employeeId}
                  placeholder="Auto Generated"
                  editable={false}
                  disabled
                  onChangeText={v => update('employeeId', v)}
                />
              </View>
            </View>

            <View style={styles.twoColumnRow}>
              <View style={styles.halfField}>
                <SelectInput
                  label="Department"
                  required
                  value={form.department}
                  placeholder="Select department"
                  active={dropdown === 'department'}
                  onPress={() =>
                    setDropdown(dropdown === 'department' ? '' : 'department')
                  }
                />

                {dropdown === 'department' ? (
                  <DropdownList
                    data={DEPARTMENTS}
                    onSelect={value => {
                      update('department', value);
                      setDropdown('');
                    }}
                  />
                ) : null}
              </View>

              <View style={styles.halfField}>
                <SelectInput
                  label="Role"
                  required
                  value={form.role}
                  placeholder="Select role"
                  active={dropdown === 'role'}
                  onPress={() => setDropdown(dropdown === 'role' ? '' : 'role')}
                />

                {dropdown === 'role' ? (
                  <DropdownList
                    data={ROLES}
                    onSelect={value => {
                      update('role', value);
                      setDropdown('');
                    }}
                  />
                ) : null}
              </View>
            </View>

            <View style={styles.twoColumnRow}>
              <View style={styles.halfField}>
                <FormInput
                  label="Phone"
                  required
                  value={form.phone}
                  placeholder="Enter phone number"
                  keyboardType="phone-pad"
                  onChangeText={v => update('phone', v)}
                />
              </View>

              <View style={styles.halfField}>
                <FormInput
                  label="Email"
                  value={form.email}
                  placeholder="Enter email"
                  keyboardType="email-address"
                  onChangeText={v => update('email', v)}
                />
              </View>
            </View>

            <View style={styles.twoColumnRow}>
              <View style={styles.halfField}>
                <FormInput
                  label="Joining Date"
                  required
                  value={form.joiningDate}
                  placeholder="Select date"
                  onChangeText={v => update('joiningDate', v)}
                  rightIcon="calendar-outline"
                />
              </View>

              <View style={styles.halfField}>
                <SelectInput
                  label="Work Location"
                  value={form.workLocation}
                  placeholder="Select location"
                  active={dropdown === 'location'}
                  onPress={() =>
                    setDropdown(dropdown === 'location' ? '' : 'location')
                  }
                />

                {dropdown === 'location' ? (
                  <DropdownList
                    data={LOCATIONS}
                    onSelect={value => {
                      update('workLocation', value);
                      setDropdown('');
                    }}
                  />
                ) : null}
              </View>
            </View>

            <FormInput
              label="Reporting Manager"
              value={form.reportingManager}
              placeholder="Enter manager name"
              onChangeText={v => update('reportingManager', v)}
            />

            <FormInput
              label="Address"
              value={form.address}
              placeholder="Enter address"
              onChangeText={v => update('address', v)}
              multiline
              inputStyle={styles.textArea}
            />

            <View style={styles.twoColumnRow}>
              <View style={styles.halfField}>
                <FormInput
                  label="Emergency Contact"
                  value={form.emergencyContact}
                  placeholder="Contact number"
                  keyboardType="phone-pad"
                  onChangeText={v => update('emergencyContact', v)}
                />
              </View>

              <View style={styles.halfField}>
                <SelectInput
                  label="Status"
                  value={form.status}
                  placeholder="Select status"
                  active={dropdown === 'status'}
                  onPress={() =>
                    setDropdown(dropdown === 'status' ? '' : 'status')
                  }
                />

                {dropdown === 'status' ? (
                  <DropdownList
                    data={STATUS}
                    onSelect={value => {
                      update('status', value);
                      setDropdown('');
                    }}
                  />
                ) : null}
              </View>
            </View>

            <Text style={styles.documentTitle}>Document Uploads</Text>

            <UploadBox
              label="ID Proof Upload"
              value={form.idProof}
              onPress={() => update('idProof', 'id_proof_uploaded.pdf')}
            />

            <UploadBox
              label="Offer Letter"
              value={form.offerLetter}
              onPress={() => update('offerLetter', 'offer_letter_uploaded.pdf')}
            />

            <UploadBox
              label="Joining Letter"
              value={form.joiningLetter}
              onPress={() => update('joiningLetter', 'joining_letter_uploaded.pdf')}
            />

            <View style={styles.actionRow}>
              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.cancelBtn}
                onPress={() => navigation?.goBack?.()}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.9}
                style={styles.submitBtn}
                onPress={submitEmployee}
              >
                <Text style={styles.submitText}>
                  {saving ? 'Saving...' : isEdit ? 'Update Employee' : 'Go Back'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.restrictedCard}>
            <Ionicons name="shield-checkmark-outline" size={18} color={COLORS.teal} />
            <Text style={styles.restrictedText}>
              This screen stores employee HR data only. Customer, sales,
              marketing and financial reports are not available for HR role.
            </Text>
          </View>

          <View style={{ height: 100 }} />
        </ScrollView>

        <HRBottomNavigation navigation={navigation} active="Employees" />
      </View>
    </SafeAreaView>
  );
}

function FormInput({
  label,
  required,
  disabled,
  rightIcon,
  inputStyle,
  ...props
}) {
  return (
    <View style={styles.inputGroup}>
      <Text style={styles.inputLabel}>
        {label} {required ? <Text style={styles.required}>*</Text> : null}
      </Text>

      <View style={[styles.inputWrap, disabled && styles.inputDisabled]}>
        <TextInput
          {...props}
          placeholderTextColor={COLORS.muted}
          style={[styles.inputBox, inputStyle]}
        />

        {rightIcon ? (
          <Ionicons name={rightIcon} size={17} color={COLORS.navy} />
        ) : null}
      </View>
    </View>
  );
}

function normalizeStatusLabel(status, active) {
  if (active === false) return 'Inactive';
  const text = String(status || '').trim().toUpperCase();
  if (text === 'INACTIVE' || text === 'DEACTIVATED') return 'Inactive';
  if (text === 'ON_NOTICE' || text === 'NOTICE') return 'On Notice';
  return 'Active';
}

function normalizeStatusForApi(status) {
  const label = normalizeStatusLabel(status);
  if (label === 'Inactive') return 'INACTIVE';
  return 'ACTIVE';
}

function SelectInput({ label, required, value, placeholder, active, onPress }) {
  return (
    <View style={styles.inputGroup}>
      <Text style={styles.inputLabel}>
        {label} {required ? <Text style={styles.required}>*</Text> : null}
      </Text>

      <TouchableOpacity activeOpacity={0.85} style={styles.selectBox} onPress={onPress}>
        <Text
          numberOfLines={1}
          style={[styles.selectText, !value && styles.placeholderText]}
        >
          {value || placeholder}
        </Text>

        <Ionicons
          name={active ? 'chevron-up' : 'chevron-down'}
          size={17}
          color={COLORS.navy}
        />
      </TouchableOpacity>
    </View>
  );
}

function DropdownList({ data, onSelect }) {
  return (
    <View style={styles.dropdownBox}>
      {data.map((item, index) => (
        <TouchableOpacity
          key={item}
          activeOpacity={0.85}
          style={[
            styles.dropdownItem,
            index < data.length - 1 && styles.dropdownBorder,
          ]}
          onPress={() => onSelect(item)}
        >
          <Text style={styles.dropdownText}>{item}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

function UploadBox({ label, value, onPress }) {
  return (
    <View style={styles.uploadGroup}>
      <Text style={styles.inputLabel}>{label}</Text>

      <TouchableOpacity activeOpacity={0.85} style={styles.uploadBox} onPress={onPress}>
        <View style={styles.uploadLeft}>
          <Ionicons
            name={value ? 'document-text-outline' : 'cloud-upload-outline'}
            size={18}
            color={value ? COLORS.teal : COLORS.muted}
          />

          <Text
            numberOfLines={1}
            style={[styles.uploadText, value && styles.uploadTextActive]}
          >
            {value || 'Upload file'}
          </Text>
        </View>

        <View style={styles.chooseBtn}>
          <Text style={styles.chooseText}>Choose file</Text>
        </View>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },

  page: {
    flex: 1,
    backgroundColor: COLORS.bg,
    overflow: 'hidden',
  },

  scroll: {
    flex: 1,
  },

  scrollContent: {
    paddingHorizontal: 14,
    paddingTop: Platform.OS === 'android' ? 14 : 8,
  },

  scrollContentMobile: {
    paddingHorizontal: 12,
  },

  bgBlobOne: {
    position: 'absolute',
    top: -42,
    right: -54,
    width: 178,
    height: 155,
    borderBottomLeftRadius: 135,
    backgroundColor: '#DDF5F6',
    opacity: 0.7,
  },

  header: {
    marginTop: 4,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },

  backButton: {
    width: 40,
    height: 40,
    borderRadius: 15,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: 'center',
    justifyContent: 'center',
    ...CARD_SHADOW,
  },

  logoImage: {
    width: 154,
    height: 40,
    marginLeft: 10,
  },

  menuButton: {
    marginLeft: 'auto',
    width: 40,
    height: 40,
    borderRadius: 15,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: 'center',
    justifyContent: 'center',
    ...CARD_SHADOW,
  },

  title: {
    color: COLORS.navy,
    fontSize: 20,
    fontWeight: '900',
  },

  subtitle: {
    marginTop: 5,
    color: COLORS.text,
    fontSize: 12.4,
    lineHeight: 18,
    fontWeight: '700',
  },

  formCard: {
    marginTop: 15,
    backgroundColor: COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 13,
    ...CARD_SHADOW,
  },

  twoColumnRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },

  halfField: {
    width: '48.3%',
  },

  inputGroup: {
    marginBottom: 12,
  },

  inputLabel: {
    color: COLORS.navy,
    fontSize: 11.3,
    fontWeight: '900',
    marginBottom: 7,
  },

  required: {
    color: COLORS.red,
  },

  inputWrap: {
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
  },

  inputDisabled: {
    backgroundColor: '#F0F2F5',
  },

  inputBox: {
    flex: 1,
    minHeight: 44,
    color: COLORS.text,
    fontSize: 12.3,
    fontWeight: '700',
    paddingVertical: 0,
  },

  textArea: {
    minHeight: 68,
    textAlignVertical: 'top',
    paddingTop: 11,
  },

  selectBox: {
    height: 46,
    borderRadius: 12,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
  },

  selectText: {
    flex: 1,
    color: COLORS.text,
    fontSize: 12.2,
    fontWeight: '800',
  },

  placeholderText: {
    color: COLORS.muted,
  },

  dropdownBox: {
    marginTop: -5,
    marginBottom: 10,
    backgroundColor: COLORS.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
    overflow: 'hidden',
    ...CARD_SHADOW,
  },

  dropdownItem: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 11,
  },

  dropdownBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },

  dropdownText: {
    color: COLORS.text,
    fontSize: 11.5,
    fontWeight: '800',
  },

  documentTitle: {
    marginTop: 2,
    marginBottom: 10,
    color: COLORS.navy,
    fontSize: 14,
    fontWeight: '900',
  },

  uploadGroup: {
    marginBottom: 12,
  },

  uploadBox: {
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
  },

  uploadLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 7,
  },

  uploadText: {
    flex: 1,
    marginLeft: 7,
    color: COLORS.muted,
    fontSize: 11.5,
    fontWeight: '800',
  },

  uploadTextActive: {
    color: COLORS.teal,
  },

  chooseBtn: {
    height: 28,
    borderRadius: 9,
    backgroundColor: '#EEF3F8',
    paddingHorizontal: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },

  chooseText: {
    color: COLORS.navy,
    fontSize: 9.5,
    fontWeight: '900',
  },

  actionRow: {
    marginTop: 4,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },

  cancelBtn: {
    width: '48%',
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.teal,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.white,
  },

  cancelText: {
    color: COLORS.teal,
    fontSize: 12,
    fontWeight: '900',
  },

  submitBtn: {
    width: '48%',
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.teal,
    alignItems: 'center',
    justifyContent: 'center',
    ...CARD_SHADOW,
  },

  submitText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '900',
  },

  restrictedCard: {
    marginTop: 13,
    backgroundColor: COLORS.white,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'flex-start',
    ...CARD_SHADOW,
  },

  restrictedText: {
    flex: 1,
    marginLeft: 9,
    color: COLORS.muted,
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '700',
  },
});