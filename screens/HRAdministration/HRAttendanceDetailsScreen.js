import React, { useState } from 'react';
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
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import HRBottomNavigation from '../../navigation/HRBottomNavigation';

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

const DEFAULT_CORRECTION = {
  id: '',
  name: 'No correction selected',
  empId: 'Not available',
  role: 'Not available',
  department: 'Not available',
  date: 'Not available',
  originalCheckIn: 'Not available',
  originalCheckOut: 'Not available',
  requestedCheckIn: 'Not available',
  requestedCheckOut: 'Not available',
  reason: 'No backend correction details available.',
  attachment: 'Not available',
  status: 'Pending',
  initials: '--',
};

export default function HRAttendanceDetailsScreen({ navigation, route }) {
  const { width, height } = useWindowDimensions();
  const isSmallMobile = width <= 390;

  const correction = route?.params?.correction || DEFAULT_CORRECTION;

  const [note, setNote] = useState('');
  const [status, setStatus] = useState(correction.status || 'Pending');

  const approve = () => {
    setStatus('Approved');
  };

  const reject = () => {
    setStatus('Rejected');
  };

  const meta = getStatusMeta(status);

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

          <Text style={styles.title}>Attendance Correction</Text>
          <Text style={styles.subtitle}>Review employee correction request.</Text>

          <View style={styles.employeeCard}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{correction.initials}</Text>
            </View>

            <View style={styles.employeeInfo}>
              <Text style={styles.employeeName}>{correction.name}</Text>
              <Text style={styles.employeeSub}>
                {correction.empId} | {correction.role}
              </Text>
            </View>

            <View style={[styles.statusPill, { backgroundColor: meta.bg }]}>
              <Text style={[styles.statusText, { color: meta.color }]}>
                {status}
              </Text>
            </View>
          </View>

          <Text style={styles.sectionTitle}>Original Attendance</Text>

          <View style={styles.infoCard}>
            <InfoRow label="Date" value={correction.date} />
            <InfoRow label="Check-in" value={correction.originalCheckIn} />
            <InfoRow label="Check-out" value={correction.originalCheckOut} />
          </View>

          <Text style={styles.sectionTitle}>Requested Correction</Text>

          <View style={styles.infoCard}>
            <InfoRow label="Check-in" value={correction.requestedCheckIn} />
            <InfoRow label="Check-out" value={correction.requestedCheckOut} />

            <View style={styles.fullInfoRow}>
              <Text style={styles.infoLabel}>Reason</Text>
              <Text style={styles.reasonText}>{correction.reason}</Text>
            </View>

            <View style={styles.attachmentRow}>
              <View style={styles.attachmentLeft}>
                <Ionicons name="attach-outline" size={18} color={COLORS.teal} />
                <Text style={styles.attachmentText}>{correction.attachment}</Text>
              </View>

              <TouchableOpacity activeOpacity={0.85}>
                <Ionicons name="download-outline" size={20} color={COLORS.navy} />
              </TouchableOpacity>
            </View>
          </View>

          <Text style={styles.sectionTitle}>HR Action</Text>

          <View style={styles.noteCard}>
            <Text style={styles.inputLabel}>
              Remarks {status === 'Rejected' ? <Text style={{ color: COLORS.red }}>*</Text> : null}
            </Text>

            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder="Enter remarks"
              placeholderTextColor={COLORS.muted}
              multiline
              style={styles.noteInput}
            />
          </View>

          <View style={styles.actionRow}>
            <TouchableOpacity
              activeOpacity={0.9}
              style={[
                styles.approveBtn,
                status === 'Approved' && styles.disabledBtn,
              ]}
              onPress={approve}
              disabled={status === 'Approved'}
            >
              <Text style={styles.actionBtnText}>Approve</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.9}
              style={[
                styles.rejectBtn,
                status === 'Rejected' && styles.disabledBtn,
              ]}
              onPress={reject}
              disabled={status === 'Rejected'}
            >
              <Text style={styles.actionBtnText}>Reject</Text>
            </TouchableOpacity>
          </View>

          {status !== 'Pending' ? (
            <View style={[styles.resultCard, { borderColor: meta.color }]}>
              <Ionicons
                name={status === 'Approved' ? 'checkmark-circle-outline' : 'close-circle-outline'}
                size={20}
                color={meta.color}
              />

              <Text style={[styles.resultText, { color: meta.color }]}>
                Attendance correction {status.toLowerCase()} successfully.
              </Text>
            </View>
          ) : null}

          <View style={styles.restrictedCard}>
            <Ionicons name="lock-closed-outline" size={18} color={COLORS.red} />
            <Text style={styles.restrictedText}>
              HR can approve attendance correction only. Salary, customer data,
              sales pipeline and financial reports are hidden.
            </Text>
          </View>

          <View style={{ height: 100 }} />
        </ScrollView>

        <HRBottomNavigation navigation={navigation} active="Attendance" />
      </View>
    </SafeAreaView>
  );
}

