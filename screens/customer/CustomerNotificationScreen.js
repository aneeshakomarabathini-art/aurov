

import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Image,
  StatusBar,
  Dimensions,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import CustomerBottomNavigation from '../../navigation/CustomerBottomNavigation';
import { useApp } from '../../context/AppContext';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const isTinyPhone = SCREEN_WIDTH <= 340;
const isSmallPhone = SCREEN_WIDTH <= 375;

const COLORS = {
  primary: '#062D67',
  navy: '#062D67',
  teal: '#008D95',
  green: '#149846',
  orange: '#EF5A24',
  red: '#E92014',
  blue: '#0A4D8F',
  text: '#0A2A5E',
  muted: '#5D6B86',
  lightMuted: '#8792A8',
  border: '#E7ECF3',
  white: '#FFFFFF',
  bg: '#F7FAFF',
  card: '#FFFFFF',
  softBlue: '#EEF6FF',
  softGreen: '#E9F8ED',
  softTeal: '#EAF9F8',
  softOrange: '#FFF3EA',
  softRed: '#FFF1F1',
};

const LOGO = require('../../assets/images/homelogo.png');

const profileImage =
  'https://placehold.co/160x160/EAF8F7/082B5F/png?text=AR';

const TABS = ['All', 'Bookings', 'Documents', 'Payments', 'Updates'];

function notificationSection(item = {}) {
  const text = String(
    item.type || item.category || item.referenceType || item.relatedType || ''
  ).toUpperCase();
  if (text.includes('PAYMENT')) return 'Payments';
  if (text.includes('DOCUMENT')) return 'Documents';
  if (text.includes('BOOKING') || text.includes('VISIT') || text.includes('RESERVATION')) return 'Bookings';
  return 'Updates';
}

function decorateNotification(item = {}) {
  const category = notificationSection(item);
  const palette = category === 'Payments'
    ? { color: COLORS.orange, bg: COLORS.softOrange, icon: 'wallet-outline' }
    : category === 'Documents'
      ? { color: COLORS.teal, bg: COLORS.softTeal, icon: 'document-text-outline' }
      : category === 'Bookings'
        ? { color: COLORS.blue, bg: COLORS.softBlue, icon: 'business-outline' }
        : { color: COLORS.green, bg: COLORS.softGreen, icon: 'notifications-outline' };
  const createdAt = item.createdAt || item.updatedAt || new Date().toISOString();
  const date = new Date(createdAt);
  return {
    ...item,
    id: item.notificationId || item.id,
    notificationId: item.notificationId || item.id,
    category,
    relatedType: String(item.referenceType || item.relatedType || 'general').toLowerCase(),
    relatedId: item.referenceId || item.relatedId || '',
    time: Number.isNaN(date.getTime()) ? 'Just now' : date.toLocaleString('en-IN'),
    ...palette,
  };
}

