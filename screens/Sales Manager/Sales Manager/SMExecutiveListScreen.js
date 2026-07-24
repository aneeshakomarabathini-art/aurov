import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import { listSalesExecutives } from '../../../api/salesWorkApi';
import { useApp } from '../../../context/AppContext';
import {
  ManagerScreen,
  Card,
  Avatar,
  Pill,
  ProgressBar,
  COLORS,
  styles,
  statusColor,
} from './SMCommon';

function normalizeRole(value = '') {
  return String(value || '').trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_');
}

function normalizeExecutive(item = {}) {
  return {
    ...item,
    id: item.employeeId || item.executiveId || item.id,
    employeeId: item.employeeId || item.executiveId || String(item.id || ''),
    name: item.name || item.fullName || item.employeeName || 'Sales Executive',
    email: item.email || '',
    phone: item.phone || item.mobile || item.mobileNumber || '',
    role: item.role || 'SALES_EXECUTIVE',
    status: String(item.status || (item.active === false ? 'Inactive' : 'Active')),
    score: Number.isFinite(Number(item.score)) ? Number(item.score) : 0,
  };
}

export default function SMExecutiveListScreen({ navigation, route }) {
  const app = useApp();
  const highlightEmployeeId = route?.params?.highlightEmployeeId;
  const [backendRows, setBackendRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState('All');

  const loadExecutives = useCallback(async () => {
    setLoading(true);
    const result = await listSalesExecutives();
    if (result?.ok) {
      setBackendRows(Array.isArray(result.data) ? result.data.map(normalizeExecutive) : []);
      setError('');
    } else {
      setBackendRows([]);
      setError(result?.message || 'Unable to load executives from backend.');
    }
    setLoading(false);
  }, []);

  useFocusEffect(useCallback(() => {
    loadExecutives();
  }, [loadExecutives]));

  const executiveRows = useMemo(() => {
    const backendHasRows = backendRows.length > 0;
    const fallbackRows = Array.isArray(app?.employees) ? app.employees : [];
    const source = backendHasRows ? backendRows : fallbackRows.map(normalizeExecutive);
    const query = search.trim().toLowerCase();
    const seen = new Set();

    return source.filter(item => {
      const role = normalizeRole(item.role || item.roleLabel || item.designation);
      if (role !== 'SALES_EXECUTIVE') return false;
      const key = item.employeeId || item.id || item.email;
      if (!key || seen.has(String(key))) return false;
      seen.add(String(key));

      const status = String(item.status || 'Active').toLowerCase();
      const tabMatches = activeTab === 'All'
        || (activeTab === 'Active' && status !== 'inactive')
        || (activeTab === 'Inactive' && status === 'inactive');
      const searchMatches = !query
        || String(item.name || '').toLowerCase().includes(query)
        || String(item.employeeId || '').toLowerCase().includes(query)
        || String(item.email || '').toLowerCase().includes(query)
        || String(item.phone || '').toLowerCase().includes(query);
      return tabMatches && searchMatches;
    });
  }, [activeTab, app?.employees, backendRows, search]);

  return (
    <ManagerScreen
      navigation={navigation}
      title="Team Management"
      subtitle="Executives connected to your Sales Manager account from the backend."
      active="Home"
    >
      <View style={local.searchBox}>
        <Ionicons name="search-outline" size={19} color={COLORS.muted} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search executives..."
          placeholderTextColor="#9AA6B8"
          style={local.searchInput}
        />
        <TouchableOpacity onPress={loadExecutives} disabled={loading}>
          <Ionicons name="refresh-outline" size={20} color={COLORS.navy} />
        </TouchableOpacity>
      </View>

      <View style={local.tabs}>
        {['All', 'Active', 'Inactive'].map(tab => (
          <TouchableOpacity
            key={tab}
            style={[local.tab, activeTab === tab && local.tabActive]}
            onPress={() => setActiveTab(tab)}
          >
            <Text style={[local.tabText, activeTab === tab && local.tabTextActive]}>{tab}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <Card><View style={local.state}><ActivityIndicator color={COLORS.green} /><Text style={local.stateText}>Loading executives...</Text></View></Card>
      ) : error && executiveRows.length === 0 ? (
        <Card><View style={local.state}><Ionicons name="cloud-offline-outline" size={28} color={COLORS.red} /><Text style={local.stateText}>{error}</Text><TouchableOpacity style={local.retry} onPress={loadExecutives}><Text style={local.retryText}>Retry</Text></TouchableOpacity></View></Card>
      ) : executiveRows.length === 0 ? (
        <Card><View style={local.state}><Ionicons name="people-outline" size={28} color={COLORS.muted} /><Text style={local.stateTitle}>No Sales Executives</Text><Text style={local.stateText}>The fixed Sales Executive and newly created executives will appear here after the backend starts.</Text></View></Card>
      ) : (
        <Card>
          {executiveRows.map((employee, index) => {
            const id = employee.employeeId || employee.id;
            const highlighted = highlightEmployeeId && String(highlightEmployeeId) === String(id);
            return (
              <TouchableOpacity
                key={String(id)}
                activeOpacity={0.85}
                style={[
                  local.row,
                  index !== executiveRows.length - 1 && local.rowBorder,
                  highlighted && local.highlighted,
                ]}
                onPress={() => navigation.navigate('SMExecutiveDetails', {
                  executiveId: id,
                  employeeId: id,
                  employee,
                  executive: employee,
                })}
              >
                <Avatar label={employee.avatar || employee.name} size={46} />
                <View style={local.info}>
                  <Text style={local.name} numberOfLines={1}>{employee.name}</Text>
                  <Text style={local.meta} numberOfLines={1}>{id} • {employee.email || employee.phone || 'No contact added'}</Text>
                  <View style={local.progress}><ProgressBar value={employee.score} color={COLORS.green} /></View>
                </View>
                <Pill label={employee.status || 'Active'} type={statusColor(employee.status || 'Active')} />
                <Ionicons name="chevron-forward" size={20} color={COLORS.muted} />
              </TouchableOpacity>
            );
          })}
        </Card>
      )}

      <TouchableOpacity
        activeOpacity={0.85}
        style={[styles.primaryButton, { backgroundColor: COLORS.green }]}
        onPress={() => navigation.navigate('SMAddExecutive')}
      >
        <Ionicons name="add-circle-outline" size={21} color={COLORS.white} />
        <Text style={styles.primaryButtonText}>Add New Executive</Text>
      </TouchableOpacity>
    </ManagerScreen>
  );
}

const local = {
  searchBox: { height: 46, borderRadius: 14, borderWidth: 1, borderColor: COLORS.line, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', marginBottom: 12, backgroundColor: COLORS.white },
  searchInput: { flex: 1, marginLeft: 8, color: COLORS.navy, fontWeight: '700' },
  tabs: { flexDirection: 'row', marginBottom: 12 },
  tab: { paddingHorizontal: 13, paddingVertical: 8, borderRadius: 999, backgroundColor: '#F1F5F9', marginRight: 8 },
  tabActive: { backgroundColor: COLORS.green },
  tabText: { color: COLORS.navy, fontWeight: '900', fontSize: 12 },
  tabTextActive: { color: COLORS.white },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: COLORS.line },
  highlighted: { backgroundColor: COLORS.softGreen, borderRadius: 12, paddingHorizontal: 8 },
  info: { flex: 1, marginLeft: 10, paddingRight: 7 },
  name: { color: COLORS.navy, fontWeight: '900', fontSize: 15 },
  meta: { color: COLORS.muted, fontWeight: '700', fontSize: 10.5, marginTop: 3 },
  progress: { marginTop: 7, width: '90%' },
  state: { minHeight: 150, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  stateTitle: { color: COLORS.navy, fontWeight: '900', marginTop: 8 },
  stateText: { color: COLORS.muted, fontWeight: '700', textAlign: 'center', marginTop: 8, lineHeight: 18 },
  retry: { marginTop: 12, paddingHorizontal: 16, paddingVertical: 9, borderRadius: 10, backgroundColor: COLORS.green },
  retryText: { color: COLORS.white, fontWeight: '900' },
};
