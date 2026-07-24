
import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  SafeAreaView,
  Platform,
  Dimensions,
  TextInput,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import CustomerBottomNavigation from '../../navigation/CustomerBottomNavigation';
import { useApp } from '../../context/AppContext';

const { width } = Dimensions.get('window');

const isTiny = width <= 330;
const isSmall = width <= 380;
const showCardRow = width >= 390;

const H_PADDING = isTiny ? 10 : isSmall ? 12 : 14;

const HOME_LOGO = require('../../assets/images/homelogo.png');

const COLORS = {
  navy: '#07337F',
  darkNavy: '#061E54',
  blue: '#0054C8',
  white: '#FFFFFF',
  bg: '#F7FAFF',
  card: '#FFFFFF',
  border: '#DDE8F8',
  text: '#0D1B3D',
  muted: '#5F6876',
  green: '#159620',
  lightGreen: '#EAF8ED',
  softBlue: '#F0F6FF',
  heart: '#EF3B63',
  shadow: '#0A2E68',
  orange: '#F59E0B',
  orangeSoft: '#FFF4DE',
  red: '#D92D20',
  redSoft: '#FFE7E5',
  teal: '#008B8B',
  tealSoft: '#E7F8F7',
};

const DEFAULT_IMAGE =
  'https://placehold.co/900x560/EFF6FF/082B5F/png?text=Aurov+Realty';

const FILTERS = [
  { key: 'All', label: 'All', icon: null },
  { key: 'Farm Plots', label: 'Farm Plots', icon: 'leaf-outline' },
  { key: 'Villas', label: 'Villas', icon: 'home-outline' },
  { key: 'Flats', label: 'Flats', icon: 'business-outline' },
];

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

function getCustomerId(app) {
  return (
    app?.auth?.user?.id ||
    app?.profiles?.customer?.id ||
    app?.profiles?.customer?.phone ||
    app?.auth?.user?.phone ||
    'CUSTOMER-LOCAL'
  );
}

function getCategory(venture = {}, unit = {}, item = {}) {
  const text = `${item.category || ''} ${item.type || ''} ${venture.category || ''} ${
    venture.type || ''
  } ${venture.layoutView || ''} ${unit.unitType || ''} ${unit.type || ''}`.toLowerCase();

  if (text.includes('flat') || text.includes('apartment')) return 'Flats';
  if (text.includes('villa')) return 'Villas';

  return 'Farm Plots';
}

function getUnitType(category) {
  if (category === 'Flats') return 'Flat';
  if (category === 'Villas') return 'Villa';
  return 'Plot';
}

function getUnitLabel(category) {
  if (category === 'Flats') return 'Flat No.';
  if (category === 'Villas') return 'Villa No.';
  return 'Plot No.';
}

function getVentureImage(venture = {}, unit = {}, item = {}) {
  return (
    item.image ||
    item.mainImage ||
    unit.images?.[0] ||
    unit.image ||
    venture.images?.[0] ||
    venture.image ||
    venture.layoutImage ||
    DEFAULT_IMAGE
  );
}

function getStatusLabel(status) {
  const value = clean(status, 'Available');
  const lower = value.toLowerCase();

  if (lower === 'active') return 'Available';
  if (lower === 'ready') return 'Available';
  if (lower === 'available') return 'Available';
  if (lower === 'reserved') return 'Reserved';
  if (lower === 'pending') return 'Pending';
  if (lower === 'booked') return 'Booked';
  if (lower === 'sold') return 'Booked';
  if (lower === 'blocked') return 'Blocked';

  return value;
}

function isAvailable(status) {
  return getStatusLabel(status) === 'Available';
}

function getStatusVisual(status) {
  const label = getStatusLabel(status);

  if (label === 'Available') {
    return {
      label: 'AVAILABLE',
      bg: COLORS.lightGreen,
      color: COLORS.green,
      dot: COLORS.green,
      icon: 'checkmark-circle-outline',
    };
  }

  if (label === 'Reserved' || label === 'Pending') {
    return {
      label: label.toUpperCase(),
      bg: COLORS.orangeSoft,
      color: COLORS.orange,
      dot: COLORS.orange,
      icon: 'time-outline',
    };
  }

  return {
    label: label.toUpperCase(),
    bg: COLORS.redSoft,
    color: COLORS.red,
    dot: COLORS.red,
    icon: 'lock-closed-outline',
  };
}

function getPropertyPrice(venture = {}, unit = {}, item = {}) {
  return (
    item.price ||
    unit.price ||
    unit.totalPropertyValue ||
    unit.unitPrice ||
    venture.price ||
    venture.startingPrice ||
    ''
  );
}