export default function CustomerNotificationScreen({ navigation }) {
  const app = useApp();
  const [activeTab, setActiveTab] = useState('All');
  const [message, setMessage] = useState('');

  useFocusEffect(
    useCallback(() => {
      app.refreshFromBackend?.().catch(() => null);
    }, [app.currentUser?.id, app.currentUser?.email, app.currentRole])
  );

  const notifications = useMemo(() => {
    const rows = app.getNotifications?.() || [];
    return rows
      .map(decorateNotification)
      .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
  }, [app.notifications, app.currentUser?.id, app.currentUser?.email, app.currentRole]);

  const unreadCount = useMemo(
    () => notifications.filter(item => !item.read).length,
    [notifications]
  );

  const filteredNotifications = useMemo(() => {
    if (activeTab === 'All') return notifications;
    return notifications.filter(item => item.category === activeTab);
  }, [activeTab, notifications]);

  const showMessage = text => {
    setMessage(text);
    setTimeout(() => setMessage(''), 1700);
  };

  const goBack = () => {
    if (navigation?.canGoBack?.()) navigation.goBack();
    else navigation?.navigate?.('CustomerHome');
  };

  const markAllAsRead = async () => {
    if (unreadCount === 0) {
      showMessage('All notifications are already read');
      return;
    }
    const result = await app.markAllNotificationsRead?.();
    showMessage(result?.success === false ? result.message : 'All notifications marked as read');
  };

  const removeNotification = async id => {
    const result = await app.deleteNotification?.(id);
    showMessage(result?.success === false ? result.message : 'Notification removed');
  };

  const clearAllNotifications = async () => {
    if (notifications.length === 0) {
      showMessage('No notifications to clear');
      return;
    }
    for (const item of notifications) {
      await app.deleteNotification?.(item.notificationId || item.id);
    }
    showMessage('All notifications cleared');
  };

  const openNotification = async item => {
    await app.markNotificationRead?.(item.notificationId || item.id);
    navigation?.navigate?.('CustomerNotificationDetailScreen', {
      notificationId: item.notificationId || item.id,
      notification: { ...item, read: true },
    });
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />

      <View style={styles.screen}>
        <View pointerEvents="none" style={styles.topWatermark} />

        <View style={styles.header}>
          <TouchableOpacity activeOpacity={0.75} onPress={goBack} style={styles.backButton}>
            <Ionicons name="arrow-back" size={isTinyPhone ? 23 : 26} color={COLORS.teal} />
          </TouchableOpacity>

          <Image source={LOGO} style={styles.logo} resizeMode="contain" />

          <Image source={{ uri: profileImage || 'https://placehold.co/160x160/EAF8F7/082B5F/png?text=AR'  }} style={styles.headerAvatar} />
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          <View style={styles.titleRow}>
            <View style={styles.titleTextBox}>
              <Text style={styles.pageTitle}>Notifications</Text>
              <Text style={styles.pageSubtitle}>
                Stay updated with bookings, payments and document alerts.
              </Text>
            </View>

            <View style={styles.unreadBadge}>
              <Text style={styles.unreadNumber}>{unreadCount}</Text>
              <Text style={styles.unreadLabel}>Unread</Text>
            </View>
          </View>

          <View style={styles.summaryRow}>
            <SummaryCard
              icon="notifications"
              label="Total"
              value={notifications.length}
              color={COLORS.primary}
              bg={COLORS.softBlue}
            />

            <SummaryCard
              icon="mail-unread"
              label="Unread"
              value={unreadCount}
              color={COLORS.orange}
              bg={COLORS.softOrange}
            />

            <SummaryCard
              icon="checkmark-done"
              label="Read"
              value={notifications.length - unreadCount}
              color={COLORS.green}
              bg={COLORS.softGreen}
            />
          </View>

          <View style={styles.actionRow}>
            <TouchableOpacity activeOpacity={0.82} style={styles.topActionButton} onPress={markAllAsRead}>
              <Ionicons name="checkmark-done-outline" size={17} color={COLORS.teal} />
              <Text style={styles.topActionText}>Mark all read</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.82}
              style={[styles.topActionButton, styles.clearButton]}
              onPress={clearAllNotifications}
            >
              <Ionicons name="trash-outline" size={17} color={COLORS.red} />
              <Text style={[styles.topActionText, { color: COLORS.red }]}>Clear all</Text>
            </TouchableOpacity>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsContent}>
            {TABS.map(tab => {
              const selected = activeTab === tab;

              return (
                <TouchableOpacity
                  key={tab}
                  activeOpacity={0.82}
                  style={[styles.tabButton, selected && styles.activeTabButton]}
                  onPress={() => setActiveTab(tab)}
                >
                  <Text style={[styles.tabText, selected && styles.activeTabText]}>{tab}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <View style={styles.sectionHeadingRow}>
            <Text style={styles.sectionTitle}>
              {activeTab === 'All' ? 'All Notifications' : `${activeTab} Notifications`}
            </Text>
            <Text style={styles.sectionSubtitle}>
              {filteredNotifications.length} notification
              {filteredNotifications.length === 1 ? '' : 's'} found
            </Text>
          </View>

          {filteredNotifications.length === 0 ? (
            <View style={styles.emptyBox}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="notifications-off-outline" size={38} color={COLORS.teal} />
              </View>

              <Text style={styles.emptyTitle}>No notifications</Text>
              <Text style={styles.emptySubtitle}>
                You do not have any notifications in this section right now.
              </Text>
            </View>
          ) : (
            filteredNotifications.map(item => (
              <NotificationCard
                key={item.id}
                item={item}
                onPress={() => openNotification(item)}
                onDelete={() => removeNotification(item.notificationId || item.id)}
              />
            ))
          )}
        </ScrollView>

        <CustomerBottomNavigation navigation={navigation} activeTab="Home" />

        {message ? (
          <View style={styles.toast}>
            <Text style={styles.toastText}>{message}</Text>
          </View>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

export function CustomerNotificationDetailScreen({ navigation, route }) {
  const app = useApp();
  const notificationId = route?.params?.notificationId;
  const passedNotification = route?.params?.notification;
  const [message, setMessage] = useState('');

  const notification = useMemo(() => {
    const fromBackend = (app.getNotifications?.() || []).find(
      item => String(item.notificationId || item.id) === String(notificationId || '')
    );
    return decorateNotification(fromBackend || passedNotification || {});
  }, [app.notifications, notificationId, passedNotification]);

  useFocusEffect(
    useCallback(() => {
      app.refreshFromBackend?.().catch(() => null);
      if (notificationId) Promise.resolve(app.markNotificationRead?.(notificationId)).catch(() => null);
    }, [notificationId, app.currentUser?.id, app.currentUser?.email, app.currentRole])
  );

  const showMessage = text => {
    setMessage(text);
    setTimeout(() => setMessage(''), 1700);
  };

  const goBack = () => {
    if (navigation?.canGoBack?.()) navigation.goBack();
    else navigation?.navigate?.('CustomerNotificationScreen');
  };

  const openRelatedScreen = () => {
    if (notification?.route) {
      navigation?.navigate?.(notification.route, {
        notification,
        notificationId: notification.notificationId || notification.id,
        referenceId: notification.referenceId || notification.relatedId || '',
        relatedId: notification.referenceId || notification.relatedId || '',
      });
    } else {
      showMessage('No related screen available');
    }
  };

  const removeNotification = async () => {
    const id = notification?.notificationId || notification?.id;
    if (!id) return;
    const result = await app.deleteNotification?.(id);
    if (result?.success === false) {
      showMessage(result.message || 'Unable to remove notification');
      return;
    }
    showMessage('Notification removed');
    setTimeout(() => {
      if (navigation?.canGoBack?.()) navigation.goBack();
      else navigation?.navigate?.('CustomerNotificationScreen');
    }, 500);
  };

  const color = notification?.color || COLORS.primary;
  const bg = notification?.bg || COLORS.softBlue;

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />

      <View style={styles.screen}>
        <View pointerEvents="none" style={styles.topWatermark} />

        <View style={styles.header}>
          <TouchableOpacity activeOpacity={0.75} onPress={goBack} style={styles.backButton}>
            <Ionicons name="arrow-back" size={isTinyPhone ? 23 : 26} color={COLORS.teal} />
          </TouchableOpacity>

          <Image source={LOGO} style={styles.logo} resizeMode="contain" />

          <Image source={{ uri: profileImage || 'https://placehold.co/160x160/EAF8F7/082B5F/png?text=AR'  }} style={styles.headerAvatar} />
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.detailScrollContent}>
          <Text style={styles.pageTitle}>Notification Details</Text>
          <Text style={styles.pageSubtitle}>
            View notification information with related booking, visit, document or payment details.
          </Text>

          <View style={styles.detailHeroCard}>
            <View style={[styles.detailBigIconCircle, { backgroundColor: bg }]}>
              <Ionicons name={notification?.icon || 'notifications'} size={isTinyPhone ? 34 : 40} color={color} />
            </View>

            <View style={styles.detailCategoryBadge}>
              <Text style={styles.detailCategoryText}>{notification?.category || 'Notification'}</Text>
            </View>

            <Text style={styles.detailTitle}>{notification?.title || 'Notification'}</Text>

            <View style={styles.detailTimeRow}>
              <Ionicons name="time-outline" size={15} color={COLORS.lightMuted} />
              <Text style={styles.detailTimeText}>{notification?.time || 'Just now'}</Text>
            </View>

            <View style={styles.readStatusPill}>
              <Ionicons name="checkmark-done-outline" size={15} color={COLORS.green} />
              <Text style={styles.readStatusText}>Marked as read</Text>
            </View>
          </View>

          <View style={styles.messageCard}>
            <Text style={styles.messageCardTitle}>Message</Text>
            <Text style={styles.messageCardText}>
              {notification?.fullMessage || notification?.message || 'No message available.'}
            </Text>
          </View>

          <RelatedDetailsCard notification={notification} />

          <TouchableOpacity activeOpacity={0.85} style={styles.primaryActionButton} onPress={openRelatedScreen}>
            <Ionicons name="open-outline" size={20} color={COLORS.white} />
            <Text style={styles.primaryActionText}>
              {notification?.actionText || 'Open Related Details'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity activeOpacity={0.85} style={styles.removeDetailButton} onPress={removeNotification}>
            <Ionicons name="trash-outline" size={19} color={COLORS.red} />
            <Text style={styles.removeDetailText}>Remove Notification</Text>
          </TouchableOpacity>
        </ScrollView>

        <CustomerBottomNavigation navigation={navigation} activeTab="Home" />

        {message ? (
          <View style={styles.toast}>
            <Text style={styles.toastText}>{message}</Text>
          </View>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

function RelatedDetailsCard({ notification }) {
  const type = notification?.relatedType || 'general';
  const details = notification?.relatedDetails || {};

  const titleMap = {
    booking: 'Related Booking Details',
    visit: 'Related Site Visit Details',
    document: 'Related Document Details',
    payment: 'Related Payment Details',
    project: 'Related Project Details',
    support: 'Related Support Details',
    general: 'Related Details',
  };

  const iconMap = {
    booking: 'bookmark-outline',
    visit: 'calendar-outline',
    document: 'document-text-outline',
    payment: 'receipt-outline',
    project: 'business-outline',
    support: 'chatbubble-ellipses-outline',
    general: 'information-circle-outline',
  };

  const rows = Object.entries(details);

  return (
    <View style={styles.relatedCard}>
      <View style={styles.relatedHeader}>
        <View style={styles.relatedIconCircle}>
          <Ionicons name={iconMap[type] || iconMap.general} size={22} color={COLORS.teal} />
        </View>

        <View style={styles.relatedTitleBox}>
          <Text style={styles.relatedTitle}>{titleMap[type] || titleMap.general}</Text>
          <Text style={styles.relatedSubtitle}>Details connected with this notification</Text>
        </View>
      </View>

      {rows.length === 0 ? (
        <Text style={styles.noRelatedText}>No related details available.</Text>
      ) : (
        rows.map(([key, value], index) => (
          <RelatedRow
            key={key}
            label={formatLabel(key)}
            value={value}
            last={index === rows.length - 1}
          />
        ))
      )}
    </View>
  );
}

function RelatedRow({ label, value, last }) {
  return (
    <View style={[styles.relatedRow, last && styles.relatedRowLast]}>
      <Text style={styles.relatedLabel}>{label}</Text>
      <Text style={styles.relatedValue} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

function formatLabel(value) {
  return String(value)
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, str => str.toUpperCase());
}

function SummaryCard({ icon, label, value, color, bg }) {
  return (
    <View style={styles.summaryCard}>
      <View style={[styles.summaryIconCircle, { backgroundColor: bg }]}>
        <Ionicons name={icon} size={isTinyPhone ? 17 : 19} color={color} />
      </View>

      <Text style={styles.summaryValue}>{value}</Text>
      <Text style={styles.summaryLabel}>{label}</Text>
    </View>
  );
}

function NotificationCard({ item, onPress, onDelete }) {
  return (
    <TouchableOpacity
      activeOpacity={0.86}
      style={[styles.notificationCard, !item.read && styles.unreadCard]}
      onPress={onPress}
    >
      <View style={styles.notificationTopRow}>
        <View style={[styles.notificationIconCircle, { backgroundColor: item.bg || COLORS.softBlue }]}>
          <Ionicons name={item.icon || 'notifications'} size={22} color={item.color || COLORS.primary} />
        </View>

        <View style={styles.notificationContent}>
          <View style={styles.notificationTitleRow}>
            <Text style={styles.notificationTitle} numberOfLines={1}>
              {item.title}
            </Text>

            {!item.read ? <View style={styles.unreadDot} /> : null}
          </View>

          <Text style={styles.notificationMessage} numberOfLines={2}>
            {item.message}
          </Text>

          <View style={styles.notificationMetaRow}>
            <View style={styles.categoryPill}>
              <Text style={styles.categoryPillText}>{item.category}</Text>
            </View>

            <View style={styles.timeBox}>
              <Ionicons name="time-outline" size={13} color={COLORS.lightMuted} />
              <Text style={styles.timeText}>{item.time}</Text>
            </View>
          </View>
        </View>
      </View>

      <View style={styles.notificationActionRow}>
        <View style={styles.viewHint}>
          <Ionicons name="eye-outline" size={15} color={COLORS.teal} />
          <Text style={styles.viewHintText}>View related details</Text>
        </View>

        <TouchableOpacity activeOpacity={0.75} style={styles.deleteButton} onPress={onDelete}>
          <Ionicons name="trash-outline" size={17} color={COLORS.red} />
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.white,
  },

  screen: {
    flex: 1,
    width: '100%',
    maxWidth: 430,
    alignSelf: 'center',
    backgroundColor: COLORS.bg,
    overflow: 'hidden',
  },

  topWatermark: {
    position: 'absolute',
    top: 0,
    right: -38,
    width: isTinyPhone ? 155 : 210,
    height: isTinyPhone ? 105 : 142,
    backgroundColor: '#E4F9FC',
    borderBottomLeftRadius: 180,
    opacity: 0.9,
  },

  header: {
    height: isTinyPhone ? 68 : 78,
    paddingTop: Platform.OS === 'android' ? 6 : 0,
    paddingHorizontal: isTinyPhone ? 12 : isSmallPhone ? 15 : 18,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F3F8',
  },

  backButton: {
    width: isTinyPhone ? 34 : 38,
    height: isTinyPhone ? 34 : 38,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: isTinyPhone ? 4 : 7,
    backgroundColor: '#F3FAFB',
  },

  logo: {
    flex: 1,
    height: isTinyPhone ? 40 : 50,
    maxWidth: isTinyPhone ? 185 : 245,
  },

  headerAvatar: {
    width: isTinyPhone ? 38 : 44,
    height: isTinyPhone ? 38 : 44,
    borderRadius: isTinyPhone ? 19 : 22,
    borderWidth: 2,
    borderColor: COLORS.white,
    marginLeft: 8,
  },

  scrollContent: {
    paddingHorizontal: isTinyPhone ? 12 : isSmallPhone ? 14 : 18,
    paddingTop: isTinyPhone ? 14 : 18,
    paddingBottom: 110,
  },

  detailScrollContent: {
    paddingHorizontal: isTinyPhone ? 12 : isSmallPhone ? 14 : 18,
    paddingTop: isTinyPhone ? 14 : 18,
    paddingBottom: 110,
  },

  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },

  titleTextBox: {
    flex: 1,
    paddingRight: 12,
  },

  pageTitle: {
    fontSize: isTinyPhone ? 22 : isSmallPhone ? 25 : 28,
    color: COLORS.primary,
    fontWeight: '900',
  },

  pageSubtitle: {
    fontSize: isTinyPhone ? 12.5 : 14,
    lineHeight: isTinyPhone ? 18 : 21,
    color: COLORS.muted,
    fontWeight: '600',
    marginTop: 7,
    marginBottom: isTinyPhone ? 14 : 18,
  },

  unreadBadge: {
    minWidth: isTinyPhone ? 58 : 66,
    borderRadius: 16,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 8,
    paddingHorizontal: 10,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },

  unreadNumber: {
    color: COLORS.orange,
    fontSize: isTinyPhone ? 17 : 20,
    fontWeight: '900',
  },

  unreadLabel: {
    color: COLORS.muted,
    fontSize: isTinyPhone ? 9.5 : 10.5,
    fontWeight: '800',
    marginTop: 2,
  },

  summaryRow: {
    flexDirection: 'row',
    marginHorizontal: -4,
    marginBottom: 12,
  },

  summaryCard: {
    flex: 1,
    marginHorizontal: 4,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    paddingVertical: isTinyPhone ? 10 : 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },

  summaryIconCircle: {
    width: isTinyPhone ? 32 : 36,
    height: isTinyPhone ? 32 : 36,
    borderRadius: isTinyPhone ? 16 : 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },

  summaryValue: {
    color: COLORS.primary,
    fontSize: isTinyPhone ? 17 : 19,
    fontWeight: '900',
  },

  summaryLabel: {
    color: COLORS.muted,
    fontSize: isTinyPhone ? 10.5 : 12,
    fontWeight: '800',
    marginTop: 2,
  },

  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: -4,
    marginBottom: 12,
  },

  topActionButton: {
    flex: 1,
    height: isTinyPhone ? 40 : 44,
    marginHorizontal: 4,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#CDEEEB',
    backgroundColor: COLORS.white,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },

  clearButton: {
    borderColor: '#FFD1D1',
  },

  topActionText: {
    color: COLORS.teal,
    fontSize: isTinyPhone ? 11.5 : 13,
    fontWeight: '900',
    marginLeft: 6,
  },

  tabsContent: {
    paddingVertical: 4,
    paddingRight: 8,
  },

  tabButton: {
    height: isTinyPhone ? 36 : 40,
    borderRadius: 20,
    paddingHorizontal: isTinyPhone ? 13 : 16,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginRight: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },

  activeTabButton: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },

  tabText: {
    color: COLORS.muted,
    fontSize: isTinyPhone ? 11.5 : 13,
    fontWeight: '900',
  },

  activeTabText: {
    color: COLORS.white,
  },

  sectionHeadingRow: {
    marginTop: 14,
    marginBottom: 10,
  },

  sectionTitle: {
    fontSize: isTinyPhone ? 18 : isSmallPhone ? 20 : 22,
    color: COLORS.primary,
    fontWeight: '900',
  },

  sectionSubtitle: {
    fontSize: isTinyPhone ? 11.5 : 13,
    color: COLORS.muted,
    fontWeight: '700',
    marginTop: 3,
  },

  notificationCard: {
    borderRadius: 17,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    padding: isTinyPhone ? 10 : 12,
    marginBottom: isTinyPhone ? 10 : 12,
    shadowColor: '#000',
    shadowOpacity: 0.055,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },

  unreadCard: {
    borderColor: '#CDEEEB',
    backgroundColor: '#FBFFFF',
  },

  notificationTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },

  notificationIconCircle: {
    width: isTinyPhone ? 42 : 48,
    height: isTinyPhone ? 42 : 48,
    borderRadius: isTinyPhone ? 21 : 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: isTinyPhone ? 9 : 11,
  },

  notificationContent: {
    flex: 1,
    minWidth: 0,
  },

  notificationTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  notificationTitle: {
    flex: 1,
    color: COLORS.primary,
    fontSize: isTinyPhone ? 14 : isSmallPhone ? 15.5 : 16.5,
    fontWeight: '900',
    marginRight: 8,
  },

  unreadDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: COLORS.orange,
  },

  notificationMessage: {
    color: COLORS.muted,
    fontSize: isTinyPhone ? 11.6 : 13,
    lineHeight: isTinyPhone ? 17 : 19,
    fontWeight: '600',
    marginTop: 5,
  },

  notificationMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 9,
  },

  categoryPill: {
    borderRadius: 12,
    backgroundColor: COLORS.softBlue,
    paddingHorizontal: 9,
    paddingVertical: 5,
    marginRight: 8,
  },

  categoryPillText: {
    color: COLORS.primary,
    fontSize: isTinyPhone ? 10 : 11.2,
    fontWeight: '900',
  },

  timeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
  },

  timeText: {
    color: COLORS.lightMuted,
    fontSize: isTinyPhone ? 10.5 : 11.8,
    fontWeight: '800',
    marginLeft: 4,
  },

  notificationActionRow: {
    marginTop: 10,
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: '#EEF1F6',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  viewHint: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  viewHintText: {
    color: COLORS.teal,
    fontSize: isTinyPhone ? 11.5 : 13,
    fontWeight: '900',
    marginLeft: 5,
  },

  deleteButton: {
    width: isTinyPhone ? 34 : 38,
    height: isTinyPhone ? 34 : 38,
    borderRadius: isTinyPhone ? 17 : 19,
    backgroundColor: COLORS.softRed,
    alignItems: 'center',
    justifyContent: 'center',
  },

  emptyBox: {
    marginTop: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    paddingHorizontal: 20,
    paddingVertical: 30,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },

  emptyIconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: COLORS.softTeal,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },

  emptyTitle: {
    fontSize: isTinyPhone ? 18 : 20,
    color: COLORS.primary,
    fontWeight: '900',
    marginBottom: 8,
    textAlign: 'center',
  },

  emptySubtitle: {
    fontSize: isTinyPhone ? 12.5 : 14,
    lineHeight: isTinyPhone ? 18 : 21,
    color: COLORS.muted,
    fontWeight: '600',
    textAlign: 'center',
  },

  detailHeroCard: {
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    paddingHorizontal: isTinyPhone ? 16 : 20,
    paddingVertical: isTinyPhone ? 20 : 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },

  detailBigIconCircle: {
    width: isTinyPhone ? 78 : 88,
    height: isTinyPhone ? 78 : 88,
    borderRadius: isTinyPhone ? 39 : 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 13,
  },

  detailCategoryBadge: {
    borderRadius: 999,
    backgroundColor: COLORS.softTeal,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginBottom: 12,
  },

  detailCategoryText: {
    color: COLORS.teal,
    fontSize: isTinyPhone ? 11.5 : 12.5,
    fontWeight: '900',
  },

  detailTitle: {
    color: COLORS.primary,
    fontSize: isTinyPhone ? 20 : isSmallPhone ? 22 : 24,
    lineHeight: isTinyPhone ? 25 : 29,
    fontWeight: '900',
    textAlign: 'center',
  },

  detailTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
  },

  detailTimeText: {
    marginLeft: 5,
    color: COLORS.lightMuted,
    fontSize: isTinyPhone ? 12 : 13,
    fontWeight: '800',
  },

  readStatusPill: {
    marginTop: 13,
    borderRadius: 999,
    backgroundColor: COLORS.softGreen,
    paddingHorizontal: 12,
    paddingVertical: 7,
    flexDirection: 'row',
    alignItems: 'center',
  },

  readStatusText: {
    marginLeft: 5,
    color: COLORS.green,
    fontSize: isTinyPhone ? 11.5 : 12.5,
    fontWeight: '900',
  },

  messageCard: {
    marginTop: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    padding: isTinyPhone ? 14 : 16,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },

  messageCardTitle: {
    color: COLORS.primary,
    fontSize: isTinyPhone ? 16 : 18,
    fontWeight: '900',
    marginBottom: 8,
  },

  messageCardText: {
    color: COLORS.muted,
    fontSize: isTinyPhone ? 13 : 14.5,
    lineHeight: isTinyPhone ? 20 : 22,
    fontWeight: '600',
  },

  relatedCard: {
    marginTop: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    padding: isTinyPhone ? 13 : 15,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },

  relatedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF1F6',
  },

  relatedIconCircle: {
    width: isTinyPhone ? 42 : 46,
    height: isTinyPhone ? 42 : 46,
    borderRadius: isTinyPhone ? 21 : 23,
    backgroundColor: COLORS.softTeal,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },

  relatedTitleBox: {
    flex: 1,
    minWidth: 0,
  },

  relatedTitle: {
    color: COLORS.primary,
    fontSize: isTinyPhone ? 15.5 : 17,
    fontWeight: '900',
  },

  relatedSubtitle: {
    color: COLORS.muted,
    fontSize: isTinyPhone ? 11.5 : 12.5,
    fontWeight: '600',
    marginTop: 3,
  },

  relatedRow: {
    minHeight: isTinyPhone ? 46 : 50,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF1F6',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  relatedRowLast: {
    borderBottomWidth: 0,
  },

  relatedLabel: {
    flex: 1,
    color: COLORS.primary,
    fontSize: isTinyPhone ? 12.2 : 13.5,
    fontWeight: '800',
    paddingRight: 10,
  },

  relatedValue: {
    flex: 1,
    color: COLORS.text,
    fontSize: isTinyPhone ? 12 : 13.2,
    fontWeight: '700',
    textAlign: 'right',
  },

  noRelatedText: {
    color: COLORS.muted,
    fontSize: 13,
    fontWeight: '600',
    marginTop: 12,
  },

  primaryActionButton: {
    marginTop: 16,
    height: isTinyPhone ? 48 : 52,
    borderRadius: 16,
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },

  primaryActionText: {
    color: COLORS.white,
    fontSize: isTinyPhone ? 13.5 : 15,
    fontWeight: '900',
    marginLeft: 8,
  },

  removeDetailButton: {
    marginTop: 12,
    height: isTinyPhone ? 46 : 50,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FFD1D1',
    backgroundColor: COLORS.white,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },

  removeDetailText: {
    color: COLORS.red,
    fontSize: isTinyPhone ? 13 : 14.5,
    fontWeight: '900',
    marginLeft: 8,
  },

  toast: {
    position: 'absolute',
    left: 18,
    right: 18,
    bottom: 92,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 50,
  },

  toastText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '800',
  },
});