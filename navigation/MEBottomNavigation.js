

// import React from 'react';
// import {
//   View,
//   Text,
//   TouchableOpacity,
//   StyleSheet,
//   Platform,
// } from 'react-native';
// import { Ionicons } from '@expo/vector-icons';

// const COLORS = {
//   green: '#00A86B',
//   navy: '#082B5F',
//   muted: '#6B7890',
//   line: '#E5EAF2',
//   white: '#FFFFFF',
//   softGreen: '#EAF8F0',
// };

// const TABS = [
//   {
//     key: 'Dashboard',
//     label: 'Home',
//     route: 'MEDashboard',
//     icon: 'home-outline',
//     activeIcon: 'home',
//   },
//   {
//     key: 'Tasks',
//     label: 'Tasks',
//     route: 'MEAssignedTasks',
//     icon: 'list-outline',
//     activeIcon: 'list',
//   },
//   {
//     key: 'Submit',
//     label: 'Submit',
//     route: 'MESubmitCompletedWork',
//     icon: 'cloud-upload-outline',
//     activeIcon: 'cloud-upload',
//   },
  
//   {
//     key: 'Profile',
//     label: 'Profile',
//     route: 'MEProfile',
//     icon: 'person-outline',
//     activeIcon: 'person',
//   },
// ];

// function getRouteNames(navigation) {
//   const names = new Set();

//   try {
//     let nav = navigation;

//     while (nav) {
//       const state = nav.getState?.();

//       if (Array.isArray(state?.routeNames)) {
//         state.routeNames.forEach(name => names.add(name));
//       }

//       if (Array.isArray(state?.routes)) {
//         state.routes.forEach(route => {
//           if (route?.name) names.add(route.name);
//         });
//       }

//       nav = nav.getParent?.();
//     }
//   } catch (error) {
//     // ignore navigation state errors
//   }

//   return Array.from(names);
// }

// function safeNavigate(navigation, tab) {
//   if (!navigation?.navigate) return;

//   const routeNames = getRouteNames(navigation);
//   const targetRoute = routeNames.includes(tab.route)
//     ? tab.route
//     : tab.fallbackRoute || tab.route;

//   const params = {
//     ...(tab.params || {}),
//     fromBottomTab: tab.key,
//   };

//   try {
//     navigation.navigate(targetRoute, params);
//   } catch (error) {
//     if (tab.fallbackRoute && tab.fallbackRoute !== targetRoute) {
//       navigation.navigate(tab.fallbackRoute, params);
//     }
//   }
// }

// export default function MEBottomNavigation({
//   navigation,
//   active = 'Dashboard',
// }) {
//   return (
//     <View style={styles.wrapper}>
//       <View style={styles.nav}>
//         {TABS.map(tab => {
//           const isActive =
//             active === tab.key ||
//             active === tab.label ||
//             (active === 'Leave' && tab.key === 'Requests') ||
//             (active === 'Issue' && tab.key === 'Requests') ||
//             (active === 'MELeaveIssue' && tab.key === 'Requests');

//           return (
//             <TouchableOpacity
//               key={tab.key}
//               activeOpacity={0.82}
//               style={styles.tab}
//               onPress={() => safeNavigate(navigation, tab)}
//             >
//               {isActive ? <View style={styles.activeLine} /> : null}

//               <View
//                 style={[
//                   styles.iconWrap,
//                   isActive && styles.iconWrapActive,
//                 ]}
//               >
//                 <Ionicons
//                   name={isActive ? tab.activeIcon : tab.icon}
//                   size={22}
//                   color={isActive ? COLORS.green : COLORS.muted}
//                 />
//               </View>

//               <Text
//                 numberOfLines={1}
//                 style={[
//                   styles.label,
//                   isActive && styles.activeLabel,
//                 ]}
//               >
//                 {tab.label}
//               </Text>
//             </TouchableOpacity>
//           );
//         })}
//       </View>
//     </View>
//   );
// }

// const styles = StyleSheet.create({
//   wrapper: {
//     backgroundColor: COLORS.white,
//     paddingBottom: Platform.OS === 'ios' ? 10 : 0,
//     borderTopWidth: 1,
//     borderTopColor: COLORS.line,
//   },

//   nav: {
//     height: 72,
//     backgroundColor: COLORS.white,
//     flexDirection: 'row',
//     alignItems: 'center',
//     justifyContent: 'space-around',
//     shadowColor: '#0B1F3D',
//     shadowOpacity: 0.08,
//     shadowRadius: 12,
//     shadowOffset: { width: 0, height: -5 },
//     elevation: 10,
//   },

//   tab: {
//     flex: 1,
//     height: 68,
//     alignItems: 'center',
//     justifyContent: 'center',
//   },

//   activeLine: {
//     position: 'absolute',
//     top: 0,
//     width: 42,
//     height: 4,
//     borderRadius: 4,
//     backgroundColor: COLORS.green,
//   },