function getPropertyDetails(category, unit = {}, item = {}) {
  const area = clean(item.area || unit.area || unit.size || unit.carpet, '-');
  const facing = clean(item.facing || unit.facing, '');
  const dimension = clean(
    item.dimension || unit.dimension || unit.bhk || unit.bedrooms || unit.configuration,
    ''
  );

  if (category === 'Flats') {
    return [dimension, area, facing ? `${facing} Facing` : '']
      .filter(Boolean)
      .join(' • ');
  }

  if (category === 'Villas') {
    return [dimension || unit.bedrooms ? `${dimension || unit.bedrooms} Bedrooms` : '', area, facing ? `${facing} Facing` : '']
      .filter(Boolean)
      .join(' • ');
  }

  return [area, dimension, facing ? `${facing} Facing` : '']
    .filter(Boolean)
    .join(' • ');
}

function makeWishlistProperty(app, wishlistItem = {}, index = 0) {
  const venture =
    wishlistItem.venture ||
    wishlistItem.project ||
    app.getVentureById?.(wishlistItem.ventureId) ||
    {};

  const unit =
    wishlistItem.unit ||
    wishlistItem.unitDetails ||
    app.getUnitById?.(wishlistItem.unitId) ||
    {};

  const category = getCategory(venture, unit, wishlistItem);
  const unitType = unit.unitType || unit.type || getUnitType(category);
  const unitNo =
    wishlistItem.unitNo ||
    wishlistItem.selectedUnitNo ||
    unit.unitNumber ||
    unit.no ||
    wishlistItem.unitNumber ||
    '-';

  const price = getPropertyPrice(venture, unit, wishlistItem);
  const status = getStatusLabel(unit.status || wishlistItem.status || 'Available');

  const title =
    wishlistItem.title ||
    venture.title ||
    venture.name ||
    wishlistItem.ventureName ||
    'Saved Property';

  const location =
    wishlistItem.location ||
    unit.location ||
    venture.location ||
    'Location not added';

  const amenities = [
    ...(Array.isArray(venture.amenities) ? venture.amenities : []),
    ...(Array.isArray(venture.highlights) ? venture.highlights : []),
    ...(Array.isArray(unit.amenities) ? unit.amenities : []),
    ...(Array.isArray(unit.features) ? unit.features : []),
  ].filter(Boolean);

  return {
    id:
      wishlistItem.id ||
      `${wishlistItem.ventureId || venture.id || 'VENTURE'}-${wishlistItem.unitId || unit.id || index}`,
    wishlistId: wishlistItem.id || wishlistItem.wishlistId || '',
    ventureId: wishlistItem.ventureId || venture.id || '',
    unitId: wishlistItem.unitId || unit.id || '',
    title,
    location,
    category,
    type: category,
    unitType,
    unitLabel: getUnitLabel(category),
    price,
    priceText: price ? 'Onwards' : '',
    details: getPropertyDetails(category, unit, wishlistItem),
    status,
    image: getVentureImage(venture, unit, wishlistItem),
    unitNo,
    area: clean(wishlistItem.area || unit.area || unit.size || unit.carpet, '-'),
    dimension: clean(
      wishlistItem.dimension ||
        unit.dimension ||
        unit.bhk ||
        unit.bedrooms ||
        unit.configuration,
      '-'
    ),
    facing: clean(wishlistItem.facing || unit.facing, '-'),
    floor: clean(unit.floor, ''),
    tower: clean(unit.tower, ''),
    bedrooms: clean(unit.bedrooms, ''),
    description:
      wishlistItem.description ||
      venture.description ||
      unit.description ||
      'Saved property from your wishlist.',
    amenities: amenities.length
      ? amenities
      : [
          category === 'Flats' ? 'Lift Access' : 'Gated Community',
          'Clear Title',
          'Good Connectivity',
          'Customer Support',
        ],
    venture,
    project: venture,
    unit,
    unitDetails: {
      ...unit,
      id: unit.id || wishlistItem.unitId,
      no: unitNo,
      unitNumber: unitNo,
      area: clean(wishlistItem.area || unit.area || unit.size || unit.carpet, '-'),
      dimension: clean(
        wishlistItem.dimension ||
          unit.dimension ||
          unit.bhk ||
          unit.bedrooms ||
          unit.configuration,
        '-'
      ),
      facing: clean(wishlistItem.facing || unit.facing, '-'),
      price,
      totalPropertyValue: unit.totalPropertyValue || unit.price || price,
      unitType,
      type: unitType,
      images: Array.isArray(unit.images) ? unit.images : unit.image ? [unit.image] : [],
      status,
      floor: unit.floor || '',
      tower: unit.tower || '',
      bedrooms: unit.bedrooms || '',
    },
  };
}

function uniqueById(items) {
  const map = new Map();

  items.forEach(item => {
    map.set(item.id, item);
  });

  return Array.from(map.values());
}

