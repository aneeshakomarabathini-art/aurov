import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  SafeAreaView,
  Platform,
  useWindowDimensions,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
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
  blue: '#0C65A8',
  blueSoft: '#E9F4FF',
  red: '#D92D20',
  redSoft: '#FFE7E5',
  purple: '#7A4CC2',
  purpleSoft: '#F1EAFE',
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

const FALLBACK_EMPLOYEES = [];

export default function HREmployeesScreen({ navigation }) {
  const { width, height } = useWindowDimensions();
  const isSmallMobile = width <= 390;
  const app = useApp();

  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('All');

  useFocusEffect(
    useCallback(() => {
      app?.refreshFromBackend?.().catch(() => {});
    }, [])
  );

  const employees = useMemo(() => {
    const fromContext = Array.isArray(app?.employees) ? app.employees : [];

    const source = fromContext.length ? fromContext : FALLBACK_EMPLOYEES;

    return source.filter(employee => {
      const roleText = String(employee?.role || employee?.designation || '').toUpperCase();
      return !roleText.includes('MANAGING_DIRECTOR') && !roleText.includes('MANAGING DIRECTOR') && roleText !== 'MD';
    }).map(employee => {
      const initials =
        employee.initials ||
        employee.avatar ||
        employee.name
          ?.split(' ')
          .filter(Boolean)
          .map(part => part[0])
          .join('')
          .slice(0, 2)
          .toUpperCase() ||
        'HR';

      const isInactive = employee.active === false || employee.status === 'Inactive';
      const isNotice = employee.status === 'On Notice';

      return {
        ...employee,
        initials,
        color: isInactive
          ? COLORS.red
          : isNotice
            ? COLORS.orange
            : employee.color || COLORS.teal,
        bg: isInactive
          ? COLORS.redSoft
          : isNotice
            ? COLORS.orangeSoft
            : employee.bg || COLORS.tealSoft,
      };
    });
  }, [app?.employees]);

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();

    return employees.filter(employee => {
      const status = getEmployeeStatus(employee);
      const matchesFilter = activeFilter === 'All' || activeFilter === status;
      const matchesSearch =
        !q ||
        String(employee.name || '').toLowerCase().includes(q) ||
        String(employee.phone || '').includes(q) ||
        String(employee.email || '').toLowerCase().includes(q) ||
        String(employee.department || '').toLowerCase().includes(q) ||
        String(employee.employeeId || employee.id || '').toLowerCase().includes(q);

      return matchesFilter && matchesSearch;
    });
  }, [activeFilter, employees, search]);

  const counts = useMemo(() => {
    return {
      all: employees.length,
      active: employees.filter(item => getEmployeeStatus(item) === 'Active').length,
      notice: employees.filter(item => getEmployeeStatus(item) === 'On Notice').length,
      inactive: employees.filter(item => getEmployeeStatus(item) === 'Inactive').length,
    };
  }, [employees]);

  const goToEmployeeDetails = employee => {
    navigation?.navigate?.('HREmployeeDetails', { employee });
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
            <Image source={LOGO} style={styles.logoImage} resizeMode="contain" />

            <View style={styles.headerActions}>
              <TouchableOpacity activeOpacity={0.85} style={styles.iconButton}>
                <Ionicons name="menu" size={21} color={COLORS.navy} />
              </TouchableOpacity>
            </View>
          </View>

          <Text style={styles.title}>Employees</Text>
          <Text style={styles.subtitle}>
            Search and view employee records by name, ID or department.
          </Text>

          <View style={styles.searchRow}>
            <View style={styles.searchBox}>
              <Ionicons name="search-outline" size={17} color={COLORS.muted} />

              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Search by name, ID or phone"
                placeholderTextColor={COLORS.muted}
                style={styles.searchInput}
              />
            </View>

            <TouchableOpacity activeOpacity={0.85} style={styles.filterButton}>
              <Ionicons name="options-outline" size={18} color={COLORS.navy} />
            </TouchableOpacity>
          </View>

          <View style={styles.chipsRow}>
            <FilterChip
              label={`All (${counts.all})`}
              active={activeFilter === 'All'}
              onPress={() => setActiveFilter('All')}
            />
            <FilterChip
              label={`Active (${counts.active})`}
              active={activeFilter === 'Active'}
              onPress={() => setActiveFilter('Active')}
            />
            <FilterChip
              label={`On Notice (${counts.notice})`}
              active={activeFilter === 'On Notice'}
              onPress={() => setActiveFilter('On Notice')}
            />
            <FilterChip
              label={`Inactive (${counts.inactive})`}
              active={activeFilter === 'Inactive'}
              onPress={() => setActiveFilter('Inactive')}
            />
          </View>

          <TouchableOpacity activeOpacity={0.86} style={styles.departmentSelect}>
            <Text style={styles.departmentText}>All Departments</Text>
            <Ionicons name="chevron-down" size={16} color={COLORS.navy} />
          </TouchableOpacity>

          <View style={styles.employeeList}>
            {filteredEmployees.map((employee, index) => (
              <TouchableOpacity
                key={employee.id || employee.employeeId || `${employee.name}-${index}`}
                activeOpacity={0.88}
                style={[
                  styles.employeeRow,
                  index < filteredEmployees.length - 1 && styles.employeeBorder,
                ]}
                onPress={() => goToEmployeeDetails(employee)}
              >
                <View style={[styles.avatar, { backgroundColor: employee.bg }]}>
                  <Text style={[styles.avatarText, { color: employee.color }]}>
                    {employee.initials}
                  </Text>
                </View>

                <View style={styles.employeeInfo}>
                  <Text style={styles.employeeName}>{employee.name || 'Employee'}</Text>
                  <Text style={styles.employeeMeta}>
                    {employee.role || 'Employee'} | {employee.department || 'General'}
                  </Text>
                  <Text style={styles.employeePhone}>
                    {employee.employeeId || employee.id || 'Not available'}
                  </Text>
                </View>

                <View style={[styles.statusPill, getStatusStyle(employee)]}>
                  <Text style={styles.statusText}>
                    {getEmployeeStatus(employee)}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>

          <View style={{ height: 96 }} />
        </ScrollView>

        <HRBottomNavigation navigation={navigation} active="Employees" />
      </View>
    </SafeAreaView>
  );
}

function getEmployeeStatus(employee = {}) {
  if (employee.active === false || employee.status === 'Inactive') return 'Inactive';
  if (employee.status === 'On Notice') return 'On Notice';
  return 'Active';
}

function getStatusStyle(employee = {}) {
  const status = getEmployeeStatus(employee);
  if (status === 'Inactive') return styles.statusInactive;
  if (status === 'On Notice') return styles.statusNotice;
  return styles.statusActive;
}

function FilterChip({ label, active, onPress }) {
  return (
    <TouchableOpacity
      activeOpacity={0.86}
      style={[styles.chip, active && styles.chipActive]}
      onPress={onPress}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </TouchableOpacity>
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
    justifyContent: 'space-between',
  },

  logoImage: {
    width: 166,
    height: 42,
  },

  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  addButton: {
    width: 28,
    height: 28,
    borderRadius: 999,
    backgroundColor: COLORS.teal,
    alignItems: 'center',
    justifyContent: 'center',
    ...CARD_SHADOW,
  },

  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 16,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.line,
    ...CARD_SHADOW,
  },

  title: {
    color: COLORS.navy,
    fontSize: 18,
    fontWeight: '900',
  },

  subtitle: {
    marginTop: 5,
    color: COLORS.text,
    fontSize: 11.5,
    lineHeight: 18,
    fontWeight: '700',
  },

  searchRow: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  searchBox: {
    flex: 1,
    minHeight: 38,
    backgroundColor: COLORS.white,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.line,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    ...CARD_SHADOW,
  },

  searchInput: {
    flex: 1,
    marginLeft: 8,
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '700',
  },

  filterButton: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: 'center',
    justifyContent: 'center',
    ...CARD_SHADOW,
  },

  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },

  chip: {
    minHeight: 30,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },

  chipActive: {
    backgroundColor: COLORS.teal,
    borderColor: COLORS.teal,
  },

  chipText: {
    color: COLORS.navy,
    fontSize: 10,
    fontWeight: '800',
  },

  chipTextActive: {
    color: COLORS.white,
  },

  departmentSelect: {
    marginTop: 10,
    minHeight: 40,
    borderRadius: 10,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...CARD_SHADOW,
  },

  departmentText: {
    color: COLORS.navy,
    fontSize: 12,
    fontWeight: '800',
  },

  employeeList: {
    marginTop: 10,
    backgroundColor: COLORS.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
    overflow: 'hidden',
    ...CARD_SHADOW,
  },

  employeeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    paddingVertical: 11,
  },

  employeeBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },

  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  avatarText: {
    fontSize: 12,
    fontWeight: '900',
  },

  employeeInfo: {
    flex: 1,
    paddingRight: 8,
  },

  employeeName: {
    color: COLORS.navy,
    fontSize: 13,
    fontWeight: '900',
  },

  employeeMeta: {
    marginTop: 2,
    color: COLORS.text,
    fontSize: 10.5,
    fontWeight: '700',
  },

  employeePhone: {
    marginTop: 2,
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: '700',
  },

  statusPill: {
    minHeight: 24,
    borderRadius: 999,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },

  statusActive: {
    backgroundColor: COLORS.greenSoft,
  },

  statusNotice: {
    backgroundColor: COLORS.orangeSoft,
  },

  statusInactive: {
    backgroundColor: COLORS.redSoft,
  },

  statusText: {
    color: COLORS.navy,
    fontSize: 9.4,
    fontWeight: '900',
  },
});
