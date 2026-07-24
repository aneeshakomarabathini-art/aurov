

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  OperationsShell,
  PageTitle,
  SectionTitle,
  COLORS,
  SHADOW,
} from './OperationsShared';
import { useApp } from '../../context/AppContext';

function getAllRouteNames(navigation) {
  const names = [];

  try {
    const currentState = navigation?.getState?.();
    if (Array.isArray(currentState?.routeNames)) {
      names.push(...currentState.routeNames);
    }

    const parent = navigation?.getParent?.();
    const parentState = parent?.getState?.();
    if (Array.isArray(parentState?.routeNames)) {
      names.push(...parentState.routeNames);
    }

    const grandParent = parent?.getParent?.();
    const grandParentState = grandParent?.getState?.();
    if (Array.isArray(grandParentState?.routeNames)) {
      names.push(...grandParentState.routeNames);
    }
  } catch (error) {
    return [];
  }

  return [...new Set(names)];
}

function getNavigationForRoute(navigation, routeName) {
  try {
    const currentState = navigation?.getState?.();
    if (currentState?.routeNames?.includes(routeName)) {
      return navigation;
    }

    const parent = navigation?.getParent?.();
    const parentState = parent?.getState?.();
    if (parentState?.routeNames?.includes(routeName)) {
      return parent;
    }

    const grandParent = parent?.getParent?.();
    const grandParentState = grandParent?.getState?.();
    if (grandParentState?.routeNames?.includes(routeName)) {
      return grandParent;
    }
  } catch (error) {
    return navigation;
  }

  return navigation;
}

function safeNavigate(navigation, routeOptions, params = {}) {
  if (!navigation) return;

  const routeList = Array.isArray(routeOptions) ? routeOptions : [routeOptions];
  const allRouteNames = getAllRouteNames(navigation);

  if (allRouteNames.length === 0) {
    navigation?.navigate?.(routeList[0], params);
    return;
  }

  const availableRoute = routeList.find(routeName =>
    allRouteNames.includes(routeName)
  );

  if (!availableRoute) {
    console.log('Route not found in navigator:', routeList);
    return;
  }

  const targetNavigation = getNavigationForRoute(navigation, availableRoute);
  targetNavigation?.navigate?.(availableRoute, params);
}