function getWishlistItems(app, customerId) {
  const fromGetter = app.getWishlistByCustomer?.(customerId);

  const source =
    Array.isArray(fromGetter) && fromGetter.length
      ? fromGetter
      : Array.isArray(app.wishlist)
        ? app.wishlist
        : [];

  const filtered = source.filter(item => {
    if (customerId === 'CUSTOMER-LOCAL') return true;
    if (!item.customerId) return true;
    return item.customerId === customerId;
  });

  return uniqueById(filtered.map((item, index) => makeWishlistProperty(app, item, index)));
}

function buildNavigationParams(property, mode) {
  return {
    mode,
    ventureId: property.ventureId,
    unitId: property.unitId,
    selectedUnitId: property.unitId,
    selectedPlotNo: property.unitNo,
    selectedUnitNo: property.unitNo,
    unitType: property.unitType,
    reserveLabel:
      property.category === 'Flats'
        ? 'Reserve Flat'
        : property.category === 'Villas'
          ? 'Reserve Villa'
          : 'Reserve Plot',
    venture: property.venture || property.project || property,
    project: property.venture || property.project || property,
    unit: property.unitDetails || property.unit || property,
    unitDetails: property.unitDetails || property.unit || property,
  };
}

function safeNavigate(navigation, names = [], params = {}) {
  const routeNames = navigation?.getState?.()?.routeNames || [];
  const target = names.find(name => routeNames.includes(name)) || names[0];

  navigation?.navigate?.(target, params);
}

async function removeWishlistFromContext(app, property, customerId) {
  if (!app.toggleWishlist || !property.ventureId || !property.unitId) {
    throw new Error('Wishlist service is unavailable.');
  }
  return app.toggleWishlist({
    ventureId: property.ventureId,
    unitId: property.unitId,
    customerId,
  });
}

async function addWishlistToContext(app, property, customerId) {
  if (!app.toggleWishlist || !property.ventureId || !property.unitId) {
    throw new Error('Wishlist service is unavailable.');
  }
  return app.toggleWishlist({
    ventureId: property.ventureId,
    unitId: property.unitId,
    customerId,
  });
}

function Header({ navigation, title }) {
  const goBack = () => {
    if (navigation?.canGoBack?.()) {
      navigation.goBack();
      return;
    }

    safeNavigate(navigation, ['CustomerHome', 'CustomerHomeScreen', 'ExploreVentures']);
  };

  return (
    <View style={styles.header}>
      <TouchableOpacity activeOpacity={0.75} style={styles.headerIconBtn} onPress={goBack}>
        <Ionicons name="arrow-back" size={21} color={COLORS.navy} />
      </TouchableOpacity>

      {title ? (
        <Text style={styles.headerTitle} numberOfLines={1}>
          {title}
        </Text>
      ) : (
        <Image source={HOME_LOGO} style={styles.logo} resizeMode="contain" />
      )}

      <TouchableOpacity
        activeOpacity={0.75}
        style={styles.headerIconBtn}
        onPress={() => safeNavigate(navigation, ['ExploreVentures'])}
      >
        <Ionicons name="business-outline" size={21} color={COLORS.navy} />
      </TouchableOpacity>
    </View>
  );
}

