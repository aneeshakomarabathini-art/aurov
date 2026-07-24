import React, { useCallback, useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../../context/AppContext';
import { ManagerShell, COLORS } from './MarketingManagerShared';

export default function MarketingManagerNotificationsScreen({ navigation }) {
  const app = useApp();

  useFocusEffect(
    useCallback(() => {
      app.refreshFromBackend?.().catch(() => null);
    }, [app.currentUser?.id, app.currentUser?.email, app.currentRole])
  );

  const notifications = useMemo(() => {
    const rows = app.getNotifications?.() || [];
    return [...rows].sort(
      (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
    );
  }, [app.notifications, app.currentUser?.id, app.currentUser?.email, app.currentRole]);

  const unreadCount = notifications.filter(item => item.read !== true).length;

  async function markAllRead() {
    await app.markAllNotificationsRead?.();
  }

  async function openNotification(item) {
    const id = item.notificationId || item.id;
    await app.markNotificationRead?.(id);
    if (item.route && navigation?.getState?.().routeNames?.includes?.(item.route)) {
      navigation.navigate(item.route, {
        notification: item,
        notificationId: id,
        referenceId: item.referenceId || item.relatedId || '',
        relatedId: item.referenceId || item.relatedId || '',
        relatedType: item.referenceType || item.relatedType || '',
      });
    }
  }

  return (
    <ManagerShell navigation={navigation} active="More" hideBack>
      <View style={styles.topHeader}>
        <TouchableOpacity style={styles.backBtn} activeOpacity={0.85} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color={COLORS.navy} />
        </TouchableOpacity>

        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Notifications</Text>
          <Text style={styles.headerSub}>{unreadCount} unread alerts</Text>
        </View>

        <TouchableOpacity activeOpacity={0.85} style={styles.readBtn} onPress={markAllRead} disabled={unreadCount === 0}>
          <Text style={styles.readBtnText}>Read All</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.summaryCard}>
        <View style={styles.summaryIcon}>
          <Ionicons name="notifications-outline" size={26} color={COLORS.teal} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.summaryTitle}>Marketing Alerts</Text>
          <Text style={styles.summaryText}>Only Marketing Manager updates assigned to this account appear here.</Text>
        </View>
      </View>

      {notifications.length === 0 ? (
        <View style={{ alignItems: 'center', paddingVertical: 50 }}>
          <Ionicons name="notifications-off-outline" size={36} color={COLORS.muted} />
          <Text style={[styles.notificationTitle, { marginTop: 12 }]}>No notifications yet</Text>
          <Text style={[styles.notificationMessage, { textAlign: 'center', marginTop: 6 }]}>
            Only updates addressed to your signed-in role will appear here.
          </Text>
        </View>
      ) : notifications.map(item => (
        <TouchableOpacity
          key={item.notificationId || item.id}
          activeOpacity={0.85}
          style={styles.notificationCard}
          onPress={() => openNotification(item)}
        >
          <View style={[styles.iconCircle, item.read !== true && styles.iconCircleActive]}>
            <Ionicons
              name={item.type === 'PAYMENT' ? 'wallet-outline' : item.type === 'DOCUMENT' ? 'document-text-outline' : item.type === 'LEAVE' ? 'calendar-outline' : 'notifications-outline'}
              size={21}
              color={item.read !== true ? COLORS.teal : COLORS.muted}
            />
          </View>
          <View style={{ flex: 1 }}>
            <View style={styles.titleRow}>
              <Text style={styles.notificationTitle}>{item.title || 'Notification'}</Text>
              {item.read !== true ? <View style={styles.unreadDot} /> : null}
            </View>
            <Text style={styles.notificationMessage}>{item.message || item.body || ''}</Text>
            <Text style={styles.notificationTime}>
              {item.createdAt ? new Date(item.createdAt).toLocaleString('en-IN') : 'Just now'}
            </Text>
          </View>
        </TouchableOpacity>
      ))}
    </ManagerShell>
  );
}

const styles = StyleSheet.create({
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 14,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  headerTextWrap: {
    flex: 1,
  },
  headerTitle: {
    color: COLORS.navy,
    fontSize: 22,
    fontWeight: '900',
  },
  headerSub: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
  },
  readBtn: {
    backgroundColor: '#EAF9F8',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 14,
  },
  readBtnDisabled: {
    backgroundColor: '#F2F5F9',
  },
  readBtnText: {
    color: COLORS.teal,
    fontSize: 11,
    fontWeight: '900',
  },
  readBtnTextDisabled: {
    color: COLORS.muted,
  },
  summaryCard: {
    backgroundColor: '#EAF9F8',
    borderRadius: 22,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#CDEFEA',
  },
  summaryIcon: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 13,
  },
  summaryTextWrap: {
    flex: 1,
  },
  summaryTitle: {
    color: COLORS.navy,
    fontSize: 16,
    fontWeight: '900',
  },
  summaryText: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 3,
    lineHeight: 18,
  },
  notificationCard: {
    backgroundColor: COLORS.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 14,
    flexDirection: 'row',
    marginBottom: 12,
  },
  notificationCardUnread: {
    borderColor: '#CDEFEA',
    backgroundColor: '#FFFFFF',
  },
  iconCircle: {
    width: 43,
    height: 43,
    borderRadius: 22,
    backgroundColor: '#F2F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  iconCircleActive: {
    backgroundColor: '#EAF9F8',
  },
  notificationTextWrap: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  notificationTitle: {
    flex: 1,
    color: COLORS.navy,
    fontSize: 14.5,
    fontWeight: '900',
  },
  unreadDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: COLORS.teal,
    marginLeft: 8,
  },
  notificationMessage: {
    color: COLORS.muted,
    fontSize: 12.5,
    fontWeight: '700',
    marginTop: 4,
    lineHeight: 18,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 7,
  },
  notificationTime: {
    flex: 1,
    color: '#9AA6B8',
    fontSize: 11,
    fontWeight: '700',
  },
  categoryText: {
    color: COLORS.teal,
    fontSize: 10.5,
    fontWeight: '900',
    backgroundColor: '#EAF9F8',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: 'hidden',
  },
  emptyCard: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 22,
    alignItems: 'center',
  },
  emptyIcon: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#F2F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    color: COLORS.navy,
    fontSize: 16,
    fontWeight: '900',
  },
  emptyText: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 5,
    lineHeight: 18,
  },
});