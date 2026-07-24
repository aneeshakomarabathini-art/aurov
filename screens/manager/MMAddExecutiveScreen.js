

import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '../../utils/appStorage';

import { useApp } from '../../context/AppContext';
import { createOperationHeadEmployee } from '../../api/authApi';

import {
  ManagerScreen,
  Card,
  FieldRow,
  ActionTile,
  COLORS,
  styles,
} from './MMCommon';

const MM_EXECUTIVES_KEY = 'MM_EXECUTIVES';

const EMPLOYEE_STORAGE_KEYS = [
  'MM_EXECUTIVES',
  'APP_EMPLOYEES',
  'AUROV_EMPLOYEES',
  'EMPLOYEES',
  'STAFF_EMPLOYEES',
  'CREATED_EMPLOYEES',
];

function cleanText(value, fallback = '') {
  if (value === null || value === undefined) return fallback;

  if (typeof value === 'string') {
    const text = value.trim();
    return text || fallback;
  }

  if (typeof value === 'number') return String(value);
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';

  if (typeof value === 'object') {
    return cleanText(
      value.name ||
        value.employeeName ||
        value.executiveName ||
        value.fullName ||
        value.title ||
        value.label ||
        value.fileName ||
        value.employeeId ||
        value.id,
      fallback
    );
  }

  return String(value);
}