function FilterChips({ activeFilter, setActiveFilter }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filtersContent}>
      {FILTERS.map(item => {
        const active = activeFilter === item.key;

        return (
          <TouchableOpacity
            key={item.key}
            activeOpacity={0.82}
            style={[styles.filterChip, active && styles.filterChipActive]}
            onPress={() => setActiveFilter(item.key)}
          >
            {item.icon ? (
              <Ionicons name={item.icon} size={15} color={active ? COLORS.white : COLORS.navy} />
            ) : null}

            <Text style={[styles.filterText, active && styles.filterTextActive, !item.icon && { marginLeft: 0 }]}>
              {item.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

function StatusBadge({ status }) {
  const visual = getStatusVisual(status);

  return (
    <View style={[styles.readyBadge, { backgroundColor: visual.bg }]}>
      <View style={[styles.readyDot, { backgroundColor: visual.dot }]} />
      <Text style={[styles.readyText, { color: visual.color }]}>{visual.label}</Text>
    </View>
  );
}

function WishlistCard({ item, navigation, onRemove }) {
  const available = isAvailable(item.status);

  const openDetails = () => {
    safeNavigate(navigation, ['WishlistDetails', 'WishlistDetailsScreen'], {
      property: item,
    });
  };

  const openAction = () => {
    if (available) {
      safeNavigate(navigation, ['ReservePaymentSummary'], buildNavigationParams(item, 'reserve'));
      return;
    }

    safeNavigate(navigation, ['BookSiteVisit'], buildNavigationParams(item, 'visit'));
  };

  return (
    <View style={styles.wishlistCard}>
      <View style={styles.cardRow}>
        <View style={styles.imageBox}>
          <Image source={getImageSource(item.image)} style={styles.propertyImage} />
          <StatusBadge status={item.status} />
        </View>

        <View style={styles.cardContent}>
          <View style={styles.titleRow}>
            <Text style={styles.propertyTitle} numberOfLines={2}>
              {item.title}
            </Text>

            <TouchableOpacity activeOpacity={0.75} style={styles.heartBtn} onPress={() => onRemove(item)}>
              <Ionicons name="heart" size={22} color={COLORS.heart} />
            </TouchableOpacity>
          </View>

          <View style={styles.locationRow}>
            <Ionicons name="location-outline" size={13} color={COLORS.muted} />
            <Text style={styles.locationText} numberOfLines={1}>
              {item.location}
            </Text>
          </View>

          <View style={styles.categoryBadge}>
            <Text style={styles.categoryText}>{item.category}</Text>
          </View>

          <View style={styles.priceRow}>
            <Text style={styles.priceText} numberOfLines={1}>
              {formatINR(item.price, item.price || 'Price on request')}
            </Text>
            {item.priceText ? <Text style={styles.onwardsText}>{item.priceText}</Text> : null}
          </View>

          <View style={styles.detailsLine}>
            <Ionicons name="resize-outline" size={13} color={COLORS.muted} />
            <Text style={styles.detailsText} numberOfLines={1}>
              {item.details || `${item.unitLabel} ${item.unitNo}`}
            </Text>
          </View>

          <View style={styles.actionRow}>
            <TouchableOpacity activeOpacity={0.85} style={styles.outlineButton} onPress={openDetails}>
              <Text style={styles.outlineButtonText}>View Details</Text>
              <Ionicons name="chevron-forward" size={15} color={COLORS.navy} />
            </TouchableOpacity>

            <TouchableOpacity activeOpacity={0.88} style={styles.fillButton} onPress={openAction}>
              <Ionicons
                name={available ? 'card-outline' : 'calendar-outline'}
                size={15}
                color={COLORS.white}
              />
              <Text style={styles.fillButtonText}>
                {available ? 'Reserve Now' : 'Book Visit'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </View>
  );
}

function EmptyWishlist({ navigation }) {
  return (
    <View style={styles.emptyBox}>
      <View style={styles.emptyIconBox}>
        <Ionicons name="heart-outline" size={34} color={COLORS.blue} />
      </View>

      <Text style={styles.emptyTitle}>No saved properties</Text>
      <Text style={styles.emptyText}>
        Your wishlist is empty. Save plots, villas or flats from Explore Ventures.
      </Text>

      <TouchableOpacity
        activeOpacity={0.85}
        style={styles.exploreButton}
        onPress={() => safeNavigate(navigation, ['ExploreVentures'])}
      >
        <Ionicons name="business-outline" size={18} color={COLORS.white} />
        <Text style={styles.exploreButtonText}>Explore Ventures</Text>
      </TouchableOpacity>
    </View>
  );
}

export default function WishlistScreen({ navigation }) {
  const app = useApp();
  const customerId = getCustomerId(app);

  const [activeFilter, setActiveFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [removedIds, setRemovedIds] = useState([]);

  const savedItems = useMemo(() => {
    return getWishlistItems(app, customerId).filter(item => !removedIds.includes(item.id));
  }, [app.wishlist, app.ventures, app.allUnits, customerId, removedIds]);

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();

    return savedItems.filter(item => {
      const matchesFilter = activeFilter === 'All' || item.category === activeFilter;

      const matchesSearch =
        !query ||
        item.title.toLowerCase().includes(query) ||
        item.location.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query) ||
        item.unitNo.toLowerCase().includes(query);

      return matchesFilter && matchesSearch;
    });
  }, [activeFilter, search, savedItems]);

  const removeItem = async item => {
    try {
      await removeWishlistFromContext(app, item, customerId);
      setRemovedIds(prev => [...new Set([...prev, item.id])]);
    } catch (error) {
      Alert.alert('Wishlist', error?.message || 'Unable to update wishlist.');
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />

      <SafeAreaView style={styles.safe}>
        <Header navigation={navigation} />

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
        >
          <View style={styles.pageTitleRow}>
            <View style={styles.pageTitleLeft}>
              <Text style={styles.pageTitle}>Wishlist</Text>
              <Text style={styles.pageSubtitle}>Saved properties from real ventures</Text>
            </View>

            <Text style={styles.savedCount}>{savedItems.length} saved</Text>
          </View>

          <View style={styles.searchBox}>
            <Ionicons name="search-outline" size={21} color="#8A96A8" />

            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search saved properties"
              placeholderTextColor="#7A8496"
              style={styles.searchInput}
            />

            {search ? (
              <TouchableOpacity activeOpacity={0.75} style={styles.clearSearchBtn} onPress={() => setSearch('')}>
                <Ionicons name="close" size={16} color={COLORS.muted} />
              </TouchableOpacity>
            ) : null}

            <View style={styles.searchDivider} />

            <TouchableOpacity activeOpacity={0.8} style={styles.filterIconBtn}>
              <Ionicons name="options-outline" size={21} color={COLORS.navy} />
            </TouchableOpacity>
          </View>

          <FilterChips activeFilter={activeFilter} setActiveFilter={setActiveFilter} />

          {filteredItems.length ? (
            filteredItems.map(item => (
              <WishlistCard
                key={item.id}
                item={item}
                navigation={navigation}
                onRemove={removeItem}
              />
            ))
          ) : (
            <EmptyWishlist navigation={navigation} />
          )}
        </ScrollView>

        <CustomerBottomNavigation navigation={navigation} active="Wishlist" activeTab="Wishlist" />
      </SafeAreaView>
    </View>
  );
}

function DetailInfoCard({ icon, label, value }) {
  return (
    <View style={styles.detailInfoCard}>
      <View style={styles.detailInfoIcon}>
        <Ionicons name={icon} size={18} color={COLORS.blue} />
      </View>

      <View style={styles.detailInfoTextBox}>
        <Text style={styles.detailInfoLabel}>{label}</Text>
        <Text style={styles.detailInfoValue} numberOfLines={2}>
          {value || '-'}
        </Text>
      </View>
    </View>
  );
}

function AmenityChip({ label }) {
  return (
    <View style={styles.amenityChip}>
      <Ionicons name="checkmark-circle" size={15} color={COLORS.green} />
      <Text style={styles.amenityText}>{label}</Text>
    </View>
  );
}

export function WishlistDetailsScreen({ navigation, route }) {
  const app = useApp();
  const customerId = getCustomerId(app);

  const property = route?.params?.property || null;
  const [isSaved, setIsSaved] = useState(true);

  if (!property) {
    return (
      <View style={styles.root}>
        <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />

        <SafeAreaView style={styles.safe}>
          <Header navigation={navigation} title="Wishlist Details" />
          <EmptyWishlist navigation={navigation} />
          <CustomerBottomNavigation navigation={navigation} active="Wishlist" activeTab="Wishlist" />
        </SafeAreaView>
      </View>
    );
  }

  const available = isAvailable(property.status);

  const openBookVisit = () => {
    safeNavigate(navigation, ['BookSiteVisit'], buildNavigationParams(property, 'visit'));
  };

  const openReserve = () => {
    if (!available) {
      openBookVisit();
      return;
    }

    safeNavigate(navigation, ['ReservePaymentSummary'], buildNavigationParams(property, 'reserve'));
  };

  const toggleSaved = async () => {
    try {
      if (isSaved) {
        await removeWishlistFromContext(app, property, customerId);
        setIsSaved(false);
        return;
      }

      await addWishlistToContext(app, property, customerId);
      setIsSaved(true);
    } catch (error) {
      Alert.alert('Wishlist', error?.message || 'Unable to update wishlist.');
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />

      <SafeAreaView style={styles.safe}>
        <Header navigation={navigation} title="Wishlist Details" />

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.detailScrollContent}>
          <View style={styles.heroBox}>
            <Image source={getImageSource(property.image)} style={styles.heroImage} />

            <View style={styles.heroTopRow}>
              <StatusBadge status={property.status} />

              <TouchableOpacity activeOpacity={0.78} style={styles.heroHeartBtn} onPress={toggleSaved}>
                <Ionicons
                  name={isSaved ? 'heart' : 'heart-outline'}
                  size={23}
                  color={isSaved ? COLORS.heart : COLORS.navy}
                />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.detailTitleCard}>
            <View style={styles.detailTitleRow}>
              <View style={styles.detailTitleLeft}>
                <Text style={styles.detailTitle} numberOfLines={2}>
                  {property.title}
                </Text>

                <View style={styles.detailLocationRow}>
                  <Ionicons name="location-outline" size={14} color={COLORS.muted} />
                  <Text style={styles.detailLocationText} numberOfLines={1}>
                    {property.location}
                  </Text>
                </View>
              </View>

              <View style={styles.detailCategoryBadge}>
                <Text style={styles.detailCategoryText}>{property.category}</Text>
              </View>
            </View>

            <View style={styles.detailPriceRow}>
              <Text style={styles.detailPrice} numberOfLines={1}>
                {formatINR(property.price, property.price || 'Price on request')}
              </Text>
              {property.priceText ? <Text style={styles.detailOnwards}>{property.priceText}</Text> : null}
            </View>

            <Text style={styles.descriptionText}>{property.description}</Text>
          </View>

          <View style={styles.detailGrid}>
            <DetailInfoCard icon="grid-outline" label={property.unitLabel || 'Unit No.'} value={property.unitNo} />
            <DetailInfoCard icon="resize-outline" label="Area" value={property.area} />
            <DetailInfoCard icon="compass-outline" label="Facing" value={property.facing} />
            <DetailInfoCard icon="home-outline" label="Type" value={property.dimension} />

            {property.category === 'Flats' ? (
              <>
                <DetailInfoCard icon="business-outline" label="Tower" value={property.tower || '-'} />
                <DetailInfoCard icon="layers-outline" label="Floor" value={property.floor || '-'} />
              </>
            ) : null}

            {property.category === 'Villas' ? (
              <DetailInfoCard icon="bed-outline" label="Bedrooms" value={property.bedrooms || property.dimension} />
            ) : null}
          </View>

          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Amenities & Highlights</Text>

            <View style={styles.amenitiesWrap}>
              {property.amenities.map((item, index) => (
                <AmenityChip key={`${item}-${index}`} label={typeof item === 'string' ? item : item?.label || item?.title || 'Amenity'} />
              ))}
            </View>
          </View>

          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Why this property?</Text>

            <View style={styles.reasonRow}>
              <View style={styles.reasonIconBox}>
                <Ionicons name="shield-checkmark-outline" size={19} color={COLORS.green} />
              </View>
              <Text style={styles.reasonText}>
                Verified property details from admin-created venture and unit data.
              </Text>
            </View>

            <View style={styles.reasonRow}>
              <View style={styles.reasonIconBox}>
                <Ionicons name="location-outline" size={19} color={COLORS.green} />
              </View>
              <Text style={styles.reasonText}>
                Location, unit number, area and price are connected with the selected venture.
              </Text>
            </View>

            <View style={styles.reasonRow}>
              <View style={styles.reasonIconBox}>
                <Ionicons name="cash-outline" size={19} color={COLORS.green} />
              </View>
              <Text style={styles.reasonText}>
                You can book a site visit or reserve available units directly from here.
              </Text>
            </View>
          </View>

          <View style={styles.detailActionRow}>
            <TouchableOpacity activeOpacity={0.88} style={styles.detailBookBtn} onPress={openBookVisit}>
              <Ionicons name="calendar-outline" size={17} color={COLORS.navy} />
              <Text style={styles.detailBookText}>Book Visit</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.88}
              style={[styles.detailReserveBtn, !available && styles.detailReserveDisabled]}
              onPress={openReserve}
            >
              <Ionicons name={available ? 'card-outline' : 'calendar-outline'} size={17} color={COLORS.white} />
              <Text style={styles.detailReserveText}>{available ? 'Reserve Now' : 'Visit Only'}</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>

        <CustomerBottomNavigation navigation={navigation} active="Wishlist" activeTab="Wishlist" />
      </SafeAreaView>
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
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight || 0 : 0,
  },

  header: {
    height: isTiny ? 52 : 56,
    paddingHorizontal: H_PADDING,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.white,
  },

  headerIconBtn: {
    width: isTiny ? 36 : 39,
    height: isTiny ? 36 : 39,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.white,
  },

  headerTitle: {
    flex: 1,
    marginHorizontal: 8,
    color: COLORS.darkNavy,
    fontSize: isTiny ? 16 : 18,
    fontWeight: '900',
    textAlign: 'center',
  },

  logo: {
    width: isTiny ? 135 : isSmall ? 148 : 162,
    height: 40,
  },

  scrollContent: {
    paddingHorizontal: H_PADDING,
    paddingBottom: Platform.OS === 'ios' ? 104 : 88,
  },

  detailScrollContent: {
    paddingHorizontal: H_PADDING,
    paddingBottom: Platform.OS === 'ios' ? 110 : 94,
  },

  pageTitleRow: {
    marginTop: 3,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },

  pageTitleLeft: {
    flex: 1,
    marginRight: 10,
  },

  pageTitle: {
    color: COLORS.darkNavy,
    fontSize: isTiny ? 25 : isSmall ? 28 : 30,
    fontWeight: '900',
    lineHeight: isTiny ? 31 : 36,
  },

  pageSubtitle: {
    marginTop: 1,
    color: COLORS.muted,
    fontSize: isTiny ? 12 : 13,
    fontWeight: '700',
  },

  savedCount: {
    color: COLORS.blue,
    fontSize: isTiny ? 13 : 15,
    fontWeight: '900',
    marginBottom: 4,
  },

  searchBox: {
    height: isTiny ? 47 : 50,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 11,
  },

  searchInput: {
    flex: 1,
    marginLeft: 8,
    color: COLORS.darkNavy,
    fontSize: isTiny ? 12 : 13,
    fontWeight: '700',
    paddingVertical: 0,
  },

  clearSearchBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: COLORS.softBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },

  searchDivider: {
    width: 1,
    height: 27,
    backgroundColor: COLORS.border,
    marginHorizontal: 9,
  },

  filterIconBtn: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },

  filtersContent: {
    paddingBottom: 11,
  },

  filterChip: {
    height: isTiny ? 35 : 38,
    paddingHorizontal: isTiny ? 12 : 14,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },

  filterChipActive: {
    backgroundColor: COLORS.navy,
    borderColor: COLORS.navy,
  },

  filterText: {
    marginLeft: 4,
    color: COLORS.navy,
    fontSize: isTiny ? 11 : 12,
    fontWeight: '900',
  },

  filterTextActive: {
    color: COLORS.white,
  },

  wishlistCard: {
    borderRadius: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    padding: isTiny ? 9 : 10,
    marginBottom: 12,
    elevation: 2,
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.07,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 9,
  },

  cardRow: {
    flexDirection: showCardRow ? 'row' : 'column',
  },

  imageBox: {
    width: showCardRow ? (isSmall ? 118 : 130) : '100%',
    height: showCardRow ? (isSmall ? 132 : 142) : isTiny ? 136 : 148,
    borderRadius: 13,
    overflow: 'hidden',
    backgroundColor: '#E8EEF7',
  },

  propertyImage: {
    width: '100%',
    height: '100%',
  },

  readyBadge: {
    position: 'absolute',
    left: 7,
    bottom: 7,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
    flexDirection: 'row',
    alignItems: 'center',
  },

  readyDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    marginRight: 5,
  },

  readyText: {
    fontSize: isTiny ? 10.5 : 11,
    fontWeight: '900',
  },

  cardContent: {
    flex: 1,
    marginLeft: showCardRow ? 10 : 0,
    marginTop: showCardRow ? 0 : 10,
  },

  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },

  propertyTitle: {
    flex: 1,
    color: COLORS.darkNavy,
    fontSize: isTiny ? 16 : isSmall ? 17 : 18,
    fontWeight: '900',
    lineHeight: isTiny ? 20 : 22,
    marginRight: 5,
  },

  heartBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },

  locationRow: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
  },

  locationText: {
    flex: 1,
    marginLeft: 4,
    color: COLORS.muted,
    fontSize: isTiny ? 11.5 : 12.2,
    fontWeight: '700',
  },

  categoryBadge: {
    marginTop: 7,
    alignSelf: 'flex-start',
    borderRadius: 7,
    backgroundColor: '#EAF1FF',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },

  categoryText: {
    color: COLORS.blue,
    fontSize: isTiny ? 10.5 : 11.5,
    fontWeight: '900',
  },

  priceRow: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'flex-end',
  },

  priceText: {
    flexShrink: 1,
    color: COLORS.green,
    fontSize: isTiny ? 19 : isSmall ? 20 : 21,
    fontWeight: '900',
    lineHeight: 25,
  },

  onwardsText: {
    marginLeft: 8,
    marginBottom: 3,
    color: COLORS.muted,
    fontSize: isTiny ? 10.5 : 11.5,
    fontWeight: '800',
  },

  detailsLine: {
    marginTop: 7,
    flexDirection: 'row',
    alignItems: 'center',
  },

  detailsText: {
    flex: 1,
    marginLeft: 5,
    color: COLORS.muted,
    fontSize: isTiny ? 10.8 : 11.5,
    fontWeight: '700',
  },

  actionRow: {
    marginTop: 10,
    flexDirection: isTiny ? 'column' : 'row',
    alignItems: 'center',
  },

  outlineButton: {
    flex: 1,
    width: isTiny ? '100%' : undefined,
    height: 40,
    borderRadius: 10,
    borderWidth: 1.2,
    borderColor: COLORS.navy,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginRight: isTiny ? 0 : 8,
    marginBottom: isTiny ? 8 : 0,
  },

  outlineButtonText: {
    color: COLORS.navy,
    fontSize: isTiny ? 11.5 : 12.2,
    fontWeight: '900',
    marginRight: 4,
  },

  fillButton: {
    flex: 1,
    width: isTiny ? '100%' : undefined,
    height: 40,
    borderRadius: 10,
    backgroundColor: COLORS.navy,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },

  fillButtonText: {
    marginLeft: 5,
    color: COLORS.white,
    fontSize: isTiny ? 11.5 : 12.2,
    fontWeight: '900',
  },

  emptyBox: {
    minHeight: 230,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },

  emptyIconBox: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: COLORS.softBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },

  emptyTitle: {
    marginTop: 13,
    color: COLORS.darkNavy,
    fontSize: 18,
    fontWeight: '900',
  },

  emptyText: {
    marginTop: 5,
    color: COLORS.muted,
    fontSize: 12.5,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 18,
  },

  exploreButton: {
    marginTop: 16,
    height: 46,
    borderRadius: 13,
    backgroundColor: COLORS.navy,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },

  exploreButtonText: {
    marginLeft: 7,
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '900',
  },

  heroBox: {
    marginTop: 8,
    height: isTiny ? 180 : isSmall ? 195 : 210,
    borderRadius: 17,
    overflow: 'hidden',
    backgroundColor: '#E8EEF7',
  },

  heroImage: {
    width: '100%',
    height: '100%',
  },

  heroTopRow: {
    position: 'absolute',
    left: 9,
    right: 9,
    bottom: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  heroHeartBtn: {
    width: 41,
    height: 41,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  detailTitleCard: {
    marginTop: 11,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    padding: 12,
  },

  detailTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },

  detailTitleLeft: {
    flex: 1,
    marginRight: 8,
  },

  detailTitle: {
    color: COLORS.darkNavy,
    fontSize: isTiny ? 20 : isSmall ? 22 : 23,
    fontWeight: '900',
    lineHeight: isTiny ? 25 : 28,
  },

  detailLocationRow: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
  },

  detailLocationText: {
    flex: 1,
    marginLeft: 5,
    color: COLORS.muted,
    fontSize: 12.5,
    fontWeight: '700',
  },

  detailCategoryBadge: {
    borderRadius: 8,
    backgroundColor: '#EAF1FF',
    paddingHorizontal: 9,
    paddingVertical: 5,
  },

  detailCategoryText: {
    color: COLORS.blue,
    fontSize: 11.5,
    fontWeight: '900',
  },

  detailPriceRow: {
    marginTop: 11,
    flexDirection: 'row',
    alignItems: 'flex-end',
  },

  detailPrice: {
    flexShrink: 1,
    color: COLORS.green,
    fontSize: isTiny ? 23 : isSmall ? 25 : 26,
    fontWeight: '900',
    lineHeight: 31,
  },

  detailOnwards: {
    marginLeft: 9,
    marginBottom: 5,
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: '800',
  },

  descriptionText: {
    marginTop: 9,
    color: COLORS.text,
    fontSize: 12.5,
    fontWeight: '700',
    lineHeight: 18,
  },

  detailGrid: {
    marginTop: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },

  detailInfoCard: {
    width: isTiny ? '100%' : '50%',
    paddingRight: isTiny ? 0 : 7,
    marginBottom: 9,
    flexDirection: 'row',
    alignItems: 'center',
  },

  detailInfoIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: COLORS.softBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },

  detailInfoTextBox: {
    flex: 1,
  },

  detailInfoLabel: {
    color: COLORS.muted,
    fontSize: 10.5,
    fontWeight: '800',
  },

  detailInfoValue: {
    marginTop: 2,
    color: COLORS.darkNavy,
    fontSize: 12,
    fontWeight: '900',
    lineHeight: 16,
  },

  sectionCard: {
    marginTop: 3,
    marginBottom: 9,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    padding: 12,
  },

  sectionTitle: {
    color: COLORS.darkNavy,
    fontSize: 15,
    fontWeight: '900',
    marginBottom: 9,
  },

  amenitiesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },

  amenityChip: {
    width: isTiny ? '100%' : '50%',
    paddingRight: 8,
    marginBottom: 9,
    flexDirection: 'row',
    alignItems: 'center',
  },

  amenityText: {
    flex: 1,
    marginLeft: 6,
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '700',
  },

  reasonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 9,
  },

  reasonIconBox: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: COLORS.lightGreen,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },

  reasonText: {
    flex: 1,
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 17,
  },

  detailActionRow: {
    marginTop: 5,
    marginBottom: 10,
    flexDirection: isTiny ? 'column' : 'row',
    alignItems: 'center',
  },

  detailBookBtn: {
    flex: 1,
    width: isTiny ? '100%' : undefined,
    height: 47,
    borderRadius: 13,
    borderWidth: 1.3,
    borderColor: COLORS.navy,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginRight: isTiny ? 0 : 8,
    marginBottom: isTiny ? 8 : 0,
  },

  detailBookText: {
    marginLeft: 6,
    color: COLORS.navy,
    fontSize: 13,
    fontWeight: '900',
  },

  detailReserveBtn: {
    flex: 1,
    width: isTiny ? '100%' : undefined,
    height: 47,
    borderRadius: 13,
    backgroundColor: COLORS.navy,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },

  detailReserveDisabled: {
    backgroundColor: COLORS.orange,
  },

  detailReserveText: {
    marginLeft: 6,
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '900',
  },
});