function InfoRow({ label, value }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

function getStatusMeta(status) {
  if (status === 'Approved') {
    return { color: COLORS.green, bg: COLORS.greenSoft };
  }

  if (status === 'Rejected') {
    return { color: COLORS.red, bg: COLORS.redSoft };
  }

  return { color: COLORS.orange, bg: COLORS.orangeSoft };
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },

  page: {
    flex: 1,
    backgroundColor: COLORS.bg,
    overflow: 'hidden',
  },

  scroll: { flex: 1 },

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

  employeeCard: {
    marginTop: 15,
    backgroundColor: COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    ...CARD_SHADOW,
  },

  avatar: {
    width: 42,
    height: 42,
    borderRadius: 15,
    backgroundColor: COLORS.tealSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  avatarText: {
    color: COLORS.teal,
    fontSize: 13,
    fontWeight: '900',
  },

  employeeInfo: {
    flex: 1,
  },

  employeeName: {
    color: COLORS.navy,
    fontSize: 13.5,
    fontWeight: '900',
  },

  employeeSub: {
    marginTop: 4,
    color: COLORS.text,
    fontSize: 10.8,
    fontWeight: '700',
  },

  statusPill: {
    minHeight: 25,
    borderRadius: 13,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },

  statusText: {
    fontSize: 10,
    fontWeight: '900',
  },

  sectionTitle: {
    marginTop: 16,
    marginBottom: 9,
    color: COLORS.navy,
    fontSize: 14.5,
    fontWeight: '900',
  },

  infoCard: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 13,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    ...CARD_SHADOW,
  },

  infoRow: {
    width: '31.5%',
  },

  fullInfoRow: {
    width: '100%',
    marginTop: 13,
  },

  infoLabel: {
    color: COLORS.muted,
    fontSize: 10.5,
    fontWeight: '800',
  },

  infoValue: {
    marginTop: 5,
    color: COLORS.navy,
    fontSize: 12,
    fontWeight: '900',
  },

  reasonText: {
    marginTop: 6,
    color: COLORS.text,
    fontSize: 11.6,
    lineHeight: 17,
    fontWeight: '700',
  },

  attachmentRow: {
    marginTop: 13,
    width: '100%',
    minHeight: 42,
    borderRadius: 12,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  attachmentLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 8,
  },

  attachmentText: {
    flex: 1,
    marginLeft: 7,
    color: COLORS.navy,
    fontSize: 11,
    fontWeight: '800',
  },

  noteCard: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 13,
    ...CARD_SHADOW,
  },

  inputLabel: {
    color: COLORS.navy,
    fontSize: 11.5,
    fontWeight: '900',
    marginBottom: 8,
  },

  noteInput: {
    minHeight: 78,
    borderRadius: 12,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingHorizontal: 12,
    paddingTop: 11,
    color: COLORS.text,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '700',
    textAlignVertical: 'top',
  },

  actionRow: {
    marginTop: 13,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },

  approveBtn: {
    width: '48%',
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.teal,
    alignItems: 'center',
    justifyContent: 'center',
    ...CARD_SHADOW,
  },

  rejectBtn: {
    width: '48%',
    height: 44,
    borderRadius: 12,
    backgroundColor: '#E91E3A',
    alignItems: 'center',
    justifyContent: 'center',
    ...CARD_SHADOW,
  },

  disabledBtn: {
    opacity: 0.55,
  },

  actionBtnText: {
    color: COLORS.white,
    fontSize: 12.5,
    fontWeight: '900',
  },

  resultCard: {
    marginTop: 13,
    backgroundColor: COLORS.white,
    borderRadius: 15,
    borderWidth: 1,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    ...CARD_SHADOW,
  },

  resultText: {
    marginLeft: 8,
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