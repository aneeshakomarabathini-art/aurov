import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  COLORS,
  OperationsShell,
  PageTitle,
  SHADOW,
} from './OperationsShared';

const TEAM_DETAILS_DATA = {};

export default function OperationsTeamDetailsScreen({ navigation, route }) {
  const team = route?.params?.team || {
    name: 'No team selected',
    count: '0 Leads',
    growth: '0%',
    icon: 'people-outline',
    iconColor: '#1A79C6',
    iconBg: '#E6F1FA',
  };

  const details = TEAM_DETAILS_DATA[team.name] || {
    manager: team.manager || 'Not assigned',
    avatar: team.avatar || '',
    target: team.target || 'Not available',
    achieved: team.achieved || 'Not available',
    conversionRate: team.conversionRate || '0%',
    members: Array.isArray(team.members) ? team.members : [],
  };

  const pct = parseFloat(details.achieved) && parseFloat(details.target)
    ? Math.round((parseFloat(details.achieved.replace(/[^0-9.]/g, '')) / parseFloat(details.target.replace(/[^0-9.]/g, ''))) * 100)
    : 0;

  return (
    <OperationsShell navigation={navigation} active="Systems" hideProfile={true} showBack={true}>
      <PageTitle
        title={`${team.name} Performance`}
        subtitle="Detailed metrics and team breakdown."
      />

      <View style={localStyles.container}>
        {/* Manager Card */}
        <View style={localStyles.headerCard}>
          {details.avatar ? (<Image source={{ uri: details.avatar || 'https://placehold.co/160x160/EAF8F7/082B5F/png?text=AR'  }} style={localStyles.managerAvatar} />) : (<View style={localStyles.managerAvatarPlaceholder}><Ionicons name="person-outline" size={28} color={COLORS.muted} /></View>)}
          <View style={localStyles.headerMeta}>
            <Text style={localStyles.managerName}>{details.manager}</Text>
            <Text style={localStyles.managerTitle}>Zone Manager</Text>
          </View>
          <View style={localStyles.growthBadge}>
            <Ionicons name="trending-up-outline" size={14} color={COLORS.green} />
            <Text style={localStyles.growthText}>{team.growth} Growth</Text>
          </View>
        </View>

        {/* Stats Row */}
        <View style={localStyles.statsRow}>
          <View style={localStyles.statBox}>
            <Text style={localStyles.statValue}>{team.count.split(' ')[0]}</Text>
            <Text style={localStyles.statLabel}>Total Leads</Text>
          </View>
          <View style={localStyles.statBox}>
            <Text style={localStyles.statValue}>{details.conversionRate}</Text>
            <Text style={localStyles.statLabel}>Conv. Rate</Text>
          </View>
          <View style={localStyles.statBox}>
            <Text style={[localStyles.statValue, { color: COLORS.green }]}>{details.achieved}</Text>
            <Text style={localStyles.statLabel}>Achieved</Text>
          </View>
        </View>

        {/* Target Completion Progress */}
        <Text style={localStyles.sectionTitle}>Target Progress</Text>
        <View style={localStyles.progressCard}>
          <View style={localStyles.progressMeta}>
            <Text style={localStyles.progressLabel}>Sales Target Completion</Text>
            <Text style={localStyles.progressValue}>{pct}%</Text>
          </View>
          <View style={localStyles.progressTrack}>
            <View style={[localStyles.progressFill, { width: `${pct}%` }]} />
          </View>
          <View style={localStyles.progressFooter}>
            <Text style={localStyles.progressMuted}>Target: {details.target}</Text>
            <Text style={localStyles.progressMuted}>Achieved: {details.achieved}</Text>
          </View>
        </View>

        {/* Team Members List */}
        <Text style={localStyles.sectionTitle}>Team Members ({details.members.length})</Text>
        <View style={localStyles.memberListCard}>
          {details.members.map((member, idx) => (
            <View
              key={idx}
              style={[
                localStyles.memberItem,
                idx !== details.members.length - 1 && localStyles.memberDivider,
              ]}
            >
              <View style={localStyles.memberIconWrap}>
                <Ionicons name="person-outline" size={18} color={COLORS.navy} />
              </View>
              <View style={localStyles.memberInfo}>
                <Text style={localStyles.memberName}>{member.name}</Text>
                <Text style={localStyles.memberRole}>{member.role}</Text>
              </View>
              <View style={localStyles.memberMetrics}>
                <Text style={localStyles.memberLeads}>{member.leads} Leads</Text>
                <Text style={localStyles.memberConvs}>{member.conversions} Convs</Text>
              </View>
            </View>
          ))}
        </View>
      </View>
    </OperationsShell>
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
  managerAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
  },
  managerAvatarPlaceholder: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: COLORS.track,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerMeta: {
    flex: 1,
    marginLeft: 14,
  },
  managerName: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.navy,
  },
  managerTitle: {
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
  progressCard: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 16,
    marginBottom: 20,
    ...SHADOW,
  },
  progressMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  progressLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.navy,
  },
  progressValue: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.navy,
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.track,
    overflow: 'hidden',
    marginBottom: 10,
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: COLORS.teal,
  },
  progressFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  progressMuted: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.muted,
  },
  memberListCard: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingHorizontal: 16,
    ...SHADOW,
  },
  memberItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
  },
  memberDivider: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.track,
  },
  memberIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.track,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberInfo: {
    flex: 1,
    marginLeft: 12,
  },
  memberName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.navy,
  },
  memberRole: {
    fontSize: 11.5,
    color: COLORS.muted,
    marginTop: 2,
    fontWeight: '500',
  },
  memberMetrics: {
    alignItems: 'flex-end',
  },
  memberLeads: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.navy,
  },
  memberConvs: {
    fontSize: 11,
    color: COLORS.muted,
    marginTop: 2,
    fontWeight: '600',
  },
});
