import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  COLORS,
  OperationsShell,
  PageTitle,
  SHADOW,
} from './OperationsShared';

const FOLLOWUP_DETAILS = {};

export default function OperationsCFDetailsScreen({ navigation, route }) {
  const item = route?.params?.item || {
    client: 'Client Name',
    desc: 'Description',
    time: 'Recently',
    icon: 'business-outline',
    bg: COLORS.track,
    color: COLORS.navy,
  };

  const details = FOLLOWUP_DETAILS[item.client] || {
    client: item.client || item.name || 'No client selected',
    contactPerson: item.contactPerson || item.contactName || 'Not available',
    designation: item.designation || 'Not available',
    phone: item.phone || 'Not available',
    email: item.email || 'Not available',
    project: item.project || item.projectName || 'Not available',
    status: item.status || 'Pending',
    statusColor: item.statusColor || COLORS.text,
    statusBg: item.statusBg || COLORS.track,
    desc: item.desc || item.description || 'No backend follow-up details available.',
    updates: Array.isArray(item.updates) ? item.updates : [],
  };

  return (
    <OperationsShell navigation={navigation} active="Systems" hideProfile={true} showBack={true}>
      <PageTitle
        title="Follow-up Details"
        subtitle="Review client communications and progression logs."
      />

      <View style={localStyles.container}>
        {/* Header Card */}
        <View style={localStyles.headerCard}>
          <View style={[localStyles.iconWrap, { backgroundColor: item.bg }]}>
            <Ionicons name={item.icon} size={28} color={item.color} />
          </View>
          <View style={localStyles.headerMeta}>
            <Text style={localStyles.title}>{details.client}</Text>
            <Text style={localStyles.subtitle}>{details.project}</Text>
          </View>
          <View style={[localStyles.statusTag, { backgroundColor: details.statusBg }]}>
            <Text style={[localStyles.statusText, { color: details.statusColor }]}>{details.status}</Text>
          </View>
        </View>

        {/* Contact Info Card */}
        <Text style={localStyles.sectionTitle}>Client Metadata</Text>
        <View style={localStyles.infoCard}>
          <InfoRow label="Contact Person" value={details.contactPerson} />
          <InfoRow label="Designation" value={details.designation} />
          <InfoRow label="Phone Number" value={details.phone} />
          <InfoRow label="Email Address" value={details.email} />
          <View style={localStyles.notesContainer}>
            <Text style={localStyles.notesLabel}>Follow-up Notes</Text>
            <Text style={localStyles.notesText}>{details.desc}</Text>
          </View>
        </View>

        {/* Log Updates */}
        <Text style={localStyles.sectionTitle}>Recent Log Logs</Text>
        <View style={localStyles.historyCard}>
          {details.updates.map((update, idx) => (
            <View key={idx} style={localStyles.historyItem}>
              <View style={localStyles.historyDot} />
              {idx !== details.updates.length - 1 && <View style={localStyles.historyLine} />}
              <View style={localStyles.historyContent}>
                <Text style={localStyles.historyAction}>{update.action}</Text>
                <Text style={localStyles.historyTime}>{update.time}</Text>
              </View>
            </View>
          ))}
        </View>
      </View>
    </OperationsShell>
  );
}

function InfoRow({ label, value }) {
  return (
    <View style={localStyles.infoRow}>
      <Text style={localStyles.infoLabel}>{label}</Text>
      <Text style={localStyles.infoValue}>{value}</Text>
    </View>
  );
}

const localStyles = StyleSheet.create({
  container: {
    marginTop: 10,
    paddingBottom: 20,
  },
  headerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
    backgroundColor: COLORS.white,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.line,
    ...SHADOW,
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerMeta: {
    flex: 1,
    marginLeft: 14,
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.navy,
  },
  subtitle: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.muted,
    marginTop: 2,
  },
  statusTag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '800',
  },
  sectionTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: COLORS.navy,
    marginTop: 10,
    marginBottom: 12,
  },
  infoCard: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 16,
    marginBottom: 20,
    ...SHADOW,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.track,
  },
  infoLabel: {
    fontSize: 13,
    color: COLORS.text,
    fontWeight: '600',
  },
  infoValue: {
    fontSize: 13,
    color: COLORS.navy,
    fontWeight: '700',
  },
  notesContainer: {
    marginTop: 12,
  },
  notesLabel: {
    fontSize: 12,
    color: COLORS.text,
    fontWeight: '600',
    marginBottom: 6,
  },
  notesText: {
    fontSize: 13,
    color: COLORS.navy,
    lineHeight: 18,
    fontWeight: '500',
  },
  historyCard: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 16,
    ...SHADOW,
  },
  historyItem: {
    flexDirection: 'row',
    marginBottom: 16,
    position: 'relative',
  },
  historyDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.teal,
    marginTop: 4,
    zIndex: 2,
  },
  historyLine: {
    position: 'absolute',
    left: 4,
    top: 14,
    bottom: -16,
    width: 2,
    backgroundColor: COLORS.track,
    zIndex: 1,
  },
  historyContent: {
    marginLeft: 16,
    flex: 1,
  },
  historyAction: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.navy,
  },
  historyTime: {
    fontSize: 11.5,
    color: COLORS.muted,
    marginTop: 2,
    fontWeight: '600',
  },
});
