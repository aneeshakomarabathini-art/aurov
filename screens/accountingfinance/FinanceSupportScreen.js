import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';

import { FinanceShell, PageTitle, COLORS, SHADOW } from './FinanceShared';
import { createIssueReport, listMyIssues } from '../../api/issuesApi';

const PRIORITIES = ['Low', 'Medium', 'High'];

export default function FinanceSupportScreen({ navigation }) {
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [priority, setPriority] = useState('Medium');
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const loadIssues = useCallback(async () => {
    setLoading(true);
    const result = await listMyIssues();
    setIssues(result?.ok && Array.isArray(result.data) ? result.data : []);
    setLoading(false);
  }, []);

  useFocusEffect(useCallback(() => { loadIssues(); }, [loadIssues]));

  const submit = async () => {
    if (!title.trim() || !message.trim()) {
      Alert.alert('Required', 'Enter a support title and message.');
      return;
    }

    setSubmitting(true);
    const result = await createIssueReport({
      category: 'Accounts & Finance Support',
      priority,
      target: 'Operations Head',
      sendTo: 'Admin',
      title: title.trim(),
      subject: title.trim(),
      message: message.trim(),
      description: message.trim(),
    });
    setSubmitting(false);

    if (!result?.ok) {
      Alert.alert('Unable to submit', result?.message || 'Backend did not save the support request.');
      return;
    }

    setTitle('');
    setMessage('');
    setPriority('Medium');
    await loadIssues();
    Alert.alert('Submitted', 'Your support request was saved successfully.');
  };

  const recentIssues = useMemo(() => issues.slice(0, 10), [issues]);

  return (
    <FinanceShell navigation={navigation} active="Profile" showBack>
      <PageTitle title="Finance Support" subtitle="Raise and track Accounts & Finance support requests." />

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>New Support Request</Text>
        <Text style={styles.label}>Title</Text>
        <TextInput value={title} onChangeText={setTitle} placeholder="Enter issue title" placeholderTextColor={COLORS.muted} style={styles.input} maxLength={180} />

        <Text style={styles.label}>Priority</Text>
        <View style={styles.priorityRow}>
          {PRIORITIES.map((item, index) => (
            <TouchableOpacity
              key={item}
              style={[styles.priorityButton, index < PRIORITIES.length - 1 && styles.prioritySpacing, priority === item && styles.priorityButtonActive]}
              onPress={() => setPriority(item)}
            >
              <Text style={[styles.priorityText, priority === item && styles.priorityTextActive]}>{item}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>Message</Text>
        <TextInput value={message} onChangeText={setMessage} placeholder="Explain the issue clearly" placeholderTextColor={COLORS.muted} style={[styles.input, styles.messageInput]} multiline textAlignVertical="top" maxLength={5000} />

        <TouchableOpacity style={[styles.submitButton, submitting && styles.disabled]} disabled={submitting} onPress={submit}>
          {submitting ? <ActivityIndicator size="small" color={COLORS.white} /> : <Ionicons name="send-outline" size={18} color={COLORS.white} />}
          <Text style={styles.submitText}>{submitting ? 'Submitting...' : 'Submit Request'}</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.historyTitle}>My Recent Requests</Text>
      <View style={styles.card}>
        {loading ? (
          <View style={styles.emptyBox}><ActivityIndicator size="small" color={COLORS.teal} /></View>
        ) : recentIssues.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="help-circle-outline" size={30} color={COLORS.muted} />
            <Text style={styles.emptyText}>No support requests yet.</Text>
          </View>
        ) : (
          recentIssues.map((issue, index) => {
            const status = String(issue.status || 'Open').replace(/_/g, ' ');
            const upper = status.toUpperCase();
            const color = upper.includes('CLOSED') || upper.includes('RESOLVED') ? COLORS.green : upper.includes('REJECT') ? COLORS.red : COLORS.orange;
            return (
              <View key={issue.id || `${issue.title}-${index}`} style={[styles.issueRow, index < recentIssues.length - 1 && styles.issueBorder]}>
                <View style={[styles.issueIcon, { backgroundColor: `${color}15` }]}>
                  <Ionicons name="chatbubble-ellipses-outline" size={18} color={color} />
                </View>
                <View style={styles.issueInfo}>
                  <Text style={styles.issueTitle} numberOfLines={1}>{issue.title || issue.subject || 'Support request'}</Text>
                  <Text style={styles.issueMeta} numberOfLines={1}>{issue.priority || 'Medium'} priority</Text>
                </View>
                <View style={[styles.statusPill, { backgroundColor: `${color}15` }]}>
                  <Text style={[styles.statusText, { color }]}>{status}</Text>
                </View>
              </View>
            );
          })
        )}
      </View>
    </FinanceShell>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line, borderRadius: 16, padding: 16, ...SHADOW },
  sectionTitle: { color: COLORS.navy, fontSize: 17, fontWeight: '900', marginBottom: 14 },
  historyTitle: { marginTop: 22, marginBottom: 10, color: COLORS.navy, fontSize: 17, fontWeight: '900' },
  label: { color: COLORS.navy, fontSize: 13, fontWeight: '800', marginBottom: 7 },
  input: { minHeight: 48, borderWidth: 1, borderColor: COLORS.line, borderRadius: 11, paddingHorizontal: 13, color: COLORS.text, fontSize: 14, marginBottom: 15, backgroundColor: '#FCFEFF' },
  messageInput: { minHeight: 112, paddingTop: 12 },
  priorityRow: { flexDirection: 'row', marginBottom: 15 },
  priorityButton: { flex: 1, minHeight: 40, borderRadius: 10, borderWidth: 1, borderColor: COLORS.line, alignItems: 'center', justifyContent: 'center' },
  prioritySpacing: { marginRight: 8 },
  priorityButtonActive: { backgroundColor: COLORS.greenSoft, borderColor: COLORS.teal },
  priorityText: { color: COLORS.muted, fontWeight: '800', fontSize: 12 },
  priorityTextActive: { color: COLORS.teal },
  submitButton: { minHeight: 49, borderRadius: 11, backgroundColor: COLORS.teal, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.65 },
  submitText: { marginLeft: 8, color: COLORS.white, fontSize: 14, fontWeight: '900' },
  emptyBox: { minHeight: 110, alignItems: 'center', justifyContent: 'center' },
  emptyText: { marginTop: 8, color: COLORS.muted, fontSize: 13, fontWeight: '700' },
  issueRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  issueBorder: { borderBottomWidth: 1, borderBottomColor: COLORS.line },
  issueIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  issueInfo: { flex: 1 },
  issueTitle: { color: COLORS.navy, fontSize: 13, fontWeight: '900' },
  issueMeta: { marginTop: 3, color: COLORS.muted, fontSize: 11.5, fontWeight: '700' },
  statusPill: { paddingHorizontal: 9, paddingVertical: 6, borderRadius: 999, marginLeft: 8 },
  statusText: { fontSize: 10.5, fontWeight: '900' },
});
