
import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  ImageBackground,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  SafeAreaView,
  Platform,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import CustomerBottomNavigation from '../../navigation/CustomerBottomNavigation';
import { useApp } from '../../context/AppContext';

const { width } = Dimensions.get('window');

const HOME_LOGO = require('../../assets/images/homelogo.png');
const HOME_BANNER = require('../../assets/images/customerhomebanner.png');

const isTiny = width <= 330;
const isSmall = width <= 360;
const isMedium = width <= 390;

const H_PADDING = isTiny ? 12 : 15;
const QUICK_GAP = isTiny ? 7 : 9;
const QUICK_CARD_WIDTH = (width - H_PADDING * 2 - QUICK_GAP * 3) / 4;
const FEATURED_CARD_WIDTH = isTiny ? 178 : isSmall ? 190 : isMedium ? 202 : 214;

const COLORS = {
  navy: '#07337F',
  darkNavy: '#061E54',
  white: '#FFFFFF',
  bg: '#FFFFFF',
  card: '#FFFFFF',
  muted: '#5F6876',
  border: '#E4EAF3',
  green: '#159620',
  greenSoft: '#EAF8ED',
  teal: '#07839C',
  tealSoft: '#EAFBFC',
  blue: '#0B57C2',
  blueSoft: '#EAF2FF',
  orange: '#D98200',
  orangeSoft: '#FFF4DE',
  red: '#E92014',
  redSoft: '#FDECEC',
  purple: '#6941C6',
  purpleSoft: '#F4ECFF',
  shadow: '#0A2E68',
};

const DEFAULT_IMAGE =
  'https://placehold.co/900x560/EFF6FF/082B5F/png?text=Aurov+Realty';

function clean(value, fallback = '') {
  if (value === undefined || value === null) return fallback;
  return String(value).trim() || fallback;
}

function parseAmount(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;

  const amount = Number(
    String(value || '')
      .replace(/,/g, '')
      .replace(/[^\d.]/g, '')
  );

  return Number.isFinite(amount) ? amount : 0;
}

function formatINR(value, fallback = 'Price on request') {
  if (typeof value === 'string' && value.includes('₹')) return value;

  const amount = parseAmount(value);

  if (!amount) return fallback;

  return `₹${amount.toLocaleString('en-IN')}`;
}

function getImageSource(image) {
  if (!image) return { uri: DEFAULT_IMAGE };
  if (typeof image === 'string') return { uri: image.trim() || DEFAULT_IMAGE };
  if (image && typeof image === 'object' && 'uri' in image && !String(image.uri || '').trim()) return { uri: DEFAULT_IMAGE };
  return image;
}

function isCustomerRole(role) {
  const r = String(role || '').toUpperCase().replace(/[^A-Z]/g, '_');
  return r === 'CUSTOMER' || r.includes('CUSTOMER');
}

function getAuthCustomerUser(app) {
  // Only return auth.user when the logged-in role is actually a customer
  if (isCustomerRole(app?.auth?.role)) return app?.auth?.user || null;
  return null;
}

function getUserId(app, user = {}) {
  const authUser = getAuthCustomerUser(app);
  return (
    user.id ||
    authUser?.id ||
    app?.profiles?.customer?.id ||
    app?.profiles?.customer?.phone ||
    'CUSTOMER-LOCAL'
  );
}

function getUserPhone(app, user = {}) {
  const authUser = getAuthCustomerUser(app);
  return (
    user.phone ||
    user.mobile ||
    authUser?.phone ||
    authUser?.mobile ||
    app?.profiles?.customer?.phone ||
    app?.profiles?.customer?.mobile ||
    ''
  );
}

function getUserName(app, user = {}) {
  const authUser = getAuthCustomerUser(app);
  // Only use the passed-in user.name if the user is a customer (not an employee/OH/MD)
  const passedName = isCustomerRole(user?.role) ? user.name : null;
  return (
    passedName ||
    authUser?.name ||
    app?.profiles?.customer?.name ||
    'Customer'
  );
}

function getProfileImage(app, user = {}) {
  const authUser = getAuthCustomerUser(app);
  const passedImage = isCustomerRole(user?.role)
    ? (user.avatar || user.profileImage)
    : null;
  return (
    passedImage ||
    authUser?.avatar ||
    authUser?.profileImage ||
    app?.profiles?.customer?.avatar ||
    app?.profiles?.customer?.profileImage ||
    ''
  );
}

function getCategoryFromVenture(venture = {}) {
  const text = `${venture.category || ''} ${venture.type || ''} ${
    venture.layoutView || ''
  } ${venture.title || ''} ${venture.name || ''}`.toLowerCase();

  if (text.includes('flat') || text.includes('apartment')) return 'Flats';
  if (text.includes('villa')) return 'Villas';

  return 'Farm Plots';
}

function getCategoryIcon(category) {
  if (category === 'Villas') return 'home-outline';
  if (category === 'Flats') return 'business-outline';
  return 'leaf-outline';
}

function getCategoryColor(category) {
  if (category === 'Villas') return COLORS.teal;
  if (category === 'Flats') return COLORS.navy;
  return COLORS.green;
}

function getVentureImage(venture = {}) {
  return (
    venture.images?.[0] ||
    venture.image ||
    venture.layoutImage ||
    venture.photo ||
    venture.banner ||
    DEFAULT_IMAGE
  );
}