function isValidEmail(value) {
  const email = String(value || '').trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function normalizePhone(value) {
  return String(value || '').replace(/\s+/g, '').trim();
}

function generateEmployeeId() {
  return `MRK-${Date.now().toString().slice(-6)}`;
}

function generatePassword(phone = '') {
  const last4 = String(phone || '').replace(/\D/g, '').slice(-4);
  const random = Math.floor(1000 + Math.random() * 9000);
  return `MKT@${last4 || random}`;
}

function extractArrayPayload(parsed) {
  if (Array.isArray(parsed)) return parsed;

  if (!parsed || typeof parsed !== 'object') return [];

  const possibleArrays = [
    parsed.employees,
    parsed.executives,
    parsed.items,
    parsed.data,
    parsed.records,
    parsed.staff,
    parsed.users,
  ].filter(Array.isArray);

  if (possibleArrays.length === 0) return [];

  return possibleArrays.sort((a, b) => b.length - a.length)[0];
}

async function readJsonArray(key) {
  try {
    const raw = await AsyncStorage.getItem(key);

    if (!raw) return [];

    const parsed = JSON.parse(raw);
    const rows = extractArrayPayload(parsed);

    return Array.isArray(rows) ? rows : [];
  } catch (error) {
    return [];
  }
}

async function writeJsonArray(key, rows) {
  try {
    await AsyncStorage.setItem(
      key,
      JSON.stringify(Array.isArray(rows) ? rows : [])
    );
  } catch (error) {
    // Avoid UI crash.
  }
}

function getEmployeeKey(employee) {
  return cleanText(
    employee?.employeeId ||
      employee?.id ||
      employee?.executiveId ||
      employee?.staffId ||
      employee?.loginId ||
      employee?.email ||
      employee?.phone,
    ''
  );
}

function normalizeEmployee(employee = {}) {
  const id = cleanText(
    employee.employeeId ||
      employee.id ||
      employee.executiveId ||
      employee.staffId ||
      employee.loginId,
    generateEmployeeId()
  );

  const name = cleanText(
    employee.name ||
      employee.employeeName ||
      employee.fullName ||
      employee.executiveName,
    ''
  );

  const phone = cleanText(employee.phone || employee.mobile, '');
  const email = cleanText(employee.email || employee.employeeEmail, '').toLowerCase();
  const password = cleanText(employee.password || employee.temporaryPassword, '');

  return {
    ...employee,

    id,
    employeeId: id,
    executiveId: cleanText(employee.executiveId || id, id),
    staffId: cleanText(employee.staffId || id, id),
    loginId: cleanText(employee.loginId || id, id),
    username: cleanText(employee.username || id, id),

    name,
    employeeName: cleanText(employee.employeeName || name, name),
    executiveName: cleanText(employee.executiveName || name, name),
    fullName: cleanText(employee.fullName || name, name),

    email,
    employeeEmail: email,
    phone,
    mobile: cleanText(employee.mobile || phone, phone),

    role: 'Marketing Executive',
    department: 'Marketing Executive',
    designation: 'Marketing Executive',
    employeeRole: 'Marketing Executive',
    jobRole: 'Marketing Executive',

    branch: cleanText(employee.branch, 'Main Branch'),
    status: cleanText(employee.status, 'Active'),
    active: employee.active !== false,

    avatar: employee.avatar || employee.photo || '',
    photo: employee.photo || employee.avatar || '',

    password,
    temporaryPassword: password,

    createdBy: cleanText(employee.createdBy, 'Marketing Manager'),
    managerRole: 'Marketing Manager',

    createdAt: employee.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

function mergeUniqueEmployees(rows) {
  const map = new Map();

  rows.filter(Boolean).forEach(item => {
    const employee = normalizeEmployee(item);
    const key = getEmployeeKey(employee);

    if (!key) return;

    if (!map.has(key)) {
      map.set(key, employee);
    } else {
      const existing = map.get(key);

      map.set(key, {
        ...existing,
        ...employee,

        // Never lose saved credentials.
        employeeId: existing.employeeId || employee.employeeId,
        id: existing.id || employee.id,
        executiveId: existing.executiveId || employee.executiveId,
        staffId: existing.staffId || employee.staffId,
        loginId: existing.loginId || employee.loginId,
        username: existing.username || employee.username,
        password: existing.password || employee.password,
        temporaryPassword: existing.temporaryPassword || employee.temporaryPassword,
      });
    }
  });

  return Array.from(map.values()).sort((a, b) => {
    const first = new Date(a.createdAt || 0).getTime();
    const second = new Date(b.createdAt || 0).getTime();
    return second - first;
  });
}

function hasDuplicateEmployee(rows, email, phone) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPhone = String(phone || '').replace(/\D/g, '');

  return rows.some(item => {
    const itemEmail = String(item.email || item.employeeEmail || '').trim().toLowerCase();
    const itemPhone = String(item.phone || item.mobile || '').replace(/\D/g, '');

    return (
      (!!cleanEmail && itemEmail === cleanEmail) ||
      (!!cleanPhone && itemPhone === cleanPhone)
    );
  });
}

async function saveEmployeeToAllStorageKeys(employee) {
  const finalEmployee = normalizeEmployee(employee);

  for (const key of EMPLOYEE_STORAGE_KEYS) {
    const oldRows = await readJsonArray(key);

    const updatedRows = mergeUniqueEmployees([
      finalEmployee,
      ...oldRows,
    ]);

    await writeJsonArray(key, updatedRows);
  }

  return finalEmployee;
}

function getRouteNames(navigation) {
  const names = new Set();

  try {
    let nav = navigation;

    while (nav) {
      const state = nav.getState?.();

      if (Array.isArray(state?.routeNames)) {
        state.routeNames.forEach(name => names.add(name));
      }

      if (Array.isArray(state?.routes)) {
        state.routes.forEach(route => {
          if (route?.name) names.add(route.name);

          if (Array.isArray(route?.state?.routeNames)) {
            route.state.routeNames.forEach(childName => names.add(childName));
          }

          if (Array.isArray(route?.state?.routes)) {
            route.state.routes.forEach(childRoute => {
              if (childRoute?.name) names.add(childRoute.name);
            });
          }
        });
      }

      nav = nav.getParent?.();
    }
  } catch (error) {
    // Navigation state may not be ready.
  }

  return Array.from(names);
}

function safeNavigate(navigation, routeCandidates, params = {}) {
  if (!navigation?.navigate || !routeCandidates) return;

  const candidates = Array.isArray(routeCandidates)
    ? routeCandidates
    : [routeCandidates];

  const routeNames = getRouteNames(navigation);

  const target =
    routeNames.length === 0
      ? candidates[0]
      : candidates.find(route => routeNames.includes(route));

  if (!target) return;

  try {
    navigation.navigate(target, params);
  } catch (error) {
    // Avoid navigation warning crash.
  }
}

function buildEmployeeParams(employee) {
  const finalEmployee = normalizeEmployee(employee || {});

  return {
    employee: finalEmployee,
    executive: finalEmployee,
    selectedEmployee: finalEmployee,
    selectedExecutive: finalEmployee,
    employeeId: finalEmployee.employeeId,
    executiveId: finalEmployee.employeeId,
    highlightEmployeeId: finalEmployee.employeeId,
    openDetails: true,
    fromCreateEmployee: true,
  };
}

export default function MMAddExecutiveScreen({ navigation }) {
  const app = useApp();
  const toastTimerRef = useRef(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [createdEmployee, setCreatedEmployee] = useState(null);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  function showToast(text) {
    setToast(text);

    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }

    toastTimerRef.current = setTimeout(() => {
      setToast('');
      toastTimerRef.current = null;
    }, 1600);
  }

  function clearError() {
    if (error) {
      setError('');
    }
  }

  function resetForm() {
    setFullName('');
    setEmail('');
    setPhone('');
  }

  async function handleCreate() {
    const name = cleanText(fullName);
    const mail = cleanText(email).toLowerCase();
    const mobile = normalizePhone(phone);
    const digits = mobile.replace(/\D/g, '').slice(-10);

    if (!name || !mail || !mobile) {
      setError('Please fill Full Name, Email, and Phone Number.');
      return;
    }

    if (!isValidEmail(mail)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (digits.length !== 10) {
      setError('Please enter a valid 10 digit phone number.');
      return;
    }

    setCreating(true);
    setError('');

    try {
      const storageExecutives = await readJsonArray(MM_EXECUTIVES_KEY);
      const contextEmployees = Array.isArray(app?.employees) ? app.employees : [];
      const allEmployees = [...contextEmployees, ...storageExecutives];

      if (hasDuplicateEmployee(allEmployees, mail, mobile)) {
        setError('This email or phone number is already added.');
        setCreating(false);
        return;
      }

      const result = await createOperationHeadEmployee({
        name,
        mobileNumber: digits,
        email: mail,
        role: 'Marketing Executive',
        department: 'Marketing Executive',
        designation: 'Marketing Executive',
        branch: 'Main Branch',
      });

      if (!result.ok) {
        setError(result.message || 'Unable to create employee right now.');
        setCreating(false);
        return;
      }

      const serverEmployee = result.data?.employee || {};
      const employee = normalizeEmployee({
        ...serverEmployee,
        id: serverEmployee.employeeId || serverEmployee.id,
        employeeId: serverEmployee.employeeId || serverEmployee.id,
        executiveId: serverEmployee.employeeId || serverEmployee.id,
        staffId: serverEmployee.employeeId || serverEmployee.id,
        loginId: serverEmployee.email || mail,
        username: serverEmployee.email || mail,

        name: serverEmployee.name || name,
        employeeName: serverEmployee.name || name,
        executiveName: serverEmployee.name || name,
        fullName: serverEmployee.name || name,

        email: serverEmployee.email || mail,
        employeeEmail: serverEmployee.email || mail,
        phone: serverEmployee.phone || serverEmployee.mobileNumber || digits,
        mobile: serverEmployee.mobile || serverEmployee.mobileNumber || digits,

        role: 'Marketing Executive',
        department: serverEmployee.department || 'Marketing Executive',
        designation: serverEmployee.designation || 'Marketing Executive',
        employeeRole: 'Marketing Executive',
        jobRole: 'Marketing Executive',

        branch: serverEmployee.branch || 'Main Branch',
        status: serverEmployee.status || 'Active',
        active: true,

        password: '',
        temporaryPassword: '',
        mustChangePassword: true,

        createdBy: 'Marketing Manager',
        managerRole: 'Marketing Manager',
        createdAt: serverEmployee.createdAt || new Date().toISOString(),
      });

      if (app?.createEmployee) {
        try {
          await app.createEmployee(employee);
        } catch (contextError) {
          // Backend already created employee. Avoid blocking success UI for local store error.
        }
      }

      const savedEmployee = await saveEmployeeToAllStorageKeys(employee);

      setCreatedEmployee(savedEmployee);
      resetForm();
      showToast('Employee created and credentials sent to email');
    } catch (createError) {
      setError(createError?.message || 'Unable to create employee right now.');
    } finally {
      setCreating(false);
    }
  }

  function openExecutiveDetails() {
    if (!createdEmployee) return;

    safeNavigate(
      navigation,
      [
        'MMExecutiveDetails',
        'MMExecutiveDetailsScreen',
        'MMExecutiveList',
        'MMExecutiveListScreen',
      ],
      buildEmployeeParams(createdEmployee)
    );
  }

  function openAssignWork() {
    if (!createdEmployee) return;

    safeNavigate(
      navigation,
      [
        'MMAssignPDFWork',
        'MMAssignPDFWorkScreen',
        'MMAssignWork',
      ],
      buildEmployeeParams(createdEmployee)
    );
  }

  return (
    <ManagerScreen
      navigation={navigation}
      title="Add Executive"
      subtitle="Create a marketing executive and generate employee login credentials."
      active="Team"
      showBack
    >
      <Card>
        <FormInput
          icon="person-outline"
          label="Full Name"
          value={fullName}
          setValue={value => {
            clearError();
            setFullName(value);
          }}
          placeholder="Enter full name"
        />

        <FormInput
          icon="mail-outline"
          label="Email"
          value={email}
          setValue={value => {
            clearError();
            setEmail(value);
          }}
          placeholder="Enter email address"
          keyboardType="email-address"
          autoCapitalize="none"
        />

        <FormInput
          icon="call-outline"
          label="Phone Number"
          value={phone}
          setValue={value => {
            clearError();
            setPhone(value);
          }}
          placeholder="Enter phone number"
          keyboardType="phone-pad"
        />

        <FieldRow
          icon="briefcase-outline"
          label="Role"
          value="Marketing Executive"
          color={COLORS.green}
        />

        <FieldRow
          icon="business-outline"
          label="Department"
          value="Marketing Executive"
          color={COLORS.blue}
        />
      </Card>

      <Card>
        <View style={localStyles.cardHeaderRow}>
          <View style={[styles.smallIcon, { backgroundColor: COLORS.softPurple }]}>
            <Ionicons
              name="shield-checkmark-outline"
              size={18}
              color={COLORS.purple}
            />
          </View>

          <View style={localStyles.cardHeaderText}>
            <Text style={styles.sectionTitle}>Auto Generated Credentials</Text>
            <Text style={localStyles.helperText}>
              Login email and temporary password will be sent to employee email.
            </Text>
          </View>
        </View>

        <CredentialRow
          icon="id-card-outline"
          label="Employee ID"
          value={
            createdEmployee?.employeeId ||
            createdEmployee?.id ||
            'Will be generated on create'
          }
        />

        <CredentialRow
          icon="lock-closed-outline"
          label="Password"
          value={createdEmployee ? 'Sent to email' : 'Will be sent to email'}
        />
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>Executive Access</Text>

        <Text style={localStyles.helperTextWithMargin}>
          This executive can access only marketing work modules assigned by the manager.
        </Text>

        <View style={localStyles.tileRow}>
          <ActionTile
            icon="document-text-outline"
            label="PDF Tasks"
            bg={COLORS.softRed}
            color={COLORS.red}
          />

          <ActionTile
            icon="cloud-upload-outline"
            label="Work Submit"
            bg={COLORS.softBlue}
            color={COLORS.blue}
          />
        </View>

        <View style={localStyles.tileRow}>
          <ActionTile
            icon="calendar-outline"
            label="Leave Apply"
            bg={COLORS.softGreen}
            color={COLORS.green}
          />

          <ActionTile
            icon="warning-outline"
            label="Issue Raise"
            bg={COLORS.softOrange}
            color={COLORS.orange}
          />
        </View>
      </Card>

      {!!error ? (
        <View style={localStyles.errorBox}>
          <Ionicons name="alert-circle-outline" size={18} color={COLORS.red} />
          <Text style={localStyles.errorText}>{error}</Text>
        </View>
      ) : null}

      <TouchableOpacity
        activeOpacity={0.85}
        style={[
          styles.primaryButton,
          creating && localStyles.disabledButton,
        ]}
        onPress={handleCreate}
        disabled={creating}
      >
        <Ionicons
          name={creating ? 'hourglass-outline' : 'person-add-outline'}
          size={20}
          color={COLORS.white}
        />

        <Text style={styles.primaryButtonText}>
          {creating ? 'Creating Employee...' : 'Create Employee'}
        </Text>
      </TouchableOpacity>

      {createdEmployee ? (
        <View style={localStyles.successCard}>
          <View style={localStyles.successHeader}>
            <View style={[styles.smallIcon, { backgroundColor: COLORS.softGreen }]}>
              <Ionicons name="checkmark-circle" size={18} color={COLORS.green} />
            </View>

            <View style={localStyles.successTextWrap}>
              <Text style={localStyles.successTitle}>
                Employee created successfully
              </Text>

              <Text style={localStyles.successSub}>
                Login email and temporary password were sent to employee email.
              </Text>
            </View>
          </View>

          <View style={localStyles.credentialBox}>
            <View style={localStyles.credentialLine}>
              <Text style={localStyles.credentialLabel}>Employee ID</Text>
              <Text style={localStyles.credentialValue}>
                {createdEmployee.employeeId || createdEmployee.id}
              </Text>
            </View>

            <View style={localStyles.credentialDivider} />

            <View style={localStyles.credentialLine}>
              <Text style={localStyles.credentialLabel}>Password</Text>
              <Text style={localStyles.credentialValue}>
                Sent to email
              </Text>
            </View>
          </View>

          <View style={localStyles.createdDetailsBox}>
            <InfoMini
              icon="person-outline"
              label="Name"
              value={createdEmployee.name}
              color={COLORS.blue}
            />

            <InfoMini
              icon="mail-outline"
              label="Email"
              value={createdEmployee.email}
              color={COLORS.purple}
            />

            <InfoMini
              icon="call-outline"
              label="Phone"
              value={createdEmployee.phone}
              color={COLORS.green}
            />

            <InfoMini
              icon="briefcase-outline"
              label="Role"
              value="Marketing Executive"
              color={COLORS.orange}
            />
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            style={[
              styles.primaryButton,
              localStyles.assignButton,
            ]}
            onPress={openAssignWork}
          >
            <Ionicons name="document-text-outline" size={19} color={COLORS.white} />
            <Text style={styles.primaryButtonText}>Assign PDF Work</Text>
          </TouchableOpacity>

          <View style={localStyles.createdButtonRow}>
            <TouchableOpacity
              activeOpacity={0.85}
              style={localStyles.outlineButton}
              onPress={openExecutiveDetails}
            >
              <Ionicons name="eye-outline" size={18} color={COLORS.blue} />
              <Text style={localStyles.outlineButtonText}>Open Details</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              style={localStyles.outlineButton}
              onPress={() =>
                safeNavigate(navigation, 'MMExecutiveList', {
                  highlightEmployeeId:
                    createdEmployee.employeeId || createdEmployee.id,
                  openDetails: true,
                  selectedEmployee: createdEmployee,
                  selectedExecutive: createdEmployee,
                  employee: createdEmployee,
                  executive: createdEmployee,
                })
              }
            >
              <Ionicons name="people-outline" size={18} color={COLORS.blue} />
              <Text style={localStyles.outlineButtonText}>Executive List</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}

      <View style={localStyles.infoBox}>
        <Ionicons name="information-circle" size={20} color={COLORS.blue} />
        <Text style={localStyles.infoText}>
          After creation, the executive can log in using Employee ID and password. These credentials are also stored in executive details.
        </Text>
      </View>

      {!!toast ? (
        <View style={localStyles.toast}>
          <Text style={localStyles.toastText}>{toast}</Text>
        </View>
      ) : null}
    </ManagerScreen>
  );
}

function FormInput({
  icon,
  label,
  value,
  setValue,
  placeholder,
  keyboardType = 'default',
  autoCapitalize = 'sentences',
}) {
  return (
    <View style={styles.fieldRow}>
      <View style={[styles.smallIcon, { backgroundColor: COLORS.softBlue }]}>
        <Ionicons name={icon} size={18} color={COLORS.blue} />
      </View>

      <View style={localStyles.formFieldWrap}>
        <Text style={styles.fieldLabel}>{label}</Text>

        <TextInput
          value={value}
          onChangeText={setValue}
          placeholder={placeholder || `Enter ${label.toLowerCase()}`}
          placeholderTextColor="#9AA6B8"
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
          style={localStyles.input}
        />
      </View>
    </View>
  );
}

function CredentialRow({ icon, label, value }) {
  return (
    <View style={localStyles.credentialRow}>
      <View style={[styles.smallIcon, { backgroundColor: COLORS.softPurple }]}>
        <Ionicons name={icon} size={18} color={COLORS.purple} />
      </View>

      <Text style={localStyles.credentialRowLabel}>{label}</Text>

      <Text style={localStyles.credentialRowValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

function InfoMini({ icon, label, value, color }) {
  return (
    <View style={localStyles.infoMini}>
      <View style={[localStyles.infoMiniIcon, { backgroundColor: `${color}18` }]}>
        <Ionicons name={icon} size={17} color={color} />
      </View>

      <View style={localStyles.infoMiniTextWrap}>
        <Text style={localStyles.infoMiniLabel}>{label}</Text>
        <Text style={localStyles.infoMiniValue} numberOfLines={1}>
          {value || '-'}
        </Text>
      </View>
    </View>
  );
}

const localStyles = {
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },

  cardHeaderText: {
    flex: 1,
  },

  helperText: {
    color: COLORS.muted,
    fontWeight: '600',
    lineHeight: 18,
  },

  helperTextWithMargin: {
    color: COLORS.muted,
    fontWeight: '600',
    marginBottom: 10,
    lineHeight: 18,
  },

  tileRow: {
    flexDirection: 'row',
  },

  formFieldWrap: {
    flex: 1,
  },

  input: {
    height: 42,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 11,
    paddingHorizontal: 12,
    color: COLORS.text,
    fontWeight: '700',
    backgroundColor: COLORS.white,
  },

  errorBox: {
    backgroundColor: '#FFE7E5',
    borderColor: '#F4B6B4',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },

  errorText: {
    color: COLORS.red,
    fontWeight: '800',
    marginLeft: 8,
    flex: 1,
    lineHeight: 18,
  },

  disabledButton: {
    opacity: 0.65,
  },

  successCard: {
    backgroundColor: COLORS.white,
    borderColor: '#CBEFD9',
    borderWidth: 1,
    borderRadius: 18,
    padding: 14,
    marginBottom: 14,
    shadowColor: '#0F172A',
    shadowOpacity: 0.04,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },

  successHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },

  successTextWrap: {
    flex: 1,
  },

  successTitle: {
    color: COLORS.navy,
    fontWeight: '900',
    fontSize: 15,
  },

  successSub: {
    color: COLORS.muted,
    fontWeight: '600',
    fontSize: 12,
    marginTop: 2,
  },

  credentialBox: {
    backgroundColor: COLORS.softGreen,
    borderRadius: 14,
    padding: 12,
  },

  credentialLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  credentialDivider: {
    height: 1,
    backgroundColor: '#CBEFD9',
    marginVertical: 8,
  },

  credentialLabel: {
    color: COLORS.navy,
    fontWeight: '800',
    flex: 1,
  },

  credentialValue: {
    color: COLORS.green,
    fontWeight: '900',
    flex: 1,
    textAlign: 'right',
  },

  createdDetailsBox: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 14,
    padding: 10,
    backgroundColor: '#FBFDFF',
  },

  infoMini: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 7,
  },

  infoMiniIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 9,
  },

  infoMiniTextWrap: {
    flex: 1,
  },

  infoMiniLabel: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '800',
  },

  infoMiniValue: {
    color: COLORS.navy,
    fontSize: 12.5,
    fontWeight: '900',
    marginTop: 2,
  },

  assignButton: {
    marginTop: 12,
    marginBottom: 10,
    backgroundColor: COLORS.green,
  },

  createdButtonRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  outlineButton: {
    flex: 1,
    minHeight: 43,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: COLORS.blue,
    backgroundColor: COLORS.softBlue,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginRight: 8,
  },

  outlineButtonText: {
    color: COLORS.blue,
    fontWeight: '900',
    fontSize: 12,
    marginLeft: 6,
  },

  infoBox: {
    backgroundColor: COLORS.softBlue,
    borderColor: '#CDE6FF',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },

  infoText: {
    color: COLORS.navy,
    fontWeight: '700',
    marginLeft: 8,
    flex: 1,
    lineHeight: 18,
  },

  credentialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
  },

  credentialRowLabel: {
    flex: 1,
    color: COLORS.muted,
    fontWeight: '800',
  },

  credentialRowValue: {
    color: COLORS.navy,
    fontWeight: '900',
    fontSize: 13,
    maxWidth: 150,
    textAlign: 'right',
  },

  toast: {
    backgroundColor: COLORS.navy,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: 'center',
    marginBottom: 14,
  },

  toastText: {
    color: COLORS.white,
    fontWeight: '900',
  },
};