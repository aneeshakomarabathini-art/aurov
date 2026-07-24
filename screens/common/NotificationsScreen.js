import React, { useCallback } from 'react';
import { SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useApp } from '../../context/AppContext';

const COLORS = { navy: '#082B5F', teal: '#078F83', bg: '#F7FAFC', white: '#FFFFFF', line: '#E5EAF1', muted: '#667085', red: '#D92D20' };

export default function NotificationsScreen({ navigation }) {
  const app = useApp();
  useFocusEffect(useCallback(() => { app.refreshFromBackend().catch(() => null); }, [app.currentUser?.id, app.currentUser?.email, app.currentRole]));
  const scopedRows = app.getNotifications?.() || [];
  const rows = [...scopedRows].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

  const open = async item => {
    await app.markNotificationRead(item.notificationId || item.id);
    const route = item.route;
    const referenceId = item.referenceId || item.relatedId || '';
    const referenceType = String(item.referenceType || item.relatedType || '').toUpperCase();

    if (referenceType === 'HR_SUPPORT_TICKET' || String(item.type || '').toUpperCase() === 'SUPPORT') {
      const role = String(app.currentRole || app.auth?.user?.role || app.auth?.role || '').toUpperCase();
      navigation.navigate('HRSupportTicket', {
        issueId: referenceId,
        mode: role.includes('HR') ? 'hr' : 'reporter',
        notification: item,
      });
      return;
    }

    if (route === 'OperationAllBooking') {
      navigation.navigate('OperationAllBooking', { notification: item, openUploadBookingId: referenceId });
      return;
    }

    if (route === 'BookingDocumentsScreen' || referenceType === 'BOOKING_DOCUMENT') {
      const document = (app.documents || []).find(row => String(row.documentId || row.id) === String(referenceId));
      const bookingId = document?.bookingId || (app.documentRequests || []).find(row => String(row.requestId || row.id) === String(referenceId))?.bookingId;
      const booking = (app.bookings || []).find(row => String(row.bookingId || row.id) === String(bookingId || ''));
      if (booking) {
        navigation.navigate('BookingDocumentsScreen', { booking });
        return;
      }
      navigation.navigate('MyBookings');
      return;
    }

    if (route && navigation?.getState?.().routeNames?.includes?.(route)) {
      navigation.navigate(route, { notification: item, referenceId });
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.back} onPress={() => navigation.goBack()}><Ionicons name="arrow-back" size={23} color={COLORS.navy} /></TouchableOpacity>
        <View style={{ flex: 1 }}><Text style={styles.title}>Notifications</Text><Text style={styles.subtitle}>Backend workflow updates for your account</Text></View>
        {rows.some(item => !item.read) ? <TouchableOpacity onPress={() => app.markAllNotificationsRead()}><Text style={styles.readAll}>Read all</Text></TouchableOpacity> : null}
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {rows.length === 0 ? (
          <View style={styles.empty}><Ionicons name="notifications-off-outline" size={42} color={COLORS.muted} /><Text style={styles.emptyTitle}>No notifications yet</Text><Text style={styles.emptyText}>Booking, payment, document, leave, issue, and work updates will appear here.</Text></View>
        ) : rows.map(item => (
          <TouchableOpacity key={item.notificationId || item.id} style={[styles.card, !item.read && styles.unread]} onPress={() => open(item)} activeOpacity={0.82}>
            <View style={styles.icon}><Ionicons name={item.type === 'PAYMENT' ? 'wallet-outline' : item.type === 'DOCUMENT' ? 'document-text-outline' : item.type === 'LEAVE' ? 'calendar-outline' : 'notifications-outline'} size={21} color={COLORS.teal} /></View>
            <View style={{ flex: 1 }}><Text style={styles.cardTitle}>{item.title || 'Notification'}</Text><Text style={styles.message}>{item.message || item.body || ''}</Text><Text style={styles.date}>{formatDate(item.createdAt)}</Text></View>
            {!item.read ? <View style={styles.dot} /> : null}
          </TouchableOpacity>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

function formatDate(value) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  header: { minHeight: 72, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.white, borderBottomWidth: 1, borderBottomColor: COLORS.line },
  back: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginRight: 9 },
  title: { color: COLORS.navy, fontSize: 21, fontWeight: '900' }, subtitle: { color: COLORS.muted, fontSize: 11.5, marginTop: 2 },
  readAll: { color: COLORS.teal, fontSize: 12, fontWeight: '900', padding: 8 },
  content: { padding: 14, paddingBottom: 40 },
  card: { backgroundColor: COLORS.white, borderRadius: 14, borderWidth: 1, borderColor: COLORS.line, padding: 14, marginBottom: 11, flexDirection: 'row', alignItems: 'flex-start' },
  unread: { borderColor: '#A7D9D3', backgroundColor: '#F3FCFA' }, icon: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#E5F7F4', alignItems: 'center', justifyContent: 'center', marginRight: 11 },
  cardTitle: { color: COLORS.navy, fontSize: 14, fontWeight: '900' }, message: { color: '#3C4A60', fontSize: 12.5, lineHeight: 18, marginTop: 4 }, date: { color: COLORS.muted, fontSize: 10.5, marginTop: 7 }, dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: COLORS.red, marginLeft: 8, marginTop: 4 },
  empty: { minHeight: 360, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 30 }, emptyTitle: { color: COLORS.navy, fontSize: 18, fontWeight: '900', marginTop: 12 }, emptyText: { color: COLORS.muted, fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 7 },
});