function getVenturePrice(venture = {}) {
  if (venture.price) return venture.price;

  const unit = venture.units?.find(item => item.price || item.totalPropertyValue);

  return unit?.price || unit?.totalPropertyValue || 'Price on request';
}

function getVentureStatusConfig(venture = {}) {
  const status = clean(venture.status, 'Active').toLowerCase();

  if (status.includes('ready') || status.includes('active')) {
    return {
      label: status.includes('ready') ? 'READY' : 'ACTIVE',
      color: COLORS.green,
      bg: COLORS.greenSoft,
    };
  }

  if (status.includes('premium')) {
    return {
      label: 'PREMIUM',
      color: COLORS.orange,
      bg: COLORS.orangeSoft,
    };
  }

  if (status.includes('sold') || status.includes('booked')) {
    return {
      label: 'SOLD OUT',
      color: COLORS.red,
      bg: COLORS.redSoft,
    };
  }

  return {
    label: clean(venture.status, 'ACTIVE').toUpperCase(),
    color: COLORS.blue,
    bg: COLORS.blueSoft,
  };
}

function normalizeVenture(venture = {}) {
  const category = getCategoryFromVenture(venture);

  return {
    ...venture,
    id: venture.id || venture.ventureId || `VENTURE-${venture.title || venture.name}`,
    title: clean(venture.title || venture.name, 'Untitled Venture'),
    name: clean(venture.name || venture.title, 'Untitled Venture'),
    category,
    type:
      venture.type ||
      (category === 'Flats'
        ? 'Residential Flats'
        : category === 'Villas'
          ? 'Villas'
          : 'Farm Plots'),
    location: clean(venture.location, 'Location not added'),
    price: getVenturePrice(venture),
    approval: clean(venture.rera || venture.approval, 'RERA\nAPPROVED'),
    image: getVentureImage(venture),
    statusConfig: getVentureStatusConfig(venture),
    units: Array.isArray(venture.units) ? venture.units : [],
  };
}

function getCustomerBookings(app, customerId, customerPhone) {
  const fromGetter = app.getBookingsByCustomer?.(customerId);

  const source = Array.isArray(fromGetter) && fromGetter.length
    ? fromGetter
    : app.bookings || [];

  return source.filter(booking => {
    if (customerId === 'CUSTOMER-LOCAL') return true;

    const idMatch = booking.customerId === customerId;
    const phoneMatch =
      customerPhone &&
      (booking.customerPhone === customerPhone ||
        booking.phone === customerPhone ||
        booking.customer?.phone === customerPhone ||
        booking.customer?.mobile === customerPhone);

    return idMatch || phoneMatch;
  });
}


function getCustomerSiteVisits(app, customerId, customerPhone) {
  const source = app.siteVisits || [];

  return source.filter(visit => {
    if (customerId === 'CUSTOMER-LOCAL') return true;

    const idMatch =
      visit.customerId === customerId ||
      visit.customerUserId === customerId ||
      visit.userId === customerId;

    const phoneMatch =
      customerPhone &&
      (visit.customerPhone === customerPhone ||
        visit.phone === customerPhone ||
        visit.mobile === customerPhone ||
        visit.customer?.phone === customerPhone ||
        visit.customer?.mobile === customerPhone);

    return idMatch || phoneMatch;
  });
}

function getCustomerDocuments(app, customerId) {
  const fromGetter = app.getSavedDocumentsByCustomer?.(customerId);

  if (Array.isArray(fromGetter)) return fromGetter;

  const savedIds = (app.savedDocuments || [])
    .filter(item => item.customerId === customerId || customerId === 'CUSTOMER-LOCAL')
    .map(item => item.documentId);

  return (app.documents || []).filter(document => savedIds.includes(document.id));
}

function getCustomerNotificationCount(app, customerId) {
  const fromGetter = app.getNotifications?.({ role: 'customer', userId: customerId });

  const notifications = Array.isArray(fromGetter)
    ? fromGetter
    : (app.notifications || []).filter(item => {
        const roleMatch = !item.role || item.role === 'customer';
        const userMatch = !item.userId || item.userId === customerId || customerId === 'CUSTOMER-LOCAL';
        return roleMatch && userMatch;
      });

  return notifications.filter(item => !item.read).length;
}

function formatBookingDate(value) {
  if (!value) return 'Recently';

  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) return String(value);

  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function getBookingStatusLabel(booking = {}) {
  const status = String(booking.status || '').toUpperCase();
  const paymentStatus = String(booking.paymentStatus || '').toUpperCase();

  if (status === 'PENDING_ADMIN_APPROVAL') return 'OPERATIONS REVIEW';
  if (status === 'ADMIN_APPROVED' || paymentStatus === 'WAITING_10_PERCENT') return 'PAY AMOUNT';
  if (status === 'PAYMENT_UPLOADED' || paymentStatus === 'PENDING_VERIFICATION') return 'VERIFYING';
  if (status === 'CONFIRMED' || status === 'BOOKED' || paymentStatus === '10_PERCENT_VERIFIED') return 'CONFIRMED';
  if (status === 'REJECTED') return 'REJECTED';

  return clean(booking.stage || booking.status, 'REQUESTED').toUpperCase();
}