export default function OperationsDashboardScreen({ navigation }) {
  const app = useApp();
  React.useEffect(() => {
    app.refreshFromBackend?.().catch(() => {});
    const unsubscribe = navigation?.addListener?.('focus', () => {
      app.refreshFromBackend?.().catch(() => {});
    });
    return typeof unsubscribe === 'function' ? unsubscribe : undefined;
  }, [navigation]);

  const countRows = rows => (Array.isArray(rows) ? String(rows.length) : '0');
  const employeeRoutes = [
    'OperationManageEmployee',
    'OperationsEmployees',
    'OperationsEmployeeManagement',
  ];

  const ventureRoutes = [
    'OperationsVenture',
    'OperationsVentures',
    'VentureManagement',
    'AdminVentureManagement',
  ];

  const bookingRoutes = [
  'OperationAllBooking',
  'OperationsBookings',
  'OperationsBookingManagement',
  ];

  const visitRoutes = [
    'OperationSiteVisitRequests',
  'OperationsVisits',
  'OperationsSiteVisits',
  'SiteVisitRequests',
  ];

  const stats = [
    {
      label: 'Ventures',
      value: countRows(app.ventures),
      icon: 'business-outline',
      iconColor: '#1A79C6',
      bg: '#E6F1FA',
      routes: ventureRoutes,
    },
    {
      label: 'Employees',
      value: countRows(app.employees),
      icon: 'people-outline',
      iconColor: '#0BA16D',
      bg: '#E7F8EE',
      routes: employeeRoutes,
    },
    {
      label: 'Bookings',
      value: countRows(app.bookings),
      icon: 'calendar-outline',
      iconColor: '#F18F35',
      bg: '#FEF4EA',
      routes: bookingRoutes,
    },
    {
      label: 'Site Visits',
      value: countRows(app.siteVisits),
      icon: 'location-outline',
      iconColor: '#E54555',
      bg: '#FBECEE',
      routes: visitRoutes,
    },
  ];

  const quickAccessItems = [
    {
      label: 'Ventures',
      icon: 'business-outline',
      routes: ventureRoutes,
      color: '#1A79C6',
      bg: '#E6F1FA',
    },
    {
      label: 'Employees',
      icon: 'people-outline',
      routes: employeeRoutes,
      color: '#0BA16D',
      bg: '#E7F8EE',
    },
    {
      label: 'Bookings',
      icon: 'calendar-outline',
      routes: bookingRoutes,
      color: '#F18F35',
      bg: '#FEF4EA',
    },
    {
      label: 'Site Visits',
      icon: 'location-outline',
      routes: visitRoutes,
      color: '#E54555',
      bg: '#FBECEE',
    },
    {
      label: 'Sales System',
      icon: 'cart-outline',
      routes: ['OperationsSales'],
      color: '#1A79C6',
      bg: '#E6F1FA',
    },
    {
      label: 'CRM System',
      icon: 'person-outline',
      routes: ['OperationsCRM'],
      color: '#0BA16D',
      bg: '#E7F8EE',
    },
    {
      label: 'Marketing',
      icon: 'megaphone-outline',
      routes: ['OperationsMarketing'],
      color: '#6E45C1',
      bg: '#F0EAF9',
    },
    {
      label: 'HRMS',
      icon: 'people-circle-outline',
      routes: ['OperationsHRMS'],
      color: '#089975',
      bg: '#EAF9F6',
    },
    {
      label: 'Finance',
      isRupee: true,
      routes: ['OperationsFinanceMonitor'],
      color: '#F18F35',
      bg: '#FEF4EA',
    },
    {
      label: 'Payment Approvals',
      icon: 'card-outline',
      routes: ['OperationsPaymentApprovals'],
      color: '#0BA16D',
      bg: '#E7F8EE',
    },
    {
      label: 'Issues',
      icon: 'document-text-outline',
      routes: ['OperationsReportsCenter'],
      color: '#1A79C6',
      bg: '#E6F1FA',
    },
    {
      label: 'Approvals',
      icon: 'ribbon-outline',
      routes: ['OperationsApprovals'],
      color: '#6E45C1',
      bg: '#F0EAF9',
    },
  ];

  const overviewStats = [
    {
      label: 'New Visits',
      value: countRows(app.siteVisits),
      sub: 'Backend',
      icon: 'eye-outline',
      color: '#1A79C6',
      bg: '#E6F1FA',
      routes: visitRoutes,
    },
    {
      label: 'New Bookings',
      value: countRows(app.bookings),
      sub: 'Backend',
      icon: 'calendar-outline',
      color: '#0BA16D',
      bg: '#E7F8EE',
      routes: bookingRoutes,
    },
    {
      label: 'Employees',
      value: countRows(app.employees),
      sub: 'Backend',
      icon: 'people-outline',
      color: '#F18F35',
      bg: '#FEF4EA',
      routes: employeeRoutes,
    },
    {
      label: 'Ventures',
      value: countRows(app.ventures),
      sub: 'Backend',
      icon: 'business-outline',
      color: '#089975',
      bg: '#EAF9F6',
      routes: ventureRoutes,
    },
  ];

  const activities = [];

  return (
    <OperationsShell navigation={navigation} active="Dashboard">
      <PageTitle
        title="Operations Head"
        subtitle="Complete operational control for ventures, employees, bookings and site visits."
        badge="Operations Head"
      />

      <View style={styles.statsRow}>
        {stats.map(stat => (
          <TouchableOpacity
            key={stat.label}
            activeOpacity={0.85}
            style={styles.statCard}
            onPress={() => safeNavigate(navigation, stat.routes)}
          >
            <View
              style={[
                styles.statIconContainer,
                { backgroundColor: stat.bg },
              ]}
            >
              <Ionicons
                name={stat.icon}
                size={22}
                color={stat.iconColor}
              />
            </View>

            <Text style={styles.statLabel} numberOfLines={1}>
              {stat.label}
            </Text>

            <Text style={styles.statValue}>{stat.value}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <SectionTitle title="Quick Actions" />

      <View style={styles.quickAccessGrid}>
        {quickAccessItems.map(item => (
          <TouchableOpacity
            key={item.label}
            activeOpacity={0.85}
            style={styles.quickAccessTile}
            onPress={() => safeNavigate(navigation, item.routes, item.params || {})}
          >
            <View
              style={[
                styles.tileIconContainer,
                { backgroundColor: item.bg },
              ]}
            >
              {item.isRupee ? (
                <Text style={[styles.rupeeIcon, { color: item.color }]}>
                  ₹
                </Text>
              ) : (
                <Ionicons
                  name={item.icon}
                  size={22}
                  color={item.color}
                />
              )}
            </View>

            <Text style={styles.tileLabel} numberOfLines={2}>
              {item.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <SectionTitle title="Today's Overview" />

      <View style={styles.overviewContainer}>
        {overviewStats.map((item, index) => (
          <TouchableOpacity
            key={item.label}
            activeOpacity={0.85}
            style={[
              styles.overviewCard,
              index < overviewStats.length - 1 && styles.overviewDivider,
            ]}
            onPress={() => safeNavigate(navigation, item.routes, item.params || {})}
          >
            <View
              style={[
                styles.overviewIconContainer,
                { backgroundColor: item.bg },
              ]}
            >
              <Ionicons
                name={item.icon}
                size={20}
                color={item.color}
              />
            </View>

            <Text style={styles.overviewValue}>{item.value}</Text>

            <Text style={styles.overviewLabel} numberOfLines={2}>
              {item.label}
            </Text>

            <Text style={styles.overviewSub}>{item.sub}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <SectionTitle
        title="Recent Activities"
        action="View All"
        onAction={() =>
          safeNavigate(navigation, [
            'OperationsCoordinationHub',
            'OperationsReportsCenter',
          ])
        }
      />

      <View style={styles.activitiesCard}>
        {activities.length === 0 ? (
          <View style={styles.activityEmptyState}>
            <Ionicons name="pulse-outline" size={24} color={COLORS.muted} />
            <Text style={styles.activityEmptyTitle}>No recent activity</Text>
            <Text style={styles.activityEmptyText}>
              Site visits, bookings and updates will appear here.
            </Text>
          </View>
        ) : null}

        {activities.map((activity, index) => (
          <TouchableOpacity
            key={activity.title}
            activeOpacity={0.78}
            style={[
              styles.activityItem,
              index !== activities.length - 1 && styles.activityDivider,
            ]}
            onPress={() =>
              safeNavigate(navigation, activity.routes, {
                activity,
              })
            }
          >
            <View
              style={[
                styles.activityIconWrap,
                { backgroundColor: activity.iconBg },
              ]}
            >
              <Ionicons
                name={activity.icon}
                size={20}
                color={activity.iconColor}
              />
            </View>

            <View style={styles.activityInfo}>
              <Text style={styles.activityTitle} numberOfLines={1}>
                {activity.title}
              </Text>

              <Text style={styles.activityDesc} numberOfLines={1}>
                {activity.desc}
              </Text>
            </View>

            <View style={styles.activityMeta}>
              <View
                style={[
                  styles.statusTag,
                  { backgroundColor: activity.statusBg },
                ]}
              >
                <Text
                  style={[
                    styles.statusText,
                    { color: activity.statusColor },
                  ]}
                >
                  {activity.status}
                </Text>
              </View>

              <Ionicons
                name="chevron-forward"
                size={16}
                color={COLORS.muted}
                style={styles.activityArrow}
              />
            </View>
          </TouchableOpacity>
        ))}
      </View>
    </OperationsShell>
  );
}

const styles = StyleSheet.create({
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginTop: 8,
  },

  statCard: {
    width: '23%',
    backgroundColor: COLORS.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 10,
    alignItems: 'center',
    ...SHADOW,
  },

  statIconContainer: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },

  statLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.text,
    textAlign: 'center',
    marginBottom: 4,
  },

  statValue: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.navy,
  },

  quickAccessGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },

  quickAccessTile: {
    width: '23%',
    backgroundColor: COLORS.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingVertical: 12,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    height: 92,
    ...SHADOW,
  },

  tileIconContainer: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },

  rupeeIcon: {
    fontSize: 20,
    fontWeight: '900',
  },

  tileLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.navy,
    textAlign: 'center',
    lineHeight: 12,
  },

  overviewContainer: {
    flexDirection: 'row',
    backgroundColor: COLORS.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingVertical: 14,
    ...SHADOW,
  },

  overviewCard: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 3,
  },

  overviewDivider: {
    borderRightWidth: 1,
    borderRightColor: '#F0F3F8',
  },

  overviewIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },

  overviewValue: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.navy,
  },

  overviewLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.navy,
    textAlign: 'center',
    marginTop: 2,
    minHeight: 24,
  },

  overviewSub: {
    fontSize: 9,
    color: COLORS.muted,
    marginTop: 1,
    fontWeight: '700',
  },

















  activitiesCard: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingHorizontal: 14,
    ...SHADOW,
  },

  activityEmptyState: {
    alignItems: 'center',
    paddingVertical: 18,
  },

  activityEmptyTitle: {
    marginTop: 8,
    fontSize: 13,
    fontWeight: '900',
    color: COLORS.navy,
  },

  activityEmptyText: {
    marginTop: 3,
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.muted,
    textAlign: 'center',
  },

  activityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
  },

  activityDivider: {
    borderBottomWidth: 1,
    borderBottomColor: '#F0F3F8',
  },

  activityIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  activityInfo: {
    flex: 1,
    paddingRight: 6,
  },

  activityTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: COLORS.navy,
  },

  activityDesc: {
    fontSize: 11,
    color: COLORS.text,
    marginTop: 2,
    fontWeight: '600',
  },

  activityMeta: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  statusTag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },

  statusText: {
    fontSize: 10.5,
    fontWeight: '800',
  },

  activityArrow: {
    marginLeft: 6,
  },
});