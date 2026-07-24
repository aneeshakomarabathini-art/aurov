
import React, { useState, useCallback, useMemo } from 'react';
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
  TextInput,
  KeyboardAvoidingView,
} from 'react-native';
import { CommonActions, useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';

import CustomerBottomNavigation from '../../navigation/CustomerBottomNavigation';
import ChangePasswordProfileButton from '../../components/ChangePasswordProfileButton';
import { useApp } from '../../context/AppContext';
import { listMyBookings, listMySiteVisits, listMyWishlist } from '../../api/realEstateApi';
import { fetchBackendProfile, saveBackendProfile } from '../../utils/profileSync';
import {
  CUSTOMER_PROFILE_KEYS,
  getDisplayCustomerId,
  getDisplayEmail,
  getDisplayName,
  getDisplayPhone,
  normalizeProfile,
  readStoredAuthProfile,
  clearStoredAuthProfile,
} from '../../utils/authProfile';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const isTinyPhone = SCREEN_WIDTH <= 340;
const isSmallPhone = SCREEN_WIDTH <= 375;

const COLORS = {
  primary: '#062D67',
  teal: '#008D95',
  green: '#159447',
  text: '#0A2A5E',
  muted: '#5D6B86',
  border: '#E7ECF3',
  white: '#FFFFFF',
  bg: '#FFFFFF',
  danger: '#E92014',
  navIcon: '#5C6680',
  softBlue: '#EAF3FF',
  softTeal: '#EAF9F8',
  softGreen: '#EAF8EE',
  softRed: '#FFF1F1',
  softOrange: '#FFF3EA',
};

const LOGO = require('../../assets/images/homelogo.png');

const profileImage = '';

const LOGIN_ROUTES = ['LoginScreen', 'Login', 'CustomerLogin', 'AuthLogin'];

const DEFAULT_USER = {
  name: 'Customer',
  phone: '',
  email: '',
  avatar: profileImage,
  customerId: '',
  alternatePhone: '',
  dob: '',
  gender: '',
  occupation: '',
  address: '',
  city: '',
  state: '',
  pincode: '',
  idProof: '',
  emergencyContact: '',
  role: 'CUSTOMER',
};

const STAT_DEFINITIONS = [
  {
    id: 'bookings',
    count: '0',
    label: 'Bookings',
    icon: 'calendar',
    iconColor: '#0A4D8F',
    bg: COLORS.softBlue,
    routes: ['MyBookings', 'MyBookingsScreen'],
  },
  {
    id: 'wishlist',
    count: '0',
    label: 'Wishlist',
    icon: 'heart-outline',
    iconColor: '#008D95',
    bg: COLORS.softTeal,
    routes: ['Wishlist', 'WishlistScreen'],
  },
  {
    id: 'siteVisit',
    count: '0',
    label: 'Site Visit',
    icon: 'ribbon',
    iconColor: '#149846',
    bg: COLORS.softGreen,
    routes: ['BookSiteVisitScreen', 'SiteVisitScreen', 'MyBookings'],
  },
];

const accountItems = [
  {
    id: 'personal',
    title: 'Personal Details',
    subtitle: 'Manage your personal information',
    icon: 'person-outline',
    color: COLORS.teal,
    routes: ['PersonalDetailsScreen'],
  },
  {
    id: 'savedUnits',
    title: 'Saved Units',
    subtitle: 'View saved ventures and wishlist units',
    icon: 'bookmark-outline',
    color: COLORS.teal,
    routes: ['Wishlist', 'WishlistScreen', 'SavedUnitsScreen'],
  },
  {
    id: 'myBookings',
    title: 'My Bookings',
    subtitle: 'View and manage your bookings',
    icon: 'calendar-outline',
    color: COLORS.teal,
    routes: ['MyBookings', 'MyBookingsScreen'],
  },
  {
    id: 'savedDocuments',
    title: 'Saved Documents',
    subtitle: 'View saved booking documents',
    icon: 'document-text-outline',
    color: COLORS.teal,
    routes: ['SaveDocumentsScreen', 'SavedDocumentsScreen', 'CustomerDocuments'],
  },
];

const supportItems = [
  {
    id: 'notifications',
    title: 'Notifications',
    subtitle: 'View booking, payment and document alerts',
    icon: 'notifications-outline',
    color: COLORS.teal,
    routes: ['CustomerNotificationScreen', 'NotificationsScreen'],
  },
  {
    id: 'support',
    title: 'Support',
    subtitle: 'Contact support or message Operations',
    icon: 'headset-outline',
    color: COLORS.teal,
    routes: ['SupportScreen', 'CustomerSupportScreen', 'CustomerHomeScreen'],
  },
  {
    id: 'logout',
    title: 'Logout',
    subtitle: 'Log out of your account',
    icon: 'log-out-outline',
    color: COLORS.danger,
    isLogout: true,
  },
];

export default function CustomerProfileScreen({ navigation, route }) {
  const app = useApp();
  const [toast, setToast] = useState('');
  const [storedUser, setStoredUser] = useState(null);
  const [profileCounts, setProfileCounts] = useState({ bookings: 0, wishlist: 0, siteVisit: 0 });

  useFocusEffect(
    useCallback(() => {
      let active = true;

      const load = async () => {
        const [backendProfile, bookingsResult, wishlistResult, visitsResult] = await Promise.all([
          fetchBackendProfile(app).catch(() => null),
          listMyBookings().catch(() => null),
          listMyWishlist().catch(() => null),
          listMySiteVisits().catch(() => null),
        ]);

        if (!active) return;
        const localProfile = backendProfile?.ok
          ? backendProfile.data
          : await readStoredAuthProfile(CUSTOMER_PROFILE_KEYS);
        setStoredUser(localProfile || null);
        setProfileCounts({
          bookings: bookingsResult?.ok && Array.isArray(bookingsResult.data) ? bookingsResult.data.length : 0,
          wishlist: wishlistResult?.ok && Array.isArray(wishlistResult.data) ? wishlistResult.data.length : 0,
          siteVisit: visitsResult?.ok && Array.isArray(visitsResult.data) ? visitsResult.data.length : 0,
        });
      };

      load();
      return () => {
        active = false;
      };
    }, [route?.params?.user, app?.auth?.user?.id, app?.auth?.user?.updatedAt])
  );

  const authCustomer = String(app?.auth?.role || app?.auth?.user?.role || '').toUpperCase() === 'CUSTOMER'
    ? app?.auth?.user
    : null;
  const user = normalizeProfile(storedUser || authCustomer || route?.params?.user || {}, DEFAULT_USER);

  const customerName = getDisplayName(user, 'Customer');
  const customerPhone = getDisplayPhone(user, 'Not added');
  const customerEmail = getDisplayEmail(user, 'Not added');
  const customerAvatar = user?.avatar || user?.profileImage || DEFAULT_USER.avatar;

  const currentUser = {
    ...DEFAULT_USER,
    ...user,
    name: customerName,
    phone: customerPhone === 'Not added' ? '' : customerPhone,
    email: customerEmail === 'Not added' ? '' : customerEmail,
    customerId: getDisplayCustomerId(user, ''),
    avatar: customerAvatar,
  };

  const stats = useMemo(() => STAT_DEFINITIONS.map(item => ({
    ...item,
    count: String(profileCounts[item.id] || 0),
  })), [profileCounts]);

  const showToast = text => {
    setToast(text);
    setTimeout(() => setToast(''), 1700);
  };

  const getAllRouteNames = () => {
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
  };

  const getNavigationForRoute = routeName => {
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
  };

  const findAvailableRoute = routeList => {
    const allRouteNames = getAllRouteNames();

    if (!Array.isArray(routeList)) {
      return routeList;
    }

    const availableRoute = routeList.find(name => allRouteNames.includes(name));

    return availableRoute || routeList[0];
  };

  const safeNavigate = (routeList, params = {}) => {
    const routeName = findAvailableRoute(routeList);

    if (!routeName) {
      showToast('Screen not available');
      return;
    }

    const allRouteNames = getAllRouteNames();

    if (allRouteNames.length > 0 && !allRouteNames.includes(routeName)) {
      showToast(`${routeName} screen not added in navigator`);
      return;
    }

    const targetNavigation = getNavigationForRoute(routeName);
    targetNavigation?.navigate?.(routeName, params);
  };

  const goBack = () => {
    if (navigation?.canGoBack?.()) {
      navigation.goBack();
      return;
    }

    safeNavigate(['CustomerHomeScreen', 'CustomerHome', 'Home']);
  };

  const handleLogout = async () => {
    const loginRoute = findAvailableRoute(LOGIN_ROUTES);
    const allRouteNames = getAllRouteNames();

    if (allRouteNames.length > 0 && !allRouteNames.includes(loginRoute)) {
      showToast('Login screen not added in navigator');
      return;
    }

    const targetNavigation = getNavigationForRoute(loginRoute);
    await clearStoredAuthProfile();
    if (app?.logout) await app.logout();

    targetNavigation?.dispatch?.(
      CommonActions.reset({
        index: 0,
        routes: [{ name: loginRoute }],
      })
    );
  };

  const handleMenuPress = item => {
    if (item?.isLogout) {
      handleLogout();
      return;
    }

    const params = item.id === 'personal' ? { user: currentUser } : {};
    safeNavigate(item.routes || item.route, params);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />

      <View style={styles.screen}>
        <View pointerEvents="none" style={styles.topWatermark} />

        <View style={styles.header}>
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={goBack}
            style={styles.backButton}
          >
            <Ionicons
              name="arrow-back"
              size={isTinyPhone ? 24 : 27}
              color={COLORS.teal}
            />
          </TouchableOpacity>

          <Image source={LOGO} style={styles.logo} resizeMode="contain" />

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => safeNavigate(['CustomerNotificationScreen', 'NotificationsScreen'])}
            style={styles.notificationButton}
          >
            <Ionicons
              name="notifications-outline"
              size={isTinyPhone ? 21 : 23}
              color={COLORS.primary}
            />
            <View style={styles.notificationDot} />
          </TouchableOpacity>

          <ProfileAvatar uri={customerAvatar} name={customerName} style={styles.headerAvatar} />
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.profileCard}
            onPress={() => safeNavigate(['PersonalDetailsScreen'], { user: currentUser })}
          >
            <ProfileAvatar uri={customerAvatar} name={customerName} style={styles.profileAvatar} />

            <View style={styles.profileInfo}>
              <Text style={styles.profileName} numberOfLines={1}>
                {customerName}
              </Text>

              <View style={styles.verifiedBadge}>
                <Ionicons
                  name="checkmark-circle"
                  size={isTinyPhone ? 14 : 16}
                  color={COLORS.green}
                />
                <Text style={styles.verifiedText} numberOfLines={1}>
                  Verified Customer
                </Text>
              </View>

              <View style={styles.infoRow}>
                <Ionicons
                  name="call-outline"
                  size={isTinyPhone ? 15 : 17}
                  color={COLORS.navIcon}
                />
                <Text style={styles.infoText} numberOfLines={1}>
                  {customerPhone}
                </Text>
              </View>

              <View style={styles.infoRow}>
                <Ionicons
                  name="mail-outline"
                  size={isTinyPhone ? 15 : 17}
                  color={COLORS.navIcon}
                />
                <Text style={styles.infoText} numberOfLines={1}>
                  {customerEmail}
                </Text>
              </View>
            </View>

            <Ionicons
              name="chevron-forward"
              size={isTinyPhone ? 22 : 25}
              color="#7D879A"
            />
          </TouchableOpacity>

          <View style={styles.statsRow}>
            {stats.map((item, index) => (
              <TouchableOpacity
                key={item.id}
                activeOpacity={0.84}
                style={[
                  styles.statCard,
                  index !== stats.length - 1 && styles.statCardGap,
                ]}
                onPress={() => safeNavigate(item.routes)}
              >
                <View style={[styles.statIconWrap, { backgroundColor: item.bg }]}>
                  <Ionicons
                    name={item.icon}
                    size={isTinyPhone ? 20 : 24}
                    color={item.iconColor}
                  />
                </View>

                <Text style={styles.statCount}>{item.count}</Text>
                <Text style={styles.statLabel} numberOfLines={1}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.sectionTitle}>Account</Text>

          <View style={styles.menuCard}>
            {accountItems.map((item, index) => (
              <MenuRow
                key={item.id}
                item={item}
                isLast={index === accountItems.length - 1}
                onPress={() => handleMenuPress(item)}
              />
            ))}
          </View>

          <ChangePasswordProfileButton navigation={navigation} />

          <Text style={styles.sectionTitle}>Preferences & Support</Text>

          <View style={styles.menuCard}>
            {supportItems.map((item, index) => (
              <MenuRow
                key={item.id}
                item={item}
                isLast={index === supportItems.length - 1}
                onPress={() => handleMenuPress(item)}
              />
            ))}
          </View>
        </ScrollView>

        <View style={styles.bottomNavigationContainer}>
          <CustomerBottomNavigation navigation={navigation} activeTab="Profile" />
        </View>

        {toast ? (
          <View style={styles.toast}>
            <Text style={styles.toastText}>{toast}</Text>
          </View>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

function ProfileAvatar({ uri, name, style }) {
  const cleanUri = String(uri || '').trim();
  if (cleanUri) return <Image source={{ uri: cleanUri }} style={style} />;
  return (
    <View style={[style, styles.avatarFallback]}>
      <Text style={styles.avatarFallbackText}>{String(name || 'C').slice(0, 1).toUpperCase()}</Text>
    </View>
  );
}

function buildCustomerForm(source = {}) {
  const incomingUser = normalizeProfile(source || {}, DEFAULT_USER);
  return {
    name: getDisplayName(incomingUser, 'Customer'),
    phone: getDisplayPhone(incomingUser, ''),
    email: getDisplayEmail(incomingUser, ''),
    customerId: getDisplayCustomerId(incomingUser, ''),
    alternatePhone: incomingUser?.alternatePhone || '',
    dob: incomingUser?.dob || '',
    gender: incomingUser?.gender || '',
    occupation: incomingUser?.occupation || '',
    address: incomingUser?.address || '',
    city: incomingUser?.city || '',
    state: incomingUser?.state || '',
    pincode: incomingUser?.pincode || '',
    idProof: incomingUser?.idProof || '',
    emergencyContact: incomingUser?.emergencyContact || '',
    avatar: incomingUser?.avatar || incomingUser?.profileImage || DEFAULT_USER.avatar,
    role: 'CUSTOMER',
  };
}

export function PersonalDetailsScreen({ navigation, route }) {
  const app = useApp();
  const [isEditing, setIsEditing] = useState(false);
  const [toast, setToast] = useState('');
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState(buildCustomerForm(route?.params?.user || DEFAULT_USER));

  useFocusEffect(
    useCallback(() => {
      let active = true;
      fetchBackendProfile(app).then(result => {
        if (active && result?.ok) setForm(buildCustomerForm(result.data));
      }).catch(async () => {
        const profile = await readStoredAuthProfile(CUSTOMER_PROFILE_KEYS);
        if (active) setForm(buildCustomerForm(profile || route?.params?.user || DEFAULT_USER));
      });
      return () => {
        active = false;
      };
    }, [route?.params?.user])
  );

  const showToast = text => {
    setToast(text);
    setTimeout(() => setToast(''), 1700);
  };

  const updateField = (key, value) => {
    setForm(previous => ({
      ...previous,
      [key]: value,
    }));
  };

  const goBack = () => {
    if (navigation?.canGoBack?.()) {
      navigation.goBack();
      return;
    }

    navigation?.navigate?.('CustomerProfile', { user: form });
  };

  const handleSave = async () => {
    if (!String(form.name || '').trim() || !String(form.phone || '').trim() || !String(form.email || '').trim()) {
      showToast('Name, mobile number and email are required');
      return;
    }

    setSaving(true);
    const result = await saveBackendProfile({
      name: form.name,
      mobileNumber: form.phone,
      email: form.email,
      alternatePhone: form.alternatePhone,
      dob: form.dob,
      gender: form.gender,
      occupation: form.occupation,
      address: form.address,
      city: form.city,
      state: form.state,
      pincode: form.pincode,
      idProof: form.idProof,
      emergencyContact: form.emergencyContact,
      avatarUrl: form.avatar,
    }, app);
    setSaving(false);

    if (!result?.ok) {
      showToast(result?.message || 'Unable to save personal details');
      return;
    }

    setForm(buildCustomerForm(result.data));
    setIsEditing(false);
    showToast('Personal details saved in database');
  };

  const handlePickAvatar = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      showToast('Gallery permission is required');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (result.canceled) return;
    const uri = result.assets?.[0]?.uri;
    if (!uri) return;

    const saved = await saveBackendProfile({ avatarUrl: uri }, app);
    if (!saved.ok) {
      showToast(saved.message || 'Unable to update profile image');
      return;
    }
    setForm(buildCustomerForm(saved.data));
    showToast('Profile image saved');
  };

  const handleEditToggle = () => {
    if (isEditing) {
      handleSave();
      return;
    }

    setIsEditing(true);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />

      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.screen}>
          <View pointerEvents="none" style={styles.topWatermark} />

          <View style={styles.header}>
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={goBack}
              style={styles.backButton}
            >
              <Ionicons
                name="arrow-back"
                size={isTinyPhone ? 24 : 27}
                color={COLORS.teal}
              />
            </TouchableOpacity>

            <Image source={LOGO} style={styles.logo} resizeMode="contain" />

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleEditToggle}
              style={styles.headerEditButton}
            >
              <Ionicons
                name={isEditing ? 'checkmark' : 'create-outline'}
                size={isTinyPhone ? 20 : 22}
                color={isEditing ? COLORS.green : COLORS.primary}
              />
            </TouchableOpacity>

            <ProfileAvatar uri={form.avatar} name={form.name} style={styles.headerAvatar} />
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.detailsScrollContent}
          >
            <View style={styles.detailsHeroCard}>
              <View style={styles.detailsAvatarWrap}>
                <ProfileAvatar uri={form.avatar} name={form.name} style={styles.detailsAvatar} />

                <TouchableOpacity
                  activeOpacity={0.82}
                  style={styles.cameraButton}
                  onPress={handlePickAvatar}
                >
                  <Ionicons name="camera" size={17} color={COLORS.white} />
                </TouchableOpacity>
              </View>

              <Text style={styles.detailsName} numberOfLines={1}>
                {form.name}
              </Text>

              <View style={styles.customerIdBadge}>
                <Ionicons name="id-card-outline" size={15} color={COLORS.teal} />
                <Text style={styles.customerIdText}>{form.customerId}</Text>
              </View>

              <View style={styles.verifiedLargeBadge}>
                <Ionicons name="shield-checkmark" size={16} color={COLORS.green} />
                <Text style={styles.verifiedLargeText}>Verified Customer Profile</Text>
              </View>
            </View>

            <View style={styles.detailsTopActions}>
              <TouchableOpacity
                activeOpacity={0.85}
                style={[
                  styles.editProfileButton,
                  isEditing && styles.saveProfileButton,
                ]}
                onPress={handleEditToggle}
              >
                <Ionicons
                  name={isEditing ? 'checkmark-circle-outline' : 'create-outline'}
                  size={19}
                  color={COLORS.white}
                />
                <Text style={styles.editProfileButtonText}>
                  {saving ? 'Saving...' : isEditing ? 'Save Details' : 'Edit Details'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.cancelEditButton}
                onPress={() => {
                  setIsEditing(false);
                  showToast('Changes cancelled');
                }}
              >
                <Ionicons name="close-circle-outline" size={19} color={COLORS.danger} />
                <Text style={styles.cancelEditText}>Cancel</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.sectionTitle}>Basic Information</Text>

            <View style={styles.formCard}>
              <InputRow
                label="Full Name"
                icon="person-outline"
                value={form.name}
                editable={isEditing}
                onChangeText={value => updateField('name', value)}
              />

              <InputRow
                label="Mobile Number"
                icon="call-outline"
                value={form.phone}
                editable={isEditing}
                keyboardType="phone-pad"
                onChangeText={value => updateField('phone', value)}
              />

              <InputRow
                label="Email Address"
                icon="mail-outline"
                value={form.email}
                editable={isEditing}
                keyboardType="email-address"
                onChangeText={value => updateField('email', value)}
              />

              <InputRow
                label="Alternate Number"
                icon="call-outline"
                value={form.alternatePhone}
                editable={isEditing}
                keyboardType="phone-pad"
                onChangeText={value => updateField('alternatePhone', value)}
              />

              <InputRow
                label="Date of Birth"
                icon="calendar-outline"
                value={form.dob}
                editable={isEditing}
                onChangeText={value => updateField('dob', value)}
              />

              <InputRow
                label="Gender"
                icon="male-female-outline"
                value={form.gender}
                editable={isEditing}
                onChangeText={value => updateField('gender', value)}
                isLast
              />
            </View>

            <Text style={styles.sectionTitle}>Address Details</Text>

            <View style={styles.formCard}>
              <InputRow
                label="Address"
                icon="home-outline"
                value={form.address}
                editable={isEditing}
                onChangeText={value => updateField('address', value)}
                multiline
              />

              <InputRow
                label="City"
                icon="location-outline"
                value={form.city}
                editable={isEditing}
                onChangeText={value => updateField('city', value)}
              />

              <InputRow
                label="State"
                icon="map-outline"
                value={form.state}
                editable={isEditing}
                onChangeText={value => updateField('state', value)}
              />

              <InputRow
                label="Pincode"
                icon="pin-outline"
                value={form.pincode}
                editable={isEditing}
                keyboardType="number-pad"
                onChangeText={value => updateField('pincode', value)}
                isLast
              />
            </View>

            <Text style={styles.sectionTitle}>Other Details</Text>

            <View style={styles.formCard}>
              <InputRow
                label="Occupation"
                icon="briefcase-outline"
                value={form.occupation}
                editable={isEditing}
                onChangeText={value => updateField('occupation', value)}
              />

              <InputRow
                label="ID Proof"
                icon="card-outline"
                value={form.idProof}
                editable={isEditing}
                onChangeText={value => updateField('idProof', value)}
              />

              <InputRow
                label="Emergency Contact"
                icon="call-outline"
                value={form.emergencyContact}
                editable={isEditing}
                keyboardType="phone-pad"
                onChangeText={value => updateField('emergencyContact', value)}
                isLast
              />
            </View>

            <View style={styles.secureInfoBox}>
              <View style={styles.secureInfoIcon}>
                <Ionicons name="lock-closed-outline" size={22} color={COLORS.green} />
              </View>

              <View style={styles.secureInfoTextBox}>
                <Text style={styles.secureInfoTitle}>Secure Profile</Text>
                <Text style={styles.secureInfoSubtitle}>
                  Your personal details are used only for booking, support and document verification.
                </Text>
              </View>
            </View>
          </ScrollView>

          <View style={styles.bottomNavigationContainer}>
            <CustomerBottomNavigation navigation={navigation} activeTab="Profile" />
          </View>

          {toast ? (
            <View style={styles.toast}>
              <Text style={styles.toastText}>{toast}</Text>
            </View>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function InputRow({
  label,
  icon,
  value,
  editable,
  onChangeText,
  keyboardType = 'default',
  multiline = false,
  isLast = false,
}) {
  return (
    <View style={[styles.inputRow, isLast && styles.inputRowLast]}>
      <View style={styles.inputLabelRow}>
        <Ionicons name={icon} size={isTinyPhone ? 18 : 20} color={COLORS.teal} />
        <Text style={styles.inputLabel}>{label}</Text>
      </View>

      <TextInput
        value={value}
        editable={editable}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        multiline={multiline}
        placeholder={`Enter ${label}`}
        placeholderTextColor="#9AA5B8"
        style={[
          styles.inputValue,
          editable && styles.inputValueEditable,
          multiline && styles.multilineInput,
        ]}
      />
    </View>
  );
}

function MenuRow({ item, isLast, onPress }) {
  return (
    <TouchableOpacity activeOpacity={0.75} onPress={onPress}>
      <View style={[styles.menuRow, !isLast && styles.menuBorder]}>
        <View
          style={[
            styles.menuIconBox,
            item.isLogout && styles.logoutIconBox,
          ]}
        >
          <Ionicons
            name={item.icon}
            size={isTinyPhone ? 23 : 26}
            color={item.color}
          />
        </View>

        <View style={styles.menuTextBox}>
          <Text
            style={[styles.menuTitle, item.isLogout && styles.logoutTitle]}
            numberOfLines={1}
          >
            {item.title}
          </Text>

          <Text style={styles.menuSubtitle} numberOfLines={1}>
            {item.subtitle}
          </Text>
        </View>

        <Ionicons
          name={item.isLogout ? 'log-out-outline' : 'chevron-forward'}
          size={isTinyPhone ? 21 : 24}
          color={item.isLogout ? COLORS.danger : '#7D879A'}
        />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.white,
  },

  keyboardView: {
    flex: 1,
  },

  screen: {
    flex: 1,
    width: '100%',
    maxWidth: 430,
    alignSelf: 'center',
    backgroundColor: COLORS.white,
    overflow: 'hidden',
  },

  topWatermark: {
    position: 'absolute',
    top: 0,
    right: -35,
    width: isTinyPhone ? 165 : 210,
    height: isTinyPhone ? 115 : 145,
    backgroundColor: '#E4F9FC',
    borderBottomLeftRadius: 180,
    opacity: 0.85,
  },

  header: {
    height: isTinyPhone ? 70 : 78,
    paddingTop: Platform.OS === 'android' ? 6 : 0,
    paddingHorizontal: isTinyPhone ? 12 : isSmallPhone ? 14 : 18,
    flexDirection: 'row',
    alignItems: 'center',
  },

  backButton: {
    width: isTinyPhone ? 34 : 38,
    height: isTinyPhone ? 34 : 38,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: isTinyPhone ? 4 : 6,
    backgroundColor: '#F3FAFB',
  },

  logo: {
    flex: 1,
    height: isTinyPhone ? 42 : 48,
    maxWidth: isTinyPhone ? 180 : 230,
  },

  notificationButton: {
    width: isTinyPhone ? 36 : 40,
    height: isTinyPhone ? 36 : 40,
    borderRadius: isTinyPhone ? 18 : 20,
    backgroundColor: '#F3FAFB',
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: isTinyPhone ? 5 : 7,
  },

  notificationDot: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.danger,
    borderWidth: 1,
    borderColor: COLORS.white,
  },

  headerEditButton: {
    width: isTinyPhone ? 36 : 40,
    height: isTinyPhone ? 36 : 40,
    borderRadius: isTinyPhone ? 18 : 20,
    backgroundColor: '#F3FAFB',
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: isTinyPhone ? 5 : 7,
  },

  headerAvatar: {
    width: isTinyPhone ? 39 : 44,
    height: isTinyPhone ? 39 : 44,
    borderRadius: isTinyPhone ? 19.5 : 22,
    borderWidth: 2,
    borderColor: COLORS.white,
    marginLeft: isTinyPhone ? 6 : 8,
  },

  scrollContent: {
    paddingHorizontal: isTinyPhone ? 12 : isSmallPhone ? 14 : 18,
    paddingBottom: Platform.OS === 'ios' ? 118 : 105,
  },

  detailsScrollContent: {
    paddingHorizontal: isTinyPhone ? 12 : isSmallPhone ? 14 : 18,
    paddingBottom: Platform.OS === 'ios' ? 128 : 115,
  },

  avatarFallback: { alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.softTeal },
  avatarFallbackText: { color: COLORS.primary, fontSize: 18, fontWeight: '900' },

  profileCard: {
    minHeight: isTinyPhone ? 118 : 132,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    paddingHorizontal: isTinyPhone ? 10 : 14,
    paddingVertical: isTinyPhone ? 12 : 15,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 11,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },

  profileAvatar: {
    width: isTinyPhone ? 72 : isSmallPhone ? 82 : 92,
    height: isTinyPhone ? 72 : isSmallPhone ? 82 : 92,
    borderRadius: isTinyPhone ? 36 : isSmallPhone ? 41 : 46,
    borderWidth: isTinyPhone ? 3 : 4,
    borderColor: '#F6F8FB',
    marginRight: isTinyPhone ? 9 : 12,
  },

  profileInfo: {
    flex: 1,
    minWidth: 0,
  },

  profileName: {
    fontSize: isTinyPhone ? 20 : isSmallPhone ? 23 : 26,
    color: COLORS.primary,
    fontWeight: '900',
    marginBottom: isTinyPhone ? 5 : 7,
  },

  verifiedBadge: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E9F8ED',
    borderRadius: 8,
    paddingHorizontal: isTinyPhone ? 6 : 8,
    paddingVertical: isTinyPhone ? 3 : 4,
    marginBottom: isTinyPhone ? 5 : 6,
  },

  verifiedText: {
    flexShrink: 1,
    color: COLORS.green,
    fontSize: isTinyPhone ? 11.5 : 13,
    fontWeight: '800',
    marginLeft: 4,
  },

  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: isTinyPhone ? 4 : 6,
  },

  infoText: {
    flex: 1,
    fontSize: isTinyPhone ? 12 : isSmallPhone ? 13 : 14,
    color: COLORS.text,
    marginLeft: 7,
    fontWeight: '600',
  },

  statsRow: {
    flexDirection: 'row',
    marginTop: isTinyPhone ? 14 : 18,
  },

  statCard: {
    flex: 1,
    minHeight: isTinyPhone ? 98 : isSmallPhone ? 108 : 116,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: isTinyPhone ? 10 : 13,
    paddingHorizontal: 4,
    shadowColor: '#000',
    shadowOpacity: 0.07,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },

  statCardGap: {
    marginRight: isTinyPhone ? 8 : 10,
  },

  statIconWrap: {
    width: isTinyPhone ? 39 : 46,
    height: isTinyPhone ? 39 : 46,
    borderRadius: isTinyPhone ? 19.5 : 23,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: isTinyPhone ? 7 : 9,
  },

  statCount: {
    fontSize: isTinyPhone ? 24 : isSmallPhone ? 27 : 29,
    color: COLORS.primary,
    fontWeight: '900',
    lineHeight: isTinyPhone ? 28 : 32,
  },

  statLabel: {
    fontSize: isTinyPhone ? 12.5 : isSmallPhone ? 14 : 15,
    color: COLORS.text,
    fontWeight: '700',
    marginTop: 2,
    textAlign: 'center',
  },

  sectionTitle: {
    fontSize: isTinyPhone ? 19 : isSmallPhone ? 21 : 23,
    fontWeight: '900',
    color: COLORS.primary,
    marginTop: isTinyPhone ? 20 : 24,
    marginBottom: 9,
  },

  menuCard: {
    borderRadius: 17,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    paddingHorizontal: isTinyPhone ? 9 : 12,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },

  menuRow: {
    minHeight: isTinyPhone ? 67 : 74,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: isTinyPhone ? 9 : 11,
  },

  menuBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },

  menuIconBox: {
    width: isTinyPhone ? 42 : 48,
    height: isTinyPhone ? 42 : 48,
    borderRadius: isTinyPhone ? 21 : 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: isTinyPhone ? 7 : 9,
    backgroundColor: '#F3FAFB',
  },

  logoutIconBox: {
    backgroundColor: COLORS.softRed,
  },

  menuTextBox: {
    flex: 1,
    minWidth: 0,
  },

  menuTitle: {
    fontSize: isTinyPhone ? 15 : isSmallPhone ? 16 : 17,
    fontWeight: '900',
    color: COLORS.primary,
    marginBottom: isTinyPhone ? 3 : 4,
  },

  logoutTitle: {
    color: COLORS.danger,
  },

  menuSubtitle: {
    fontSize: isTinyPhone ? 11.5 : isSmallPhone ? 12.5 : 13.5,
    lineHeight: isTinyPhone ? 16 : 18,
    color: COLORS.muted,
    fontWeight: '600',
  },

  detailsHeroCard: {
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    paddingHorizontal: isTinyPhone ? 15 : 18,
    paddingVertical: isTinyPhone ? 18 : 22,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 11,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },

  detailsAvatarWrap: {
    width: isTinyPhone ? 92 : 104,
    height: isTinyPhone ? 92 : 104,
    borderRadius: isTinyPhone ? 46 : 52,
    marginBottom: 12,
  },

  detailsAvatar: {
    width: '100%',
    height: '100%',
    borderRadius: isTinyPhone ? 46 : 52,
    borderWidth: 4,
    borderColor: '#F6F8FB',
  },

  cameraButton: {
    position: 'absolute',
    right: 2,
    bottom: 2,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.teal,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: COLORS.white,
  },

  detailsName: {
    color: COLORS.primary,
    fontSize: isTinyPhone ? 22 : isSmallPhone ? 24 : 27,
    fontWeight: '900',
    textAlign: 'center',
  },

  customerIdBadge: {
    marginTop: 8,
    borderRadius: 999,
    backgroundColor: COLORS.softTeal,
    paddingHorizontal: 12,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
  },

  customerIdText: {
    color: COLORS.teal,
    fontSize: isTinyPhone ? 11.5 : 12.5,
    fontWeight: '900',
    marginLeft: 5,
  },

  verifiedLargeBadge: {
    marginTop: 10,
    borderRadius: 999,
    backgroundColor: COLORS.softGreen,
    paddingHorizontal: 12,
    paddingVertical: 7,
    flexDirection: 'row',
    alignItems: 'center',
  },

  verifiedLargeText: {
    color: COLORS.green,
    fontSize: isTinyPhone ? 11.5 : 13,
    fontWeight: '900',
    marginLeft: 6,
  },

  detailsTopActions: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: -4,
  },

  editProfileButton: {
    flex: 1,
    height: isTinyPhone ? 46 : 50,
    marginHorizontal: 4,
    borderRadius: 15,
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },

  saveProfileButton: {
    backgroundColor: COLORS.green,
  },

  editProfileButtonText: {
    color: COLORS.white,
    fontSize: isTinyPhone ? 13 : 14.5,
    fontWeight: '900',
    marginLeft: 7,
  },

  cancelEditButton: {
    flex: 1,
    height: isTinyPhone ? 46 : 50,
    marginHorizontal: 4,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#FFD1D1',
    backgroundColor: COLORS.white,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },

  cancelEditText: {
    color: COLORS.danger,
    fontSize: isTinyPhone ? 13 : 14.5,
    fontWeight: '900',
    marginLeft: 7,
  },

  formCard: {
    borderRadius: 17,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    paddingHorizontal: isTinyPhone ? 10 : 12,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },

  inputRow: {
    minHeight: isTinyPhone ? 73 : 80,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingVertical: isTinyPhone ? 10 : 12,
  },

  inputRowLast: {
    borderBottomWidth: 0,
  },

  inputLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 7,
  },

  inputLabel: {
    marginLeft: 7,
    color: COLORS.primary,
    fontSize: isTinyPhone ? 12.5 : 13.5,
    fontWeight: '900',
  },

  inputValue: {
    minHeight: isTinyPhone ? 36 : 40,
    borderRadius: 12,
    backgroundColor: '#F7FAFE',
    borderWidth: 1,
    borderColor: '#EEF2F7',
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'ios' ? 10 : 7,
    color: COLORS.text,
    fontSize: isTinyPhone ? 13 : 14.5,
    fontWeight: '700',
  },

  inputValueEditable: {
    backgroundColor: COLORS.white,
    borderColor: COLORS.teal,
  },

  multilineInput: {
    minHeight: 64,
    textAlignVertical: 'top',
  },

  secureInfoBox: {
    marginTop: 16,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: '#BFE8C9',
    backgroundColor: '#F4FFF7',
    padding: isTinyPhone ? 12 : 14,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },

  secureInfoIcon: {
    width: isTinyPhone ? 40 : 44,
    height: isTinyPhone ? 40 : 44,
    borderRadius: isTinyPhone ? 20 : 22,
    backgroundColor: COLORS.softGreen,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },

  secureInfoTextBox: {
    flex: 1,
  },

  secureInfoTitle: {
    color: COLORS.green,
    fontSize: isTinyPhone ? 14.5 : 16,
    fontWeight: '900',
    marginBottom: 4,
  },

  secureInfoSubtitle: {
    color: COLORS.text,
    fontSize: isTinyPhone ? 12 : 13.2,
    lineHeight: isTinyPhone ? 18 : 20,
    fontWeight: '600',
  },

  bottomNavigationContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: COLORS.white,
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