function getBookingStatusColor(label) {
  if (label === 'CONFIRMED') {
    return {
      bg: COLORS.greenSoft,
      color: COLORS.green,
    };
  }

  if (label === 'REJECTED') {
    return {
      bg: COLORS.redSoft,
      color: COLORS.red,
    };
  }

  if (label === 'PAY AMOUNT' || label === 'VERIFYING' || label === 'OPERATIONS REVIEW') {
    return {
      bg: COLORS.orangeSoft,
      color: COLORS.orange,
    };
  }

  return {
    bg: COLORS.blueSoft,
    color: COLORS.blue,
  };
}

function normalizeRecentBooking(app, booking = {}) {
  const venture = app.getVentureById?.(booking.ventureId) || booking.venture || {};
  const unit = app.getUnitById?.(booking.unitId) || booking.unit || booking.unitDetails || {};
  const statusLabel = getBookingStatusLabel(booking);
  const statusColor = getBookingStatusColor(statusLabel);

  const paidAmount =
    booking.paidAmount ||
    booking.tenPercentAmount ||
    booking.totalPropertyValue ||
    booking.totalValue ||
    unit.price ||
    unit.totalPropertyValue ||
    '';

  return {
    id: booking.id,
    title:
      venture.title ||
      venture.name ||
      booking.ventureName ||
      booking.projectTitle ||
      'Selected Venture',
    unitNumber:
      unit.unitNumber ||
      unit.no ||
      booking.unitNumber ||
      booking.unitNo ||
      '-',
    date: formatBookingDate(booking.updatedAt || booking.createdAt || booking.bookedOn),
    amount: formatINR(paidAmount, booking.tenPercentText || 'Amount pending'),
    status: statusLabel,
    statusColor,
    savedText:
      Array.isArray(booking.documents) && booking.documents.length
        ? `${booking.documents.length} document${booking.documents.length > 1 ? 's' : ''} uploaded`
        : 'Documents pending',
    image:
      unit.images?.[0] ||
      venture.images?.[0] ||
      venture.image ||
      venture.layoutImage ||
      DEFAULT_IMAGE,
    raw: booking,
  };
}

function getRouteNames(navigation) {
  const state = navigation?.getState?.();

  return Array.isArray(state?.routeNames) ? state.routeNames : [];
}

function smartNavigate(navigation, routeNames = [], params = {}) {
  const availableRoutes = getRouteNames(navigation);

  const target =
    routeNames.find(name => availableRoutes.includes(name)) ||
    routeNames[0];

  navigation?.navigate?.(target, params);
}