//   iconWrap: {
//     width: 34,
//     height: 30,
//     borderRadius: 14,
//     alignItems: 'center',
//     justifyContent: 'center',
//   },

//   iconWrapActive: {
//     backgroundColor: COLORS.softGreen,
//   },

//   label: {
//     marginTop: 3,
//     fontSize: 10.5,
//     color: COLORS.muted,
//     fontWeight: '800',
//   },

//   activeLabel: {
//     color: COLORS.green,
//     fontWeight: '900',
//   },
// });





 
import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
 
const COLORS = {
  green: '#00A86B',
  navy: '#082B5F',
  muted: '#6B7890',
  line: '#E5EAF2',
  white: '#FFFFFF',
  softGreen: '#EAF8F0',
};
 
const TABS = [
  {
    key: 'Dashboard',
    label: 'Home',
    route: 'MEDashboard',
    routes: [
      'MEDashboard',
      'MarketingExecutiveDashboard',
      'MarketingExecutiveDashboardScreen',
    ],
    icon: 'home-outline',
    activeIcon: 'home',
  },
  {
    key: 'Tasks',
    label: 'Tasks',
    route: 'MEAssignedTasks',
    routes: [
      'MEAssignedTasks',
      'MEAssignedTasksScreen',
      'MarketingExecutiveAssignedTasks',
      'MarketingExecutiveAssignedTasksScreen',
    ],
    icon: 'list-outline',
    activeIcon: 'list',
  },
  {
    key: 'Submit',
    label: 'Submit',
    route: 'MESubmitCompletedWork',
    routes: [
      'MESubmitCompletedWork',
      'MESubmitCompletedWorkScreen',
      'MESubmitWork',
      'MESubmitTaskWork',
      'MECompletedWorkSubmit',
    ],
    icon: 'cloud-upload-outline',
    activeIcon: 'cloud-upload',
  },
  {
    key: 'CheckIn',
    label: 'Check In',
    route: 'MyCheckIn',
    routes: ['MyCheckIn', 'EmployeeCheckIn', 'AttendanceCheckIn'],
    icon: 'finger-print-outline',
    activeIcon: 'finger-print',
  },
  {
    key: 'Profile',
    label: 'Profile',
    route: 'MEProfile',
    routes: [
      'MEProfile',
      'MEProfileScreen',
      'MarketingExecutiveProfile',
      'MarketingExecutiveProfileScreen',
    ],
    icon: 'person-outline',
    activeIcon: 'person',
  },
];
 
function normalize(value) {
  return String(value || '').trim().toLowerCase();
}
 
function getRouteNames(navigation) {
  const names = new Set();
 
  try {
    let nav = navigation;
 
    while (nav) {
      const state = nav.getState?.();
 
      if (Array.isArray(state?.routeNames)) {
        state.routeNames.forEach(name => names.add(name));
      }
 
      if (Array.isArray(state?.routes)) {
        state.routes.forEach(route => {
          if (route?.name) names.add(route.name);
 
          if (Array.isArray(route?.state?.routeNames)) {
            route.state.routeNames.forEach(childName => names.add(childName));
          }
 
          if (Array.isArray(route?.state?.routes)) {
            route.state.routes.forEach(childRoute => {
              if (childRoute?.name) names.add(childRoute.name);
 
              if (Array.isArray(childRoute?.state?.routes)) {
                childRoute.state.routes.forEach(innerRoute => {
                  if (innerRoute?.name) names.add(innerRoute.name);
                });
              }
            });
          }
        });
      }
 
      nav = nav.getParent?.();
    }
  } catch (error) {
    // Ignore navigation state errors.
  }
 
  return Array.from(names);
}
 
function getCurrentRouteNameFromState(state) {
  if (!state || !Array.isArray(state.routes) || state.routes.length === 0) {
    return '';
  }
 
  const activeRoute = state.routes[state.index || 0];
 
  if (activeRoute?.state) {
    return getCurrentRouteNameFromState(activeRoute.state) || activeRoute.name || '';
  }
 
  return activeRoute?.name || '';
}
 
function getCurrentRouteName(navigation) {
  try {
    let nav = navigation;
 
    while (nav) {
      const state = nav.getState?.();
      const current = getCurrentRouteNameFromState(state);
 
      if (current) return current;
 
      nav = nav.getParent?.();
    }
  } catch (error) {
    // Ignore navigation state errors.
  }
 
  return '';
}
 
function getCurrentParams(navigation) {
  try {
    const state = navigation?.getState?.();
 
    if (!state || !Array.isArray(state.routes) || state.routes.length === 0) {
      return {};
    }
 
    const activeRoute = state.routes[state.index || 0];
 
    return activeRoute?.params || {};
  } catch (error) {
    return {};
  }
}
 
