import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  COLORS,
  OperationsShell,
  PageTitle,
  SHADOW,
} from './OperationsShared';

const CAMPAIGN_EXTRA_DETAILS = {};

export default function OperationsCampaignDetailsScreen({ navigation, route }) {
  const campaign = route?.params?.campaign || {
    name: 'Campaign Name',
    desc: 'Description',
    leads: '0',
    icon: 'megaphone-outline',
    bg: COLORS.track,
    color: COLORS.navy,
  };

  const details = CAMPAIGN_EXTRA_DETAILS[campaign.name] || {
    platform: campaign.platform || 'Not available',
    duration: campaign.duration || 'Not available',
    budget: campaign.budget || 'Not available',
    leads: campaign.leads || '0',
    roi: campaign.roi || 'Not available',
    conversionRate: campaign.conversionRate || '0%',
    objective: campaign.objective || campaign.desc || 'No backend campaign details available.',
    targetAudience: campaign.targetAudience || 'Not available',
    topKeywords: Array.isArray(campaign.topKeywords) ? campaign.topKeywords : [],
    timeline: Array.isArray(campaign.timeline) ? campaign.timeline : [],
  };

  return (
    <OperationsShell navigation={navigation} active="Systems" hideProfile={true} showBack={true}>
      <PageTitle
        title={campaign.name}
        subtitle="Analytic breakdown of marketing campaign performance."
      />

      <ScrollView style={localStyles.scroll} showsVerticalScrollIndicator={false}>
        {/* Header Card */}
        <View style={localStyles.headerCard}>
          <View style={[localStyles.iconWrap, { backgroundColor: campaign.bg }]}>
            <Ionicons name={campaign.icon} size={28} color={campaign.color} />
          </View>
          <View style={localStyles.headerMeta}>
            <Text style={localStyles.title}>{campaign.name}</Text>
            <Text style={localStyles.subtitle}>{details.platform}</Text>
          </View>
          <View style={localStyles.growthBadge}>
            <Ionicons name="trending-up-outline" size={14} color={COLORS.green} />
            <Text style={localStyles.growthText}>ROI: {details.roi}</Text>
          </View>
        </View>

        {/* Stats Grid */}
        <View style={localStyles.statsRow}>
          <View style={localStyles.statBox}>
            <Text style={localStyles.statValue}>{details.leads}</Text>
            <Text style={localStyles.statLabel}>Total Leads</Text>
          </View>
          <View style={localStyles.statBox}>
            <Text style={localStyles.statValue}>{details.budget}</Text>
            <Text style={localStyles.statLabel}>Budget Allocated</Text>
          </View>
          <View style={localStyles.statBox}>
            <Text style={[localStyles.statValue, { color: COLORS.green }]}>{details.conversionRate}</Text>
            <Text style={localStyles.statLabel}>Conv. Rate</Text>
          </View>
        </View>

        {/* Overview */}
        <Text style={localStyles.sectionTitle}>Campaign Metadata</Text>
        <View style={localStyles.infoCard}>
          <InfoRow label="Objective" value={details.objective} />
          <InfoRow label="Run Duration" value={details.duration} />
          <InfoRow label="Target Audience" value={details.targetAudience} />
          
          <View style={localStyles.tagsContainer}>
            <Text style={localStyles.tagsLabel}>Top Keywords / Tactics</Text>
            <View style={localStyles.tagsRow}>
              {details.topKeywords.map((tag, idx) => (
                <View key={idx} style={localStyles.tagPill}>
                  <Text style={localStyles.tagText}>{tag}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* Timeline Log */}
        <Text style={localStyles.sectionTitle}>Recent Campaign Updates</Text>
        <View style={localStyles.historyCard}>
          {details.timeline.map((item, idx) => (
            <View key={idx} style={localStyles.historyItem}>
              <View style={localStyles.historyDot} />
              {idx !== details.timeline.length - 1 && <View style={localStyles.historyLine} />}
              <View style={localStyles.historyContent}>
                <Text style={localStyles.historyAction}>{item.action}</Text>
                <Text style={localStyles.historyTime}>{item.time}</Text>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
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
  scroll: {
    flex: 1,
    marginTop: 10,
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
  growthBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.greenSoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  growthText: {
    fontSize: 11,
    color: COLORS.green,
    fontWeight: '800',
    marginLeft: 4,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  statBox: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginHorizontal: 4,
    ...SHADOW,
  },
  statValue: {
    fontSize: 16,
    fontWeight: '900',
    color: COLORS.navy,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.muted,
    marginTop: 4,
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
    textAlign: 'right',
    maxWidth: '60%',
  },
  tagsContainer: {
    marginTop: 12,
  },
  tagsLabel: {
    fontSize: 12,
    color: COLORS.text,
    fontWeight: '600',
    marginBottom: 8,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  tagPill: {
    backgroundColor: '#E7F7F6',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginRight: 6,
    marginBottom: 6,
  },
  tagText: {
    color: '#079B78',
    fontSize: 11.5,
    fontWeight: '600',
  },
  historyCard: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 16,
    marginBottom: 40,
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