function SectionHeader({ title, onPress }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>

      {onPress ? (
        <TouchableOpacity activeOpacity={0.85} style={styles.viewAllRow} onPress={onPress}>
          <Text style={styles.viewAllText}>View all</Text>
          <Ionicons name="chevron-forward" size={17} color={COLORS.teal} />
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

function EmptyFeaturedCard({ onPress }) {
  return (
    <TouchableOpacity activeOpacity={0.88} style={styles.emptyFeaturedCard} onPress={onPress}>
      <View style={styles.emptyIconBox}>
        <Ionicons name="business-outline" size={32} color={COLORS.navy} />
      </View>

      <Text style={styles.emptyFeaturedTitle}>No ventures added yet</Text>
      <Text style={styles.emptyFeaturedText}>
        Operations-created farm plots, villas and flats will appear here.
      </Text>

      <View style={styles.emptyFeaturedButton}>
        <Text style={styles.emptyFeaturedButtonText}>Explore</Text>
      </View>
    </TouchableOpacity>
  );
}

function FeaturedVentureCard({ item, onPress }) {
  const status = item.statusConfig;

  return (
    <TouchableOpacity activeOpacity={0.92} style={styles.featuredCard} onPress={onPress}>
      <View style={styles.featuredImageBox}>
        <Image source={getImageSource(item.image)} style={styles.featuredImage} resizeMode="cover" />

        <View style={styles.typeBadge}>
          <Text style={styles.typeBadgeText}>{item.category.toUpperCase()}</Text>
        </View>

        <View style={[styles.statusBadge, { backgroundColor: status.bg }]}>
          <View style={[styles.statusDot, { backgroundColor: status.color }]} />
          <Text style={[styles.statusBadgeText, { color: status.color }]} numberOfLines={1}>
            {status.label}
          </Text>
        </View>
      </View>

      <View style={styles.featuredBody}>
        <Text style={styles.featuredTitle} numberOfLines={2}>
          {item.title}
        </Text>

        <View style={styles.cardLocationRow}>
          <Ionicons name="location-outline" size={13} color="#4C5667" />
          <Text style={styles.cardLocationText} numberOfLines={1}>
            {item.location}
          </Text>
        </View>

        <View style={styles.featuredBottom}>
          <View style={styles.priceBlock}>
            <Text style={styles.startingText}>Starting from</Text>
            <Text style={styles.priceText} numberOfLines={1}>
              {formatINR(item.price, item.price)}
            </Text>
          </View>

          <View style={styles.reraBadge}>
            <Text style={styles.reraText}>{item.approval}</Text>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
}

function QuickActionCard({ item, index, onPress }) {
  return (
    <TouchableOpacity
      activeOpacity={0.88}
      style={[
        styles.quickCard,
        index !== 3 && { marginRight: QUICK_GAP },
      ]}
      onPress={onPress}
    >
      <View style={[styles.quickIconBox, { backgroundColor: item.bg }]}>
        <Ionicons
          name={item.icon}
          size={isTiny ? 22 : isSmall ? 24 : 27}
          color={item.iconColor}
        />
      </View>

      <Text style={styles.quickText}>{item.label}</Text>

      {item.count ? (
        <View style={styles.quickCountBadge}>
          <Text style={styles.quickCountText}>{item.count > 99 ? '99+' : item.count}</Text>
        </View>
      ) : null}
    </TouchableOpacity>
  );
}

function RecentBookingCard({ booking, onPress, onDocumentsPress }) {
  if (!booking) {
    return (
      <View style={styles.noBookingCard}>
        <View style={styles.emptyIconBox}>
          <Ionicons name="bookmark-outline" size={30} color={COLORS.navy} />
        </View>

        <View style={{ flex: 1 }}>
          <Text style={styles.noBookingTitle}>No recent booking</Text>
          <Text style={styles.noBookingText}>
            Reserve a plot, flat or villa. Your latest booking status will appear here.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <TouchableOpacity activeOpacity={0.92} style={styles.recentCard} onPress={onPress}>
      <Image source={getImageSource(booking.image)} style={styles.recentImage} resizeMode="cover" />

      <View style={styles.recentInfo}>
        <View style={styles.recentTopRow}>
          <View style={[styles.confirmBadge, { backgroundColor: booking.statusColor.bg }]}>
            <Text style={[styles.confirmText, { color: booking.statusColor.color }]}>
              {booking.status}
            </Text>
          </View>

          <Ionicons name="chevron-forward" size={18} color="#8A94A6" />
        </View>

        <Text style={styles.recentTitle} numberOfLines={1}>
          {booking.title}
        </Text>

        <Text style={styles.bookingIdText} numberOfLines={1}>
          Booking ID: {booking.id}
        </Text>

        <View style={styles.recentMetaRow}>
          <View style={styles.metaChip}>
            <Ionicons name="calendar-outline" size={13} color={COLORS.navy} />
            <Text style={styles.metaChipText} numberOfLines={1}>
              {booking.date}
            </Text>
          </View>

          <View style={styles.metaChip}>
            <Ionicons name="cash-outline" size={13} color={COLORS.navy} />
            <Text style={styles.metaChipText} numberOfLines={1}>
              {booking.amount}
            </Text>
          </View>
        </View>

        <TouchableOpacity activeOpacity={0.85} style={styles.savedDocumentsRow} onPress={onDocumentsPress}>
          <Ionicons name="document-text-outline" size={15} color={COLORS.green} />
          <Text style={styles.savedText} numberOfLines={1}>
            {booking.savedText}
          </Text>
          <Ionicons name="chevron-forward" size={14} color={COLORS.green} />
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
}

export default function CustomerHomeScreen({ navigation, route }) {
  const app = useApp();
  // Only use route.params.user as the customer identity if their role is actually CUSTOMER.
  // If an Operations Head / MD / employee navigates here, their role is not CUSTOMER,
  // so we skip route.params.user and fall back to the customer profile stored in app context.
  const routeUser = route?.params?.user || null;
  const routeIsCustomer = isCustomerRole(routeUser?.role);
  const authCustomer = getAuthCustomerUser(app);
  const storedCustomer = app?.profiles?.customer || null;
  const user = authCustomer || (isCustomerRole(storedCustomer?.role) ? storedCustomer : null) || (routeIsCustomer ? routeUser : null) || {};

  const userId = getUserId(app, user);
  const userPhone = getUserPhone(app, user);
  const userName = getUserName(app, user);
  const profileImage = getProfileImage(app, user);

  const ventures = useMemo(() => {
    const source =
      app.customerVentures?.length
        ? app.customerVentures
        : app.activeVentures?.length
          ? app.activeVentures
          : app.ventures || [];

    return source.map(normalizeVenture);
  }, [app.customerVentures, app.activeVentures, app.ventures]);

  const bookings = useMemo(
    () => getCustomerBookings(app, userId, userPhone),
    [app.bookings, app.payments, app.documents, userId, userPhone]
  );

  const siteVisitBookings = useMemo(
    () => getCustomerSiteVisits(app, userId, userPhone),
    [app.siteVisits, userId, userPhone]
  );

  const savedDocuments = useMemo(
    () => getCustomerDocuments(app, userId),
    [app.savedDocuments, app.documents, userId]
  );

  const notificationCount = useMemo(
    () => getCustomerNotificationCount(app, userId),
    [app.notifications, userId]
  );

  const recentBooking = useMemo(() => {
    const latest = [...bookings].sort((a, b) => {
      const aTime = new Date(a.updatedAt || a.createdAt || 0).getTime();
      const bTime = new Date(b.updatedAt || b.createdAt || 0).getTime();
      return bTime - aTime;
    })[0];

    return latest ? normalizeRecentBooking(app, latest) : null;
  }, [bookings, app.ventures, app.allUnits]);

  const stats = useMemo(() => {
    const farm = ventures.filter(item => item.category === 'Farm Plots').length;
    const villas = ventures.filter(item => item.category === 'Villas').length;
    const flats = ventures.filter(item => item.category === 'Flats').length;

    return [
      {
        label: 'Farm',
        fullLabel: 'Farm Plots',
        value: farm,
        icon: 'leaf-outline',
        color: '#9CF257',
        route: 'ExploreVentures',
        params: { selectedCategory: 'Farm Plots' },
      },
      {
        label: 'Villas',
        fullLabel: 'Villas',
        value: villas,
        icon: 'home-outline',
        color: '#75E5E2',
        route: 'ExploreVentures',
        params: { selectedCategory: 'Villas' },
      },
      {
        label: 'Flats',
        fullLabel: 'Flats',
        value: flats,
        icon: 'business-outline',
        color: '#1ED7F4',
        route: 'ExploreVentures',
        params: { selectedCategory: 'Flats' },
      },
      {
        label: 'Bookings',
        fullLabel: 'Site Visits',
        value: siteVisitBookings.length,
        icon: 'calendar-outline',
        color: '#D6F453',
        route: 'MyBookings',
      },
    ];
  }, [ventures, siteVisitBookings.length]);

  const categories = useMemo(
    () => [
      {
        label: 'Farm Plots',
        icon: 'leaf-outline',
        color: COLORS.green,
        route: 'ExploreVentures',
        params: { selectedCategory: 'Farm Plots' },
      },
      {
        label: 'Villas',
        icon: 'home-outline',
        color: COLORS.teal,
        route: 'ExploreVentures',
        params: { selectedCategory: 'Villas' },
      },
      {
        label: 'Flats',
        icon: 'business-outline',
        color: COLORS.navy,
        route: 'ExploreVentures',
        params: { selectedCategory: 'Flats' },
      },
    ],
    []
  );

  const quickActions = useMemo(
    () => [
      {
        label: 'Browse\nVentures',
        icon: 'business',
        iconColor: COLORS.teal,
        bg: COLORS.tealSoft,
        routeNames: ['ExploreVentures'],
      },
      {
        label: 'My\nBookings',
        icon: 'calendar-outline',
        iconColor: COLORS.navy,
        bg: COLORS.blueSoft,
        routeNames: ['MyBookings'],
        count: siteVisitBookings.length,
      },
      {
        label: 'Wishlist',
        icon: 'heart-outline',
        iconColor: COLORS.red,
        bg: COLORS.redSoft,
        routeNames: ['Wishlist', 'WishlistScreen'],
        count: app.wishlist?.length || 0,
      },
      {
        label: 'Saved\nDocs',
        icon: 'document-text-outline',
        iconColor: COLORS.purple,
        bg: COLORS.purpleSoft,
        routeNames: ['SavedDocumentsScreen', 'SavedDocuments', 'SaveDocumentsScreen'],
        count: savedDocuments.length,
      },
    ],
    [siteVisitBookings.length, app.wishlist, savedDocuments.length]
  );

  const navigateTo = (screenName, params = {}) => {
    navigation?.navigate?.(screenName, params);
  };

  const openVenture = item => {
    navigateTo('VentureDetails', {
      ventureId: item.id,
      venture: item,
      selectedCategory: item.category,
    });
  };

  const openSavedDocuments = () => {
    smartNavigate(
      navigation,
      ['SavedDocumentsScreen', 'SavedDocuments', 'SaveDocumentsScreen'],
      {}
    );
  };

  const openNotifications = () => {
    smartNavigate(
      navigation,
      ['Notifications', 'CustomerNotificationScreen', 'CustomerNotifications'],
      {}
    );
  };

  const openRecentBooking = () => {
    if (!recentBooking) {
      navigateTo('ExploreVentures');
      return;
    }

    navigateTo('BookingDetails', {
      bookingId: recentBooking.id,
      booking: recentBooking.raw,
      source: 'booking',
    });
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />

      <SafeAreaView style={styles.safe}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          <View style={styles.header}>
            <Image source={HOME_LOGO} style={styles.logo} resizeMode="contain" />

            <View style={styles.headerRightActions}>
              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.notificationButton}
                onPress={openNotifications}
              >
                <Ionicons
                  name="notifications-outline"
                  size={isTiny ? 21 : 23}
                  color={COLORS.navy}
                />

                {notificationCount > 0 ? (
                  <View style={styles.notificationBadge}>
                    <Text style={styles.notificationBadgeText}>
                      {notificationCount > 9 ? '9+' : notificationCount}
                    </Text>
                  </View>
                ) : null}
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.profileCircle}
                onPress={() => navigateTo('CustomerProfile')}
              >
                {profileImage ? (
                  <Image source={getImageSource(profileImage)} style={styles.profileImage} />
                ) : (
                  <Ionicons name="person" size={22} color={COLORS.navy} />
                )}
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.welcomeBox}>
            <Text style={styles.welcomeTitle} numberOfLines={1}>
              Welcome back, {userName}! 👋
            </Text>
            <Text style={styles.welcomeSub} numberOfLines={1}>
              Discover farm plots, villas and flats.
            </Text>
          </View>

          <TouchableOpacity
            activeOpacity={0.9}
            style={styles.searchBox}
            onPress={() => navigateTo('ExploreVentures', { focusSearch: true })}
          >
            <View style={styles.searchLeft}>
              <Ionicons name="search-outline" size={21} color="#17213A" />
              <Text style={styles.searchPlaceholder} numberOfLines={1}>
                Search farm plots, villas or flats
              </Text>
            </View>

            <TouchableOpacity
              activeOpacity={0.85}
              style={styles.filterButton}
              onPress={() => navigateTo('ExploreVentures', { openFilters: true })}
            >
              <Ionicons name="options-outline" size={23} color={COLORS.navy} />
            </TouchableOpacity>
          </TouchableOpacity>

          <ImageBackground
            source={HOME_BANNER}
            style={styles.banner}
            imageStyle={styles.bannerImage}
            resizeMode="cover"
          >
            <View style={styles.bannerShade} />

            <View style={styles.bannerInner}>
              <View>
                <Text style={styles.bannerTitle}>
                  Find your place{'\n'}at Aurov
                </Text>

                <Text style={styles.bannerSub}>
                  Farm plots, villas and modern flats{'\n'}across Hyderabad.
                </Text>
              </View>

              <View style={styles.statsRow}>
                {stats.map((item, index) => (
                  <TouchableOpacity
                    key={item.fullLabel}
                    activeOpacity={0.9}
                    style={[
                      styles.statCard,
                      index !== stats.length - 1 && styles.statCardGap,
                    ]}
                    onPress={() => navigateTo(item.route, item.params || {})}
                  >
                    <View style={styles.statTop}>
                      <Ionicons
                        name={item.icon}
                        size={isTiny ? 13 : isSmall ? 14 : 15}
                        color={item.color}
                      />
                      <Text style={styles.statValue}>{item.value}</Text>
                    </View>

                    <Text style={styles.statLabel} numberOfLines={1}>
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </ImageBackground>

          <View style={styles.categoryRow}>
            {categories.map((item, index) => (
              <TouchableOpacity
                key={item.label}
                activeOpacity={0.88}
                style={[
                  styles.categoryChip,
                  index !== categories.length - 1 && styles.categoryGap,
                ]}
                onPress={() => navigateTo(item.route, item.params)}
              >
                <Ionicons name={item.icon} size={15} color={item.color} />
                <Text style={styles.categoryText} numberOfLines={1}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <SectionHeader
            title="Featured Ventures"
            onPress={() => navigateTo('ExploreVentures')}
          />

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.featuredScroll}
          >
            {ventures.length ? (
              ventures.slice(0, 8).map(item => (
                <FeaturedVentureCard
                  key={item.id}
                  item={item}
                  onPress={() => openVenture(item)}
                />
              ))
            ) : (
              <EmptyFeaturedCard onPress={() => navigateTo('ExploreVentures')} />
            )}
          </ScrollView>

          <Text style={styles.sectionTitle}>Quick Actions</Text>

          <View style={styles.quickGrid}>
            {quickActions.map((item, index) => (
              <QuickActionCard
                key={item.label}
                item={item}
                index={index}
                onPress={() => smartNavigate(navigation, item.routeNames)}
              />
            ))}
          </View>

          <SectionHeader
            title="Recent Booking"
            onPress={() => navigateTo('MyBookings')}
          />

          <RecentBookingCard
            booking={recentBooking}
            onPress={openRecentBooking}
            onDocumentsPress={openSavedDocuments}
          />
        </ScrollView>
      </SafeAreaView>

      <CustomerBottomNavigation navigation={navigation} activeTab="Home" />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.white,
  },

  safe: {
    flex: 1,
    backgroundColor: COLORS.white,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) + 3 : 0,
  },

  scrollContent: {
    paddingHorizontal: H_PADDING,
    paddingBottom: Platform.OS === 'ios' ? 112 : 104,
  },

  header: {
    height: isTiny ? 52 : 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  logo: {
    width: isTiny ? 148 : isSmall ? 166 : 188,
    height: isTiny ? 40 : 45,
  },

  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  notificationButton: {
    width: isTiny ? 40 : 44,
    height: isTiny ? 40 : 44,
    borderRadius: 22,
    backgroundColor: '#EEF3FA',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E3EAF3',
    marginRight: 8,
  },

  notificationBadge: {
    position: 'absolute',
    top: isTiny ? 4 : 3,
    right: isTiny ? 4 : 3,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: COLORS.red,
    borderWidth: 2,
    borderColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },

  notificationBadgeText: {
    color: COLORS.white,
    fontSize: 8.5,
    lineHeight: 10,
    fontWeight: '900',
  },

  profileCircle: {
    width: isTiny ? 40 : 44,
    height: isTiny ? 40 : 44,
    borderRadius: 22,
    backgroundColor: '#EEF3FA',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E3EAF3',
    overflow: 'hidden',
  },

  profileImage: {
    width: '100%',
    height: '100%',
  },

  welcomeBox: {
    marginTop: 8,
  },

  welcomeTitle: {
    color: COLORS.darkNavy,
    fontSize: isTiny ? 21 : isSmall ? 23 : 26,
    lineHeight: isTiny ? 27 : isSmall ? 29 : 32,
    fontWeight: '900',
    letterSpacing: -0.4,
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
  },

  welcomeSub: {
    marginTop: 3,
    color: '#3D4558',
    fontSize: isTiny ? 12.5 : isSmall ? 13.5 : 15,
    lineHeight: 20,
    fontWeight: '600',
  },

  searchBox: {
    height: isTiny ? 50 : 55,
    marginTop: 16,
    borderRadius: 17,
    borderWidth: 1.3,
    borderColor: '#D7E0EC',
    backgroundColor: COLORS.white,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 5 },
    shadowRadius: 12,
    elevation: 2,
  },

  searchLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },

  searchPlaceholder: {
    flex: 1,
    marginLeft: 9,
    color: '#4D566B',
    fontSize: isTiny ? 11.5 : isSmall ? 12.5 : 14,
    fontWeight: '600',
  },

  filterButton: {
    width: 36,
    height: 36,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },

  banner: {
    width: '100%',
    height: isTiny ? 178 : isSmall ? 188 : 204,
    marginTop: 17,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: COLORS.navy,
    shadowColor: '#092B6A',
    shadowOpacity: 0.22,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 16,
    elevation: 6,
  },

  bannerImage: {
    borderRadius: 24,
  },

  bannerShade: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 28, 84, 0.14)',
  },

  bannerInner: {
    flex: 1,
    paddingHorizontal: isTiny ? 11 : 14,
    paddingTop: isTiny ? 13 : 16,
    paddingBottom: isTiny ? 11 : 13,
    justifyContent: 'space-between',
  },

  bannerTitle: {
    color: COLORS.white,
    fontSize: isTiny ? 26 : isSmall ? 29 : 33,
    lineHeight: isTiny ? 30 : isSmall ? 33 : 37,
    fontWeight: '900',
    letterSpacing: -0.5,
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
  },

  bannerSub: {
    marginTop: 7,
    color: COLORS.white,
    fontSize: isTiny ? 11.5 : isSmall ? 12.5 : 14,
    lineHeight: isTiny ? 16 : 18,
    fontWeight: '800',
  },

  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  statCard: {
    flex: 1,
    height: isTiny ? 46 : isSmall ? 50 : 56,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.20)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.32)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },

  statCardGap: {
    marginRight: isTiny ? 4 : 6,
  },

  statTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },

  statValue: {
    marginLeft: 3,
    color: COLORS.white,
    fontSize: isTiny ? 18 : isSmall ? 20 : 23,
    lineHeight: isTiny ? 21 : isSmall ? 23 : 26,
    fontWeight: '900',
  },

  statLabel: {
    marginTop: 2,
    color: COLORS.white,
    fontSize: isTiny ? 7.6 : isSmall ? 8.3 : 9.2,
    lineHeight: 11,
    fontWeight: '900',
    textAlign: 'center',
  },

  categoryRow: {
    marginTop: 14,
    flexDirection: 'row',
  },

  categoryChip: {
    flex: 1,
    height: isTiny ? 36 : 40,
    borderRadius: 999,
    backgroundColor: '#F7FAFE',
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },

  categoryGap: {
    marginRight: 8,
  },

  categoryText: {
    marginLeft: 5,
    color: COLORS.darkNavy,
    fontSize: isTiny ? 10 : isSmall ? 11 : 12,
    fontWeight: '900',
  },

  sectionHeader: {
    marginTop: 22,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  sectionTitle: {
    color: COLORS.darkNavy,
    fontSize: isTiny ? 18 : isSmall ? 20 : 23,
    lineHeight: 28,
    fontWeight: '900',
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
  },

  viewAllRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  viewAllText: {
    color: COLORS.teal,
    fontSize: isTiny ? 12.5 : isSmall ? 13.5 : 15,
    fontWeight: '900',
  },

  featuredScroll: {
    paddingBottom: 4,
  },

  featuredCard: {
    width: FEATURED_CARD_WIDTH,
    marginRight: 12,
    borderRadius: 17,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.11,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 13,
    elevation: 4,
  },

  featuredImageBox: {
    height: isTiny ? 102 : isSmall ? 112 : 126,
    backgroundColor: '#DCE7F2',
  },

  featuredImage: {
    width: '100%',
    height: '100%',
  },

  typeBadge: {
    position: 'absolute',
    left: 8,
    top: 8,
    borderRadius: 8,
    backgroundColor: COLORS.navy,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },

  typeBadgeText: {
    color: COLORS.white,
    fontSize: isTiny ? 8 : 9,
    fontWeight: '900',
  },

  statusBadge: {
    position: 'absolute',
    right: 7,
    top: 8,
    borderRadius: 13,
    paddingHorizontal: 7,
    paddingVertical: 4,
    flexDirection: 'row',
    alignItems: 'center',
  },

  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 4,
  },

  statusBadgeText: {
    fontSize: isTiny ? 7.5 : 8.5,
    fontWeight: '900',
  },

  featuredBody: {
    paddingHorizontal: 10,
    paddingTop: 9,
    paddingBottom: 11,
  },

  featuredTitle: {
    color: COLORS.darkNavy,
    fontSize: isTiny ? 14 : isSmall ? 15 : 16.5,
    lineHeight: isTiny ? 17 : isSmall ? 18 : 20,
    fontWeight: '900',
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
  },

  cardLocationRow: {
    marginTop: 7,
    flexDirection: 'row',
    alignItems: 'center',
  },

  cardLocationText: {
    flex: 1,
    marginLeft: 4,
    color: '#5B6473',
    fontSize: isTiny ? 10 : 11,
    fontWeight: '700',
  },

  featuredBottom: {
    marginTop: 11,
    minHeight: 45,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },

  priceBlock: {
    flex: 1,
    paddingRight: 5,
  },

  startingText: {
    color: '#6A7280',
    fontSize: isTiny ? 9 : 10,
    fontWeight: '700',
  },

  priceText: {
    marginTop: 2,
    color: COLORS.teal,
    fontSize: isTiny ? 15 : isSmall ? 17 : 18.5,
    lineHeight: isTiny ? 19 : 22,
    fontWeight: '900',
  },

  reraBadge: {
    minWidth: isTiny ? 52 : 60,
    minHeight: isTiny ? 38 : 42,
    borderRadius: 11,
    backgroundColor: '#E8F8E9',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },

  reraText: {
    color: COLORS.green,
    fontSize: isTiny ? 7.8 : 8.8,
    lineHeight: isTiny ? 10 : 11.5,
    textAlign: 'center',
    fontWeight: '900',
  },

  emptyFeaturedCard: {
    width: width - H_PADDING * 2,
    minHeight: 172,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#F7FAFF',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },

  emptyIconBox: {
    width: 58,
    height: 58,
    borderRadius: 20,
    backgroundColor: COLORS.blueSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  emptyFeaturedTitle: {
    marginTop: 10,
    color: COLORS.darkNavy,
    fontSize: 16,
    fontWeight: '900',
  },

  emptyFeaturedText: {
    marginTop: 5,
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    fontWeight: '700',
  },

  emptyFeaturedButton: {
    marginTop: 12,
    height: 38,
    borderRadius: 11,
    backgroundColor: COLORS.navy,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },

  emptyFeaturedButtonText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '900',
  },

  quickGrid: {
    marginTop: 9,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },

  quickCard: {
    width: QUICK_CARD_WIDTH,
    height: isTiny ? 84 : isSmall ? 92 : 104,
    borderRadius: 16,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.07,
    shadowOffset: { width: 0, height: 5 },
    shadowRadius: 11,
    elevation: 3,
  },

  quickIconBox: {
    width: isTiny ? 36 : 40,
    height: isTiny ? 36 : 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },

  quickText: {
    marginTop: isTiny ? 6 : 8,
    color: COLORS.darkNavy,
    fontSize: isTiny ? 9.3 : isSmall ? 10.2 : 11.5,
    lineHeight: isTiny ? 12 : 14,
    textAlign: 'center',
    fontWeight: '900',
  },

  quickCountBadge: {
    position: 'absolute',
    top: 7,
    right: 7,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: COLORS.navy,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },

  quickCountText: {
    color: COLORS.white,
    fontSize: 8,
    fontWeight: '900',
  },

  recentCard: {
    borderRadius: 18,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: isTiny ? 9 : 11,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.09,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 13,
    elevation: 4,
  },

  recentImage: {
    width: isTiny ? 62 : isSmall ? 70 : 80,
    height: isTiny ? 76 : isSmall ? 84 : 94,
    borderRadius: 14,
    backgroundColor: '#DCE7F2',
  },

  recentInfo: {
    flex: 1,
    paddingLeft: isTiny ? 9 : 11,
  },

  recentTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  confirmBadge: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: isTiny ? 8 : 10,
    paddingVertical: 4,
  },

  confirmText: {
    fontSize: isTiny ? 7.8 : isSmall ? 8.5 : 9.5,
    fontWeight: '900',
  },

  recentTitle: {
    marginTop: 5,
    color: COLORS.darkNavy,
    fontSize: isTiny ? 13 : isSmall ? 14 : 16,
    lineHeight: isTiny ? 16 : isSmall ? 17 : 19,
    fontWeight: '900',
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
  },

  bookingIdText: {
    marginTop: 3,
    color: '#5B6473',
    fontSize: isTiny ? 9 : isSmall ? 10 : 11.5,
    fontWeight: '700',
  },

  recentMetaRow: {
    marginTop: 8,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },

  metaChip: {
    maxWidth: isTiny ? 96 : 115,
    marginRight: 6,
    marginBottom: 5,
    borderRadius: 999,
    backgroundColor: '#F5F8FC',
    borderWidth: 1,
    borderColor: '#E8EEF6',
    paddingHorizontal: 7,
    paddingVertical: 5,
    flexDirection: 'row',
    alignItems: 'center',
  },

  metaChipText: {
    marginLeft: 4,
    color: '#536071',
    fontSize: isTiny ? 8.8 : isSmall ? 9.5 : 10.5,
    fontWeight: '800',
  },

  savedDocumentsRow: {
    alignSelf: 'flex-start',
    marginTop: 3,
    borderRadius: 999,
    backgroundColor: '#F0FAF1',
    borderWidth: 1,
    borderColor: '#D9F1DC',
    paddingHorizontal: isTiny ? 8 : 10,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
  },

  savedText: {
    marginHorizontal: 5,
    color: COLORS.green,
    fontSize: isTiny ? 9 : isSmall ? 9.8 : 11,
    fontWeight: '800',
  },

  noBookingCard: {
    borderRadius: 18,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.07,
    shadowOffset: { width: 0, height: 5 },
    shadowRadius: 11,
    elevation: 3,
  },

  noBookingTitle: {
    color: COLORS.darkNavy,
    fontSize: 15,
    fontWeight: '900',
  },

  noBookingText: {
    marginTop: 4,
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '700',
  },
});