function getAvailableRoute(navigation, routeCandidates = []) {
  const candidates = Array.isArray(routeCandidates)
    ? routeCandidates.filter(Boolean)
    : [routeCandidates].filter(Boolean);
 
  if (candidates.length === 0) return '';
 
  const routeNames = getRouteNames(navigation);
 
  if (routeNames.length === 0) {
    return candidates[0];
  }
 
  return candidates.find(name => routeNames.includes(name)) || '';
}
 
function safeNavigate(navigation, tab) {
  if (!navigation?.navigate || !tab) return;
 
  const targetRoute = getAvailableRoute(
    navigation,
    tab.routes || [tab.route, tab.fallbackRoute]
  );
 
  if (!targetRoute) return;
 
  const currentRouteName = getCurrentRouteName(navigation);
 
  if (currentRouteName === targetRoute) return;
 
  const currentParams = getCurrentParams(navigation);
 
  const params = {
    ...currentParams,
    ...(tab.params || {}),
    fromBottomTab: tab.key,
  };
 
  try {
    navigation.navigate(targetRoute, params);
  } catch (error) {
    try {
      if (tab.fallbackRoute && tab.fallbackRoute !== targetRoute) {
        navigation.navigate(tab.fallbackRoute, params);
      }
    } catch (innerError) {
      // Avoid app crash for missing route.
    }
  }
}
 
function isTabActive(tab, active, currentRouteName) {
  const activeValue = normalize(active);
  const currentValue = normalize(currentRouteName);
 
  const routeMatches = (tab.routes || [tab.route]).some(route => {
    const value = normalize(route);
    return value && (value === activeValue || value === currentValue);
  });
 
  if (routeMatches) return true;
 
  if (activeValue === normalize(tab.key)) return true;
  if (activeValue === normalize(tab.label)) return true;
 
  if (
    tab.key === 'Dashboard' &&
    ['home', 'dashboard', 'mehome', 'medashboard'].includes(activeValue)
  ) {
    return true;
  }
 
  if (
    tab.key === 'Tasks' &&
    [
      'task',
      'tasks',
      'assigned',
      'assigned tasks',
      'meassignedtasks',
      'metaskdetails',
      'metaskdetailsscreen',
    ].includes(activeValue)
  ) {
    return true;
  }
 
  if (
    tab.key === 'Submit' &&
    [
      'submit',
      'submission',
      'work submit',
      'mesubmitcompletedwork',
      'mesubmissionhistory',
    ].includes(activeValue)
  ) {
    return true;
  }
 
  if (
    tab.key === 'CheckIn' &&
    ['checkin', 'check in', 'mycheckin', 'employeecheckin', 'attendancecheckin'].includes(activeValue)
  ) {
    return true;
  }

  if (
    tab.key === 'Profile' &&
    [
      'profile',
      'meprofile',
      'settings',
      'account',
    ].includes(activeValue)
  ) {
    return true;
  }
 
  return false;
}
 
export default function MEBottomNavigation({
  navigation,
  active = 'Dashboard',
}) {
  const currentRouteName = getCurrentRouteName(navigation);
 
  return (
    <View style={styles.wrapper}>
      <View style={styles.nav}>
        {TABS.map(tab => {
          const isActive = isTabActive(tab, active, currentRouteName);
 
          return (
            <TouchableOpacity
              key={tab.key}
              activeOpacity={0.82}
              style={styles.tab}
              onPress={() => safeNavigate(navigation, tab)}
            >
              {isActive ? <View style={styles.activeLine} /> : null}
 
              <View
                style={[
                  styles.iconWrap,
                  isActive && styles.iconWrapActive,
                ]}
              >
                <Ionicons
                  name={isActive ? tab.activeIcon : tab.icon}
                  size={22}
                  color={isActive ? COLORS.green : COLORS.muted}
                />
              </View>
 
              <Text
                numberOfLines={1}
                style={[
                  styles.label,
                  isActive && styles.activeLabel,
                ]}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}
 
const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: COLORS.white,
    paddingBottom: Platform.OS === 'ios' ? 10 : 0,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
  },
 
  nav: {
    height: 72,
    backgroundColor: COLORS.white,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    shadowColor: '#0B1F3D',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -5 },
    elevation: 10,
  },
 
  tab: {
    flex: 1,
    height: 68,
    alignItems: 'center',
    justifyContent: 'center',
  },
 
  activeLine: {
    position: 'absolute',
    top: 0,
    width: 42,
    height: 4,
    borderRadius: 4,
    backgroundColor: COLORS.green,
  },
 
  iconWrap: {
    width: 34,
    height: 30,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
 
  iconWrapActive: {
    backgroundColor: COLORS.softGreen,
  },
 
  label: {
    marginTop: 3,
    fontSize: 10.5,
    color: COLORS.muted,
    fontWeight: '800',
  },
 
  activeLabel: {
    color: COLORS.green,
    fontWeight: '900',
  },
});
 