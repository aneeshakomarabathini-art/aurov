import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  COLORS,
  OperationsShell,
  PageTitle,
} from './OperationsShared';

const ACTIVITY_EXTRA_DETAILS = {};

export default function OperationsActivityDetailsScreen({ navigation, route }) {
  const activity = route?.params?.activity || {
    title: 'Activity Detail',
    desc: 'General update',
    status: 'Pending',
    statusColor: COLORS.orange,
    statusBg: COLORS.orangeSoft,
    icon: 'document-text-outline',
    iconColor: COLORS.navy,
    iconBg: COLORS.bg
  };

  const details = ACTIVITY_EXTRA_DETAILS[activity.title] || {
    updatedBy: activity.updatedBy || activity.createdBy || 'Not available',
    department: activity.department || 'Not available',
    date: activity.date || activity.time || activity.createdAt || 'Not available',
    category: activity.category || activity.type || 'Not available',
    description: activity.description || activity.desc || 'No backend activity details available.',
    actionItems: Array.isArray(activity.actionItems) ? activity.actionItems : [],
    history: Array.isArray(activity.history) ? activity.history : [],
  };

  return (
    <OperationsShell navigation={navigation} active="Dashboard" hideProfile={true} showBack={true}>
      <PageTitle 
        title="Activity Details"
        subtitle="Review recent operational activities and updates."
      />

      <View style={localStyles.container}>
        <View style={localStyles.headerCard}>
          <View style={[localStyles.iconWrap, { backgroundColor: activity.iconBg }]}>
            <Ionicons name={activity.icon} size={32} color={activity.iconColor} />
          </View>
          <View style={localStyles.headerMeta}>
            <Text style={localStyles.title}>{activity.title}</Text>
            <Text style={localStyles.subtitle}>{details.category}</Text>
          </View>
          <View style={[localStyles.statusPill, { backgroundColor: activity.statusBg }]}>
            <Text style={[localStyles.statusText, { color: activity.statusColor }]}>{activity.status}</Text>
          </View>
        </View>

        <Text style={localStyles.sectionTitle}>Activity Information</Text>
        <View style={localStyles.infoList}>
          <InfoRow label="Updated By" value={details.updatedBy} />
          <InfoRow label="Department" value={details.department} />
          <InfoRow label="Date & Time" value={details.date} />
          
          <View style={localStyles.descWrap}>
            <Text style={localStyles.descLabel}>Description</Text>
            <Text style={localStyles.descText}>{details.description}</Text>
          </View>
        </View>

        <Text style={localStyles.sectionTitle}>Action Items</Text>
        <View style={localStyles.actionList}>
          {details.actionItems.map((item, idx) => (
            <View key={idx} style={[localStyles.actionItem, idx === details.actionItems.length - 1 && { borderBottomWidth: 0 }]}>
              <Ionicons name="checkmark-circle-outline" size={20} color={COLORS.teal} />
              <Text style={localStyles.actionText}>{item}</Text>
            </View>
          ))}
        </View>

        <Text style={localStyles.sectionTitle}>Activity History</Text>
        <View style={localStyles.historyList}>
          {details.history.map((hist, idx) => (
            <View key={idx} style={localStyles.historyItem}>
              <View style={localStyles.historyDot} />
              {idx !== details.history.length - 1 && <View style={localStyles.historyLine} />}
              <View style={localStyles.historyContent}>
                <Text style={localStyles.historyAction}>{hist.action}</Text>
                <Text style={localStyles.historyTime}>{hist.time}</Text>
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
    marginBottom: 24,
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5E8EF',
  },
  iconWrap: {
    width: 54,
    height: 54,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerMeta: {
    flex: 1,
    marginLeft: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: '#051945',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6A768F',
  },
  statusPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    marginLeft: 10,
  },
  statusText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#051945',
    marginTop: 10,
    marginBottom: 12,
  },
  infoList: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E8EF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F3F8',
  },
  infoLabel: {
    fontSize: 14,
    color: '#6A768F',
    fontWeight: '600',
  },
  infoValue: {
    fontSize: 14,
    color: '#051945',
    fontWeight: '700',
  },
  descWrap: {
    marginTop: 12,
    paddingTop: 12,
  },
  descLabel: {
    fontSize: 14,
    color: '#6A768F',
    fontWeight: '600',
    marginBottom: 6,
  },
  descText: {
    fontSize: 14,
    color: '#051945',
    lineHeight: 20,
  },
  actionList: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E8EF',
    borderRadius: 12,
    paddingHorizontal: 16,
    marginBottom: 20,
  },
  actionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E8EF',
  },
  actionText: {
    flex: 1,
    fontSize: 14,
    color: '#051945',
    fontWeight: '600',
    marginLeft: 12,
  },
  historyList: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E8EF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 30,
  },
  historyItem: {
    flexDirection: 'row',
    marginBottom: 16,
    position: 'relative',
  },
  historyDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#0BA16D',
    marginTop: 4,
    zIndex: 2,
  },
  historyLine: {
    position: 'absolute',
    left: 5,
    top: 16,
    bottom: -16,
    width: 2,
    backgroundColor: '#E7F8EE',
    zIndex: 1,
  },
  historyContent: {
    marginLeft: 16,
    flex: 1,
  },
  historyAction: {
    fontSize: 14,
    fontWeight: '700',
    color: '#051945',
  },
  historyTime: {
    fontSize: 12,
    color: '#6A768F',
    marginTop: 4,
  },
});
