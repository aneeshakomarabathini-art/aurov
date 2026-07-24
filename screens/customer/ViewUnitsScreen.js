import React, { useMemo } from 'react';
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
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import CustomerBottomNavigation from '../../navigation/CustomerBottomNavigation';
import { useApp } from '../../context/AppContext';

const { width } = Dimensions.get('window');

const isTiny = width <= 330;
const H_PADDING = isTiny ? 12 : 16;

const COLORS = {
  navy: '#07337F',
  darkNavy: '#061E54',
  white: '#FFFFFF',
  border: '#DDE8F8',
  text: '#101A31',
  muted: '#5F6876',
  green: '#159620',
  greenSoft: '#EAF8ED',
  orange: '#F6A21A',
  orangeSoft: '#FFF4DE',
  red: '#D93025',
  redSoft: '#FDECEC',
  grey: '#D6D9DE',
  greySoft: '#F2F4F7',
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

function getProjectTitle(project = {}) {
  return clean(project.title || project.name, 'Untitled Venture');
}

function getProjectImage(project = {}) {
  return (
    project.images?.[0] ||
    project.image ||
    project.layoutImage ||
    project.photo ||
    project.banner ||
    DEFAULT_IMAGE
  );
}

function getProjectKind(project = {}) {
  const text = `${project.category || ''} ${project.type || ''} ${
    project.propertyType || ''
  } ${project.layoutView || ''} ${project.title || ''} ${project.name || ''}`.toLowerCase();

  if (text.includes('flat') || text.includes('apartment') || text.includes('tower')) {
    return 'flat';
  }

  if (text.includes('villa')) {
    return 'villa';
  }

  return 'plot';
}

function getLayoutMeta(project = {}) {
  const kind = getProjectKind(project);

  if (kind === 'flat') {
    return {
      key: 'flat',
      category: 'Flats',
      unitName: 'Flat',
      unitType: 'Flat',
      icon: 'business-outline',
    };
  }

  if (kind === 'villa') {
    return {
      key: 'villa',
      category: 'Villas',
      unitName: 'Villa',
      unitType: 'Villa',
      icon: 'home-outline',
    };
  }

  return {
    key: 'plot',
    category: 'Plots',
    unitName: 'Plot',
    unitType: 'Plot',
    icon: 'grid-outline',
  };
}

function makeProject(rawProject = {}) {
  const kind = getProjectKind(rawProject);
  const meta = getLayoutMeta(rawProject);

  return {
    ...rawProject,
    id: rawProject.id || rawProject.ventureId || rawProject.projectId || '',
    title: getProjectTitle(rawProject),
    name: rawProject.name || rawProject.title || getProjectTitle(rawProject),
    category:
      rawProject.category ||
      (kind === 'flat' ? 'Flats' : kind === 'villa' ? 'Villas' : 'Plots'),
    status: rawProject.status || 'Active',
    image: getProjectImage(rawProject),
    layoutImage: rawProject.layoutImage || '',
    location: rawProject.location || 'Location not added',
    type:
      rawProject.type ||
      (kind === 'flat'
        ? 'Residential Flats'
        : kind === 'villa'
          ? 'Villas'
          : 'Plots'),
    layoutView: rawProject.layoutView || meta.category,
    images: Array.isArray(rawProject.images) ? rawProject.images : [],
    units: Array.isArray(rawProject.units) ? rawProject.units : [],
  };
}

function getStatusLabel(status) {
  const value = clean(status, 'Available');
  const lower = value.toLowerCase();

  if (lower === 'available') return 'Available';
  if (lower === 'reserved') return 'Reserved';
  if (lower === 'pending') return 'Reserved';
  if (lower === 'booked') return 'Booked';
  if (lower === 'sold') return 'Booked';
  if (lower === 'blocked') return 'Unavailable';
  if (lower === 'unavailable') return 'Unavailable';

  return value;
}

function getStatusVisual(status) {
  const label = getStatusLabel(status);

  if (label === 'Available') {
    return {
      bg: COLORS.greenSoft,
      border: '#9FD577',
      text: COLORS.green,
      icon: 'checkmark-circle-outline',
    };
  }

  if (label === 'Reserved') {
    return {
      bg: COLORS.orangeSoft,
      border: '#F6B35F',
      text: COLORS.orange,
      icon: 'time-outline',
    };
  }

  if (label === 'Booked') {
    return {
      bg: COLORS.redSoft,
      border: '#F08A8A',
      text: COLORS.red,
      icon: 'lock-closed-outline',
    };
  }

  return {
    bg: COLORS.greySoft,
    border: COLORS.grey,
    text: '#9AA3B2',
    icon: 'remove-circle-outline',
  };
}

function normalizeUnit(unit = {}, index = 0, project = {}, layout = {}) {
  const unitNumber =
    unit.unitNumber ||
    unit.unitNo ||
    unit.no ||
    unit.number ||
    unit.code ||
    `${layout.unitName || 'Unit'}-${index + 1}`;

  const unitType = unit.unitType || unit.type || layout.unitType || layout.unitName;

  return {
    ...unit,
    id: unit.id || unit.unitId || `${project.id || 'venture'}-${unitNumber}-${index}`,
    ventureId: unit.ventureId || unit.projectId || project.id,
    unitNumber: clean(unitNumber, `${index + 1}`),
    unitType,
    type: unitType,
    status: getStatusLabel(unit.status),
    area: clean(unit.area || unit.size || unit.saleableArea || unit.carpet, '-'),
    dimension: clean(
      unit.dimension ||
        unit.bhk ||
        unit.bedrooms ||
        unit.configuration ||
        unit.phase,
      layout.key === 'flat' ? '2 BHK' : '-'
    ),
    facing: clean(unit.facing, '-'),
    floor: clean(unit.floor, layout.key === 'flat' ? '1st Floor' : ''),
    tower: clean(unit.tower, ''),
    price: clean(
      unit.price ||
        unit.totalPropertyValue ||
        unit.unitPrice ||
        project.price,
      'Price on request'
    ),
    totalPropertyValue: clean(
      unit.totalPropertyValue ||
        unit.price ||
        unit.unitPrice ||
        project.price,
      ''
    ),
    images: Array.isArray(unit.images) ? unit.images : unit.image ? [unit.image] : [],
    layoutPosition: unit.layoutPosition || null,
  };
}

function naturalNumber(value) {
  const matched = String(value || '').match(/\d+/g);
  if (!matched) return 0;
  return Number(matched.join('')) || 0;
}

function sortUnits(units = []) {
  return [...units].sort((a, b) => {
    const aRow = Number(a.layoutPosition?.row ?? 999);
    const bRow = Number(b.layoutPosition?.row ?? 999);
    const aCol = Number(a.layoutPosition?.col ?? 999);
    const bCol = Number(b.layoutPosition?.col ?? 999);

    if (aRow !== bRow) return aRow - bRow;
    if (aCol !== bCol) return aCol - bCol;

    return naturalNumber(a.unitNumber) - naturalNumber(b.unitNumber);
  });
}

function getVentureFromRouteOrContext(app, route) {
  const params = route?.params || {};

  const routeVenture =
    params.venture ||
    params.project ||
    params.selectedVenture ||
    params.item ||
    {};

  const ventureId =
    params.ventureId ||
    params.projectId ||
    routeVenture.id ||
    routeVenture.ventureId;

  const contextVenture = ventureId ? app.getVentureById?.(ventureId) : null;

  return makeProject(contextVenture || routeVenture || {});
}

function getUnitsFromContext(app, project) {
  if (!project?.id) return [];

  const projectId = String(project.id);
  const fromGetter = app.getUnitsByVenture?.(project.id) || [];

  const fromAllUnits = (app.allUnits || []).filter(unit => {
    const unitVentureId =
      unit.ventureId ||
      unit.projectId ||
      unit.venture?.id ||
      unit.project?.id ||
      '';

    return String(unitVentureId) === projectId;
  });

  const fromProject = Array.isArray(project.units) ? project.units : [];
  const map = new Map();

  [...fromGetter, ...fromAllUnits, ...fromProject].forEach((unit, index) => {
    const unitNo =
      unit.unitNumber ||
      unit.unitNo ||
      unit.no ||
      unit.number ||
      unit.code ||
      index + 1;

    const id = unit.id || unit.unitId || `${project.id}-${unitNo}-${index}`;

    map.set(String(id), {
      ...unit,
      id,
      ventureId: unit.ventureId || project.id,
    });
  });

  return Array.from(map.values());
}

function ScreenHeader({ navigation }) {
  const goBack = () => {
    if (navigation?.canGoBack?.()) {
      navigation.goBack();
      return;
    }

    navigation?.navigate?.('ExploreVentures');
  };

  return (
    <View style={styles.header}>
      <TouchableOpacity activeOpacity={0.75} style={styles.backBtn} onPress={goBack}>
        <Ionicons name="arrow-back" size={22} color={COLORS.navy} />
      </TouchableOpacity>

      <Text style={styles.headerTitle} numberOfLines={1}>
        View Units
      </Text>

      <View style={styles.headerRightBtn}>
        <Ionicons name="grid-outline" size={22} color={COLORS.navy} />
      </View>
    </View>
  );
}

function ProjectMiniHeader({ project, layout, units }) {
  const availableCount = units.filter(item => getStatusLabel(item.status) === 'Available').length;

  return (
    <View style={styles.projectMiniCard}>
      <Image source={getImageSource(project.image)} style={styles.projectMiniImage} />

      <View style={styles.projectMiniInfo}>
        <Text style={styles.projectMiniTitle} numberOfLines={1}>
          {project.title}
        </Text>
        <Text style={styles.projectMiniSub} numberOfLines={1}>
          {project.category || layout.category} Project
        </Text>

        <View style={styles.projectMiniStatsRow}>
          <Text style={styles.projectMiniStatText}>{units.length} Units</Text>
          <Text style={styles.projectMiniDot}>•</Text>
          <Text style={styles.projectMiniStatText}>{availableCount} Available</Text>
        </View>
      </View>

      <View style={styles.readyBadge}>
        <Text style={styles.readyText}>READY</Text>
      </View>
    </View>
  );
}

function UnitListCard({ unit, project, layout, onPress }) {
  const visual = getStatusVisual(unit.status);
  const image = unit.images?.[0] || project.layoutImage || project.image || DEFAULT_IMAGE;

  const priceText =
    unit.status === 'Booked'
      ? 'Booked'
      : unit.status === 'Unavailable'
        ? 'N/A'
        : formatINR(unit.totalPropertyValue || unit.price, unit.price);

  return (
    <TouchableOpacity activeOpacity={0.88} style={styles.unitListCard} onPress={onPress}>
      <Image source={getImageSource(image)} style={styles.unitListImage} resizeMode="cover" />

      <View style={styles.unitListInfo}>
        <View style={styles.unitListTopRow}>
          <Text style={styles.unitListTitle} numberOfLines={1}>
            {unit.unitNumber}
          </Text>

          <View
            style={[
              styles.unitStatusBadge,
              { backgroundColor: visual.bg, borderColor: visual.border },
            ]}
          >
            <Ionicons name={visual.icon} size={12} color={visual.text} />
            <Text style={[styles.unitStatusText, { color: visual.text }]}>
              {unit.status}
            </Text>
          </View>
        </View>

        <Text style={styles.unitListType} numberOfLines={1}>
          {unit.dimension || unit.type || layout.unitType}
        </Text>

        <View style={styles.unitMiniGrid}>
          <View style={styles.unitMiniItem}>
            <Text style={styles.unitMiniLabel}>Area</Text>
            <Text style={styles.unitMiniValue} numberOfLines={1}>
              {unit.area || '-'}
            </Text>
          </View>

          <View style={styles.unitMiniItem}>
            <Text style={styles.unitMiniLabel}>Facing</Text>
            <Text style={styles.unitMiniValue} numberOfLines={1}>
              {unit.facing || '-'}
            </Text>
          </View>

          <View style={styles.unitMiniItem}>
            <Text style={styles.unitMiniLabel}>Price</Text>
            <Text style={[styles.unitMiniValue, styles.unitMiniPrice]} numberOfLines={1}>
              {priceText}
            </Text>
          </View>
        </View>

        <View style={styles.viewDetailsRow}>
          <Text style={styles.viewDetailsText}>Tap to view {unit.unitNumber} details</Text>
          <Ionicons name="arrow-forward" size={16} color={COLORS.navy} />
        </View>
      </View>
    </TouchableOpacity>
  );
}

export default function ViewUnitsScreen({ navigation, route }) {
  const app = useApp();

  const project = useMemo(
    () => getVentureFromRouteOrContext(app, route),
    [app.ventures, app.allUnits, route?.params]
  );

  const layout = useMemo(() => getLayoutMeta(project), [project]);

  const units = useMemo(() => {
    const contextUnits = getUnitsFromContext(app, project);
    return sortUnits(
      (contextUnits.length ? contextUnits : project.units || []).map((unit, index) =>
        normalizeUnit(unit, index, project, layout)
      )
    );
  }, [app.ventures, app.allUnits, project, layout]);

//   const openUnitDetails = unit => {
//     navigation?.navigate?.('PlotDetails', {
//       ventureId: project.id,
//       unitId: unit.id,
//       selectedUnitId: unit.id,
//       selectedUnitNo: unit.unitNumber,
//       selectedPlotNo: unit.unitNumber,
//       venture: project,
//       project,
//       unit,
//       unitDetails: unit,
//     });
//   };
const openUnitDetails = unit => {
  navigation?.navigate?.('ViewDetails', {
    ventureId: project.id,
    unitId: unit.id,
    selectedUnitId: unit.id,
    selectedUnitNo: unit.unitNumber,
    selectedPlotNo: unit.unitNumber,
    venture: project,
    project,
    unit,
    unitDetails: unit,
  });
};
  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />

      <SafeAreaView style={styles.safe}>
        <ScreenHeader navigation={navigation} />

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          <ProjectMiniHeader project={project} layout={layout} units={units} />

          <View style={styles.unitsHeadingRow}>
            <Text style={styles.unitsHeading}>Available Units</Text>
            <Text style={styles.unitsSubHeading}>
              A1, A2, A3... admin add chesina units ikkada list ga kanipisthayi.
            </Text>
          </View>

          {units.length === 0 ? (
            <View style={styles.emptyUnitsBox}>
              <Ionicons name={layout.icon} size={34} color={COLORS.navy} />
              <Text style={styles.emptyUnitsTitle}>No units added</Text>
              <Text style={styles.emptyUnitsText}>
                Admin units add chesthe ikkada automatic ga show avuthayi.
              </Text>
            </View>
          ) : (
            units.map(unit => (
              <UnitListCard
                key={unit.id}
                unit={unit}
                project={project}
                layout={layout}
                onPress={() => openUnitDetails(unit)}
              />
            ))
          )}
        </ScrollView>

        <CustomerBottomNavigation navigation={navigation} activeTab="Ventures" />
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

  scrollContent: {
    paddingHorizontal: H_PADDING,
    paddingBottom: Platform.OS === 'ios' ? 104 : 92,
  },

  header: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: H_PADDING,
    borderBottomWidth: 0.5,
    borderBottomColor: COLORS.border,
    backgroundColor: COLORS.white,
  },

  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },

  headerTitle: {
    flex: 1,
    color: COLORS.darkNavy,
    fontSize: 16,
    fontWeight: '900',
    textAlign: 'center',
  },

  headerRightBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },

  projectMiniCard: {
    marginTop: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    elevation: 2,
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 8,
  },

  projectMiniImage: {
    width: 66,
    height: 66,
    borderRadius: 12,
    backgroundColor: '#E7EDF6',
  },

  projectMiniInfo: {
    flex: 1,
    marginLeft: 12,
  },

  projectMiniTitle: {
    color: COLORS.darkNavy,
    fontSize: isTiny ? 15 : 17,
    fontWeight: '900',
  },

  projectMiniSub: {
    marginTop: 4,
    color: COLORS.text,
    fontSize: isTiny ? 11 : 12.5,
    fontWeight: '700',
  },

  projectMiniStatsRow: {
    marginTop: 7,
    flexDirection: 'row',
    alignItems: 'center',
  },

  projectMiniStatText: {
    color: COLORS.muted,
    fontSize: 10.5,
    fontWeight: '800',
  },

  projectMiniDot: {
    marginHorizontal: 5,
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: '900',
  },

  readyBadge: {
    borderRadius: 999,
    backgroundColor: COLORS.green,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },

  readyText: {
    color: COLORS.white,
    fontSize: isTiny ? 9.5 : 10.5,
    fontWeight: '900',
  },

  unitsHeadingRow: {
    marginTop: 18,
    marginBottom: 12,
  },

  unitsHeading: {
    color: COLORS.darkNavy,
    fontSize: 17,
    fontWeight: '900',
  },

  unitsSubHeading: {
    marginTop: 4,
    color: COLORS.muted,
    fontSize: 11.5,
    lineHeight: 17,
    fontWeight: '700',
  },

  unitListCard: {
    marginBottom: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    padding: 10,
    flexDirection: 'row',
    elevation: 2,
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.07,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 10,
  },

  unitListImage: {
    width: isTiny ? 92 : 106,
    height: isTiny ? 110 : 124,
    borderRadius: 13,
    backgroundColor: '#E7EDF6',
  },

  unitListInfo: {
    flex: 1,
    marginLeft: 11,
  },

  unitListTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  unitListTitle: {
    flex: 1,
    color: COLORS.darkNavy,
    fontSize: isTiny ? 20 : 23,
    fontWeight: '900',
  },

  unitStatusBadge: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 4,
    flexDirection: 'row',
    alignItems: 'center',
  },

  unitStatusText: {
    marginLeft: 3,
    fontSize: isTiny ? 8 : 9,
    fontWeight: '900',
  },

  unitListType: {
    marginTop: 4,
    color: COLORS.text,
    fontSize: 12.5,
    fontWeight: '900',
  },

  unitMiniGrid: {
    marginTop: 8,
    flexDirection: 'row',
  },

  unitMiniItem: {
    flex: 1,
    marginRight: 6,
    borderRadius: 9,
    backgroundColor: '#F6F9FD',
    paddingHorizontal: 6,
    paddingVertical: 7,
  },

  unitMiniLabel: {
    color: COLORS.muted,
    fontSize: 8.5,
    fontWeight: '800',
  },

  unitMiniValue: {
    marginTop: 2,
    color: COLORS.darkNavy,
    fontSize: isTiny ? 9.5 : 10.5,
    fontWeight: '900',
  },

  unitMiniPrice: {
    color: COLORS.green,
  },

  viewDetailsRow: {
    marginTop: 'auto',
    paddingTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },

  viewDetailsText: {
    flex: 1,
    color: COLORS.navy,
    fontSize: 11.5,
    fontWeight: '900',
  },

  emptyUnitsBox: {
    minHeight: 220,
    borderRadius: 16,
    backgroundColor: '#F7FAFF',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: COLORS.borderDark,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },

  emptyUnitsTitle: {
    marginTop: 10,
    color: COLORS.darkNavy,
    fontSize: 15,
    fontWeight: '900',
  },

  emptyUnitsText: {
    marginTop: 7,
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    fontWeight: '700',
  },
});