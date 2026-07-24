

import React, { useEffect, useMemo, useState } from 'react';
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

const HOME_LOGO = require('../../assets/images/homelogo.png');

const isTiny = width <= 330;
const isSmall = width <= 380;
const H_PADDING = isTiny ? 12 : 16;

const COLORS = {
  navy: '#07337F',
  darkNavy: '#061E54',
  white: '#FFFFFF',
  bg: '#F7FAFF',
  card: '#FFFFFF',
  border: '#DDE8F8',
  borderDark: '#BFD4F5',
  text: '#101A31',
  muted: '#5F6876',
  green: '#159620',
  greenSoft: '#EAF8ED',
  selectedBlue: '#0054C8',
  selectedBlueBg: '#EAF1FF',
  soldGrey: '#D6D9DE',
  soldText: '#9099A8',
  road: '#8D929B',
  corridor: '#7E8794',
  shadow: '#0A2E68',
  orange: '#F6A21A',
  red: '#D93025',
  redSoft: '#FDECEC',
  orangeSoft: '#FFF4DE',
  blueSoft: '#EAF1FF',
  purple: '#6941C6',
  purpleSoft: '#F4ECFF',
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

  return 'farm';
}

function getLayoutMeta(project = {}) {
  const kind = getProjectKind(project);

  if (kind === 'flat') {
    return {
      key: 'flat',
      category: 'Flats',
      unitName: 'Flat',
      reserveLabel: 'Reserve Flat',
      unitType: 'Flat',
      totalLabel: 'Total Flats',
      availableLabel: 'Available',
      unavailableLabel: 'Unavailable',
      mapTitle: 'Flat Selection Layout',
      hint: 'Tap a flat to view details',
      topRoad: 'Lift Lobby',
      innerRoad: 'Floor Corridor',
      leftRoad: 'Staircase',
      showTrees: false,
      columns: isTiny ? 3 : 4,
      icon: 'business-outline',
      highlights: [
        { label: 'Lift Access', icon: 'swap-vertical-outline' },
        { label: 'Car Parking', icon: 'car-outline' },
        { label: 'Power Backup', icon: 'flash-outline' },
        { label: '24/7 Security', icon: 'shield-checkmark-outline' },
        { label: 'Children Play Area', icon: 'happy-outline' },
        { label: 'Ready Amenities', icon: 'checkmark-circle-outline' },
      ],
    };
  }

  if (kind === 'villa') {
    return {
      key: 'villa',
      category: 'Villas',
      unitName: 'Villa',
      reserveLabel: 'Reserve Villa',
      unitType: 'Villa',
      totalLabel: 'Total Villas',
      availableLabel: 'Available',
      unavailableLabel: 'Unavailable',
      mapTitle: 'Villa Selection Layout',
      hint: 'Tap a villa to view details',
      topRoad: '50 ft Main Road',
      innerRoad: '40 ft Villa Street',
      leftRoad: 'Clubhouse Road',
      showTrees: true,
      columns: isTiny ? 3 : 4,
      icon: 'home-outline',
      highlights: [
        { label: 'Clubhouse Access', icon: 'business-outline' },
        { label: 'Private Garden Space', icon: 'leaf-outline' },
        { label: 'Wide Internal Roads', icon: 'trail-sign-outline' },
        { label: '24/7 Security', icon: 'shield-checkmark-outline' },
        { label: 'Premium Villa Zone', icon: 'diamond-outline' },
        { label: 'Clear Title Deed', icon: 'document-text-outline' },
      ],
    };
  }

  return {
    key: 'farm',
    category: 'Farm Plots',
    unitName: 'Plot',
    reserveLabel: 'Reserve Plot',
    unitType: 'Plot',
    totalLabel: 'Total Plots',
    availableLabel: 'Available',
    unavailableLabel: 'Unavailable',
    mapTitle: 'Plot Selection Layout',
    hint: 'Tap a plot to view details',
    topRoad: '40 ft Road',
    innerRoad: '33 ft Internal Road',
    leftRoad: '40 ft Road',
    showTrees: true,
    columns: isTiny ? 4 : 5,
    icon: 'grid-outline',
    highlights: [
      { label: 'Gated Community', icon: 'home-outline' },
      { label: 'Water Connection', icon: 'water-outline' },
      { label: 'Avenue Plantation', icon: 'leaf-outline' },
      { label: 'Wide Roads', icon: 'trail-sign-outline' },
      { label: 'Underground Electricity', icon: 'flash-outline' },
      { label: 'Clear Title Deed', icon: 'document-text-outline' },
    ],
  };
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

function getProjectPrice(project = {}) {
  if (project.price) return project.price;

  const unit = project.units?.find(item => item.price || item.totalPropertyValue);
  return unit?.price || unit?.totalPropertyValue || 'Price on request';
}

function makeProject(rawProject = {}) {
  const kind = getProjectKind(rawProject);
  const meta = getLayoutMeta(rawProject);

  return {
    ...rawProject,
    id: rawProject.id || rawProject.ventureId || '',
    title: getProjectTitle(rawProject),
    name: rawProject.name || rawProject.title || getProjectTitle(rawProject),
    category:
      rawProject.category ||
      (kind === 'flat' ? 'Flats' : kind === 'villa' ? 'Villas' : 'Farm Plots'),
    status: rawProject.status || 'Active',
    price: getProjectPrice(rawProject),
    image: getProjectImage(rawProject),
    layoutImage: rawProject.layoutImage || '',
    location: rawProject.location || 'Location not added',
    type:
      rawProject.type ||
      (kind === 'flat'
        ? 'Residential Flats'
        : kind === 'villa'
          ? 'Villas'
          : 'Farm Plots'),
    layoutView: rawProject.layoutView || meta.category,
    images: Array.isArray(rawProject.images) ? rawProject.images : [],
    amenities: Array.isArray(rawProject.amenities) ? rawProject.amenities : [],
    highlights: Array.isArray(rawProject.highlights) ? rawProject.highlights : [],
    units: Array.isArray(rawProject.units) ? rawProject.units : [],
  };
}

function isAvailableStatus(status) {
  return String(status || 'Available').toLowerCase() === 'available';
}

function isUnavailableStatus(status) {
  return !isAvailableStatus(status);
}

function getStatusLabel(status) {
  const value = clean(status, 'Available');
  const lower = value.toLowerCase();

  if (lower === 'available') return 'Available';
  if (lower === 'reserved') return 'Reserved';
  if (lower === 'pending') return 'Pending';
  if (lower === 'booked') return 'Booked';
  if (lower === 'sold') return 'Booked';
  if (lower === 'blocked') return 'Blocked';

  return value;
}

function getStatusVisual(status) {
  const label = getStatusLabel(status);

  if (label === 'Available') {
    return {
      bg: '#D6EFC4',
      border: '#9FD577',
      text: '#17472A',
      soft: COLORS.greenSoft,
      main: COLORS.green,
      icon: 'checkmark-circle-outline',
    };
  }

  if (label === 'Reserved' || label === 'Pending') {
    return {
      bg: COLORS.orangeSoft,
      border: '#F6B35F',
      text: COLORS.orange,
      soft: COLORS.orangeSoft,
      main: COLORS.orange,
      icon: 'time-outline',
    };
  }

  return {
    bg: COLORS.soldGrey,
    border: '#BDC3CC',
    text: COLORS.soldText,
    soft: '#F2F4F7',
    main: COLORS.soldText,
    icon: 'lock-closed-outline',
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
    ventureId: unit.ventureId || project.id,
    ventureName: unit.ventureName || project.title || project.name,
    no: clean(unitNumber, `${index + 1}`),
    unitNumber: clean(unitNumber, `${index + 1}`),
    unitType,
    type: unitType,
    status: getStatusLabel(unit.status),
    area: clean(unit.area || unit.size || unit.carpet, '-'),
    dimension: clean(
      unit.dimension ||
        unit.bhk ||
        unit.bedrooms ||
        unit.configuration ||
        unit.phase,
      '-'
    ),
    facing: clean(unit.facing, '-'),
    floor: clean(unit.floor, ''),
    tower: clean(unit.tower, ''),
    bedrooms: clean(unit.bedrooms, ''),
    phase: clean(unit.phase, ''),
    price: clean(
      unit.price ||
        unit.totalPropertyValue ||
        unit.unitPrice ||
        project.price,
      'Price on request'
    ),
    unitPrice: clean(unit.unitPrice || unit.price || unit.totalPropertyValue, ''),
    tokenAmount: clean(unit.tokenAmount, ''),
    totalPropertyValue: clean(
      unit.totalPropertyValue ||
        unit.price ||
        unit.unitPrice ||
        project.price,
      ''
    ),
    images: Array.isArray(unit.images) ? unit.images : unit.image ? [unit.image] : [],
    amenities: Array.isArray(unit.amenities) ? unit.amenities : [],
    features: Array.isArray(unit.features) ? unit.features : [],
    layoutPosition: unit.layoutPosition || null,
  };
}

function naturalNumber(value) {
  const matched = String(value || '').match(/\d+/g);
  if (!matched) return 0;
  return Number(matched.join('')) || 0;
}

function sortUnits(units = [], layout = {}) {
  return [...units].sort((a, b) => {
    const aRow = Number(a.layoutPosition?.row ?? 999);
    const bRow = Number(b.layoutPosition?.row ?? 999);
    const aCol = Number(a.layoutPosition?.col ?? 999);
    const bCol = Number(b.layoutPosition?.col ?? 999);

    if (aRow !== bRow) return aRow - bRow;
    if (aCol !== bCol) return aCol - bCol;

    if (layout.key === 'flat') {
      const towerCompare = clean(a.tower, 'Tower A').localeCompare(
        clean(b.tower, 'Tower A')
      );

      if (towerCompare !== 0) return towerCompare;

      const floorA = naturalNumber(a.floor);
      const floorB = naturalNumber(b.floor);

      if (floorA !== floorB) return floorA - floorB;
    }

    return naturalNumber(a.unitNumber) - naturalNumber(b.unitNumber);
  });
}

function chunkUnits(units = [], size = 4) {
  const rows = [];

  for (let i = 0; i < units.length; i += size) {
    rows.push(units.slice(i, i + size));
  }

  return rows;
}

function buildRealUnits(project = {}, unitsFromContext = [], layout = {}) {
  const rawUnits = unitsFromContext.length ? unitsFromContext : project.units || [];

  return sortUnits(
    rawUnits.map((unit, index) => normalizeUnit(unit, index, project, layout)),
    layout
  );
}

function getFirstSelectedUnit(units = [], routeParams = {}) {
  const requestedId =
    routeParams?.selectedUnitId ||
    routeParams?.unitId ||
    routeParams?.unit?.id ||
    routeParams?.unitDetails?.id;

  const requestedNo =
    routeParams?.selectedUnitNo ||
    routeParams?.selectedPlotNo ||
    routeParams?.unit?.unitNumber ||
    routeParams?.unitDetails?.unitNumber ||
    routeParams?.unitDetails?.no;

  if (requestedId) {
    const byId = units.find(item => item.id === requestedId);
    if (byId) return byId.id;
  }

  if (requestedNo) {
    const byNo = units.find(
      item => item.unitNumber === requestedNo || item.no === requestedNo
    );
    if (byNo) return byNo.id;
  }

  return units.find(item => isAvailableStatus(item.status))?.id || units[0]?.id || null;
}

function showUnitByFilter(status, activeFilter) {
  if (activeFilter === 'All') return true;
  if (activeFilter === 'Available') return isAvailableStatus(status);
  if (activeFilter === 'Unavailable') return isUnavailableStatus(status);
  return true;
}

function getUnitSubtitle(unit = {}, layout = {}) {
  if (layout.key === 'flat') {
    return (
      [unit.tower, unit.floor ? `Floor ${unit.floor}` : '', unit.dimension]
        .filter(Boolean)
        .join(' · ') || unit.dimension
    );
  }

  if (layout.key === 'villa') {
    return [
      unit.area,
      unit.bedrooms ? `${unit.bedrooms} Bedrooms` : '',
      unit.facing !== '-' ? `${unit.facing} Facing` : '',
    ]
      .filter(Boolean)
      .join(' · ');
  }

  return [
    unit.area,
    unit.facing !== '-' ? `${unit.facing} Facing` : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

function getRouteParams(mode, project, layout, unit) {
  return {
    mode,
    ventureId: project.id,
    unitId: unit.id,
    selectedUnitId: unit.id,
    selectedPlotNo: unit.unitNumber,
    selectedUnitNo: unit.unitNumber,
    venture: project,
    project,
    unit,
    unitType: layout.unitName,
    reserveLabel: layout.reserveLabel,
    unitDetails: {
      ...unit,
      id: unit.id,
      no: unit.unitNumber,
      unitNumber: unit.unitNumber,
      area: unit.area,
      dimension: unit.dimension,
      facing: unit.facing,
      type: unit.type || unit.unitType,
      unitType: unit.unitType,
      price: unit.price,
      unitPrice: unit.unitPrice,
      tokenAmount: unit.tokenAmount,
      floor: unit.floor,
      tower: unit.tower,
      bedrooms: unit.bedrooms,
      totalPropertyValue: unit.totalPropertyValue,
      images: unit.images,
      status: unit.status,
    },
  };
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

  const fromGetter = app.getUnitsByVenture?.(project.id);
  const fromAllUnits = (app.allUnits || []).filter(unit => unit.ventureId === project.id);
  const fromProject = Array.isArray(project.units) ? project.units : [];

  const map = new Map();

  [...(fromGetter || []), ...fromAllUnits, ...fromProject].forEach((unit, index) => {
    const id = unit.id || `${project.id}-${unit.unitNumber || unit.no || index}`;
    map.set(id, { ...unit, id });
  });

  return Array.from(map.values());
}

function ScreenHeader({ navigation, showDownload = false, title }) {
  const goBack = () => {
    if (navigation?.canGoBack?.()) {
      navigation.goBack();
      return;
    }

    navigation?.navigate?.('ExploreVentures');
  };

  return (
    <View style={styles.header}>
      <TouchableOpacity
        activeOpacity={0.75}
        style={styles.backBtn}
        onPress={goBack}
      >
        <Ionicons name="arrow-back" size={20} color={COLORS.navy} />
      </TouchableOpacity>

      {title ? (
        <Text style={styles.headerTitle} numberOfLines={1}>
          {title}
        </Text>
      ) : (
        <Image source={HOME_LOGO} style={styles.logo} resizeMode="contain" />
      )}

      <TouchableOpacity activeOpacity={0.75} style={styles.headerRightBtn}>
        {showDownload ? (
          <Ionicons name="download-outline" size={20} color={COLORS.navy} />
        ) : (
          <Ionicons name="grid-outline" size={21} color={COLORS.navy} />
        )}
      </TouchableOpacity>
    </View>
  );
}

function ProjectBanner({ project, layout }) {
  return (
    <View style={styles.projectBanner}>
      <Image source={getImageSource(project.image)} style={styles.bannerImage} />

      <View style={styles.bannerOverlay} />

      <View style={styles.projectBannerContent}>
        <View style={styles.projectBannerLeft}>
          <Text style={styles.projectTitle} numberOfLines={1}>
            {project.title}
          </Text>

          <View style={styles.locationRow}>
            <Ionicons name="location-outline" size={12} color="#D7E8FF" />
            <Text style={styles.locationText} numberOfLines={1}>
              {project.location}
            </Text>
          </View>

          <View style={styles.categoryRow}>
            <View style={styles.categoryBadge}>
              <Ionicons name={layout.icon} size={12} color={COLORS.white} />
              <Text style={styles.categoryText}>{project.category || layout.category}</Text>
            </View>

            <View style={styles.readyBadge}>
              <View style={styles.readyDot} />
              <Text style={styles.readyText}>{project.status || 'Active'}</Text>
            </View>
          </View>
        </View>

        <View style={styles.priceBadge}>
          <Text style={styles.priceLabel}>Starts from</Text>
          <Text style={styles.bannerPrice} numberOfLines={1}>
            {formatINR(project.price, project.price || 'Price on request')}
          </Text>
        </View>
      </View>
    </View>
  );
}

function UploadedLayoutPreview({ project }) {
  if (!project.layoutImage) {
    return (
      <View style={styles.noUploadedLayout}>
        <Ionicons name="image-outline" size={28} color={COLORS.navy} />
        <Text style={styles.noUploadedLayoutTitle}>Layout image not uploaded</Text>
        <Text style={styles.noUploadedLayoutText}>
          Operations Head can upload a real layout image from Venture Management.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.uploadedLayoutBox}>
      <Image source={getImageSource(project.layoutImage)} style={styles.uploadedLayoutImage} />
      <View style={styles.uploadedLayoutBadge}>
        <Ionicons name="image-outline" size={13} color={COLORS.white} />
        <Text style={styles.uploadedLayoutBadgeText}>Operations Uploaded Layout</Text>
      </View>
    </View>
  );
}

function Legend() {
  return (
    <View style={styles.legendRow}>
      {[
        { color: '#9FD577', label: 'Available' },
        { color: COLORS.selectedBlue, label: 'Selected' },
        { color: COLORS.orange, label: 'Reserved / Pending' },
        { color: COLORS.soldGrey, label: 'Booked' },
      ].map(item => (
        <View key={item.label} style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: item.color }]} />
          <Text style={styles.legendText}>{item.label}</Text>
        </View>
      ))}
    </View>
  );
}

function UnitCell({ unit, selectedUnitId, layout, activeFilter, onSelect }) {
  const selected = selectedUnitId === unit.id;
  const unavailable = isUnavailableStatus(unit.status);
  const visibleByFilter = showUnitByFilter(unit.status, activeFilter);
  const visual = getStatusVisual(unit.status);

  return (
    <TouchableOpacity
      activeOpacity={0.75}
      style={[
        styles.unitCell,
        layout.key === 'flat' && styles.flatCell,
        layout.key === 'villa' && styles.villaCell,
        {
          backgroundColor: visual.bg,
          borderColor: visual.border,
        },
        unavailable && styles.unitCellUnavailable,
        selected && styles.unitCellSelected,
        !visibleByFilter && styles.unitCellFaded,
      ]}
      onPress={() => onSelect?.(unit.id)}
    >
      <Text
        style={[
          styles.unitCellText,
          layout.key === 'villa' && styles.villaCellText,
          layout.key === 'flat' && styles.flatCellText,
          { color: visual.text },
          unavailable && styles.unitCellSoldText,
          selected && styles.unitCellSelectedText,
        ]}
        numberOfLines={1}
      >
        {unit.unitNumber}
      </Text>

      <Text
        style={[
          styles.unitMiniText,
          selected && styles.unitMiniTextSelected,
        ]}
        numberOfLines={1}
      >
        {layout.key === 'flat'
          ? unit.bhk || unit.dimension || 'Flat'
          : unit.area || layout.unitName}
      </Text>

      {selected ? (
        <Ionicons
          name="checkmark"
          size={11}
          color={COLORS.white}
          style={styles.unitCheckmark}
        />
      ) : null}
    </TouchableOpacity>
  );
}

function DynamicLayoutMap({
  layout,
  units,
  selectedUnitId,
  activeFilter = 'All',
  onSelect,
}) {
  const rows = useMemo(() => chunkUnits(units, layout.columns || 4), [units, layout]);

  if (!units.length) {
    return (
      <View style={styles.emptyUnitsBox}>
        <Ionicons name={layout.icon} size={34} color={COLORS.navy} />
        <Text style={styles.emptyUnitsTitle}>No units added</Text>
        <Text style={styles.emptyUnitsText}>
          Operations Head should add plots, flats or villas to this venture. After adding units,
          customer can select them here.
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.layoutMapBox, layout.key === 'flat' && styles.flatLayoutMapBox]}>
      {layout.showTrees ? (
        <View style={styles.treeRow}>
          {Array.from({ length: 9 }).map((_, i) => (
            <View key={`top-tree-${i}`} style={styles.treeDot} />
          ))}
        </View>
      ) : (
        <View style={styles.buildingTopBar}>
          <Ionicons name="business-outline" size={14} color={COLORS.navy} />
          <Text style={styles.buildingTopText}>Building Floor Layout</Text>
        </View>
      )}

      <View style={[styles.topRoad, layout.key === 'flat' && styles.flatTopRoad]}>
        <Text style={styles.roadText}>{layout.topRoad}</Text>
      </View>

      <View style={styles.mapMiddle}>
        <View style={[styles.leftRoad, layout.key === 'flat' && styles.flatLeftRoad]}>
          <Text style={styles.leftRoadText}>{layout.leftRoad}</Text>
        </View>

        <View style={styles.gridBox}>
          {rows.map((row, rowIndex) => (
            <View key={`row-${rowIndex}`}>
              {layout.key === 'flat' ? (
                <Text style={styles.floorLabel}>
                  {row[0]?.tower ? `${row[0].tower} · ` : ''}
                  {row[0]?.floor ? `Floor ${row[0].floor}` : `Row ${rowIndex + 1}`}
                </Text>
              ) : null}

              <View style={styles.unitRow}>
                {row.map(unit => (
                  <UnitCell
                    key={unit.id}
                    unit={unit}
                    selectedUnitId={selectedUnitId}
                    layout={layout}
                    activeFilter={activeFilter}
                    onSelect={onSelect}
                  />
                ))}

                {row.length < (layout.columns || 4)
                  ? Array.from({ length: (layout.columns || 4) - row.length }).map((_, index) => (
                      <View key={`empty-${rowIndex}-${index}`} style={styles.emptyCell} />
                    ))
                  : null}
              </View>

              {rowIndex !== rows.length - 1 ? (
                <View style={[styles.innerRoad, layout.key === 'flat' && styles.flatInnerRoad]}>
                  <Text style={styles.innerRoadText}>{layout.innerRoad}</Text>
                </View>
              ) : null}
            </View>
          ))}
        </View>
      </View>

      {layout.showTrees ? (
        <View style={styles.treeRow}>
          {Array.from({ length: 9 }).map((_, i) => (
            <View key={`bottom-tree-${i}`} style={styles.treeDot} />
          ))}
        </View>
      ) : (
        <View style={styles.parkingStrip}>
          <Ionicons name="car-outline" size={13} color={COLORS.muted} />
          <Text style={styles.parkingText}>Parking Area</Text>
        </View>
      )}
    </View>
  );
}

function SelectedUnitBar({ selectedUnit, layout }) {
  if (!selectedUnit) {
    return (
      <View style={styles.selectedBar}>
        <Text style={styles.noSelectedText}>No unit selected</Text>
      </View>
    );
  }

  const visual = getStatusVisual(selectedUnit.status);

  return (
    <View style={styles.selectedBar}>
      <View style={styles.selectedBarLeft}>
        <View style={styles.selectedNoCircle}>
          <Text style={styles.selectedNoLabel}>{layout.unitName}</Text>
          <Text style={styles.selectedNoBig} numberOfLines={1}>
            {selectedUnit.unitNumber}
          </Text>
        </View>

        <View style={styles.selectedBarInfo}>
          <Text style={styles.selectedBarTitle} numberOfLines={1}>
            {getUnitSubtitle(selectedUnit, layout)}
          </Text>
          <Text style={styles.selectedBarDim} numberOfLines={1}>
            {selectedUnit.dimension || selectedUnit.unitType}
          </Text>

          <View style={[styles.selectedStatusPill, { backgroundColor: visual.soft }]}>
            <Ionicons name={visual.icon} size={12} color={visual.main} />
            <Text style={[styles.selectedStatusText, { color: visual.main }]}>
              {selectedUnit.status}
            </Text>
          </View>
        </View>
      </View>

      <Text style={styles.selectedBarPrice} numberOfLines={1}>
        {formatINR(selectedUnit.price, selectedUnit.price)}
      </Text>
    </View>
  );
}

function StatsStrip({ layout, units }) {
  const availableCount = units.filter(unit => isAvailableStatus(unit.status)).length;
  const unavailableCount = units.length - availableCount;

  return (
    <View style={styles.statsStrip}>
      <View style={styles.statItem}>
        <Text style={styles.statNumber}>{units.length}</Text>
        <Text style={styles.statLabel}>{layout.totalLabel}</Text>
      </View>

      <View style={styles.statDivider} />

      <View style={styles.statItem}>
        <Text style={[styles.statNumber, { color: COLORS.green }]}>
          {availableCount}
        </Text>
        <Text style={styles.statLabel}>{layout.availableLabel}</Text>
      </View>

      <View style={styles.statDivider} />

      <View style={styles.statItem}>
        <Text style={[styles.statNumber, { color: COLORS.soldText }]}>
          {unavailableCount}
        </Text>
        <Text style={styles.statLabel}>{layout.unavailableLabel}</Text>
      </View>
    </View>
  );
}

function FilterTabs({ activeFilter, setActiveFilter }) {
  return (
    <View style={styles.filterRow}>
      {['All', 'Available', 'Unavailable'].map(tab => (
        <TouchableOpacity
          key={tab}
          activeOpacity={0.8}
          style={[styles.filterTab, activeFilter === tab && styles.filterTabActive]}
          onPress={() => setActiveFilter(tab)}
        >
          <Text style={[styles.filterTabText, activeFilter === tab && styles.filterTabTextActive]}>
            {tab}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

function UnitQuickCards({ selectedUnit, layout }) {
  if (!selectedUnit) return null;

  const items = [
    {
      label: layout.key === 'flat' ? 'Size' : 'Area',
      value: selectedUnit.area,
      icon: 'resize-outline',
    },
    {
      label: 'Facing',
      value: selectedUnit.facing,
      icon: 'navigate-circle-outline',
    },
    {
      label: 'Type',
      value: selectedUnit.type,
      icon: layout.icon,
    },
  ];

  return (
    <View style={styles.quickDetailsRow}>
      {items.map((item, index) => (
        <View
          key={item.label}
          style={[
            styles.quickDetailCard,
            index === items.length - 1 && { marginRight: 0 },
          ]}
        >
          <Ionicons name={item.icon} size={18} color={COLORS.navy} />
          <Text style={styles.quickDetailValue} numberOfLines={1}>
            {item.value || '-'}
          </Text>
          <Text style={styles.quickDetailLabel}>{item.label}</Text>
        </View>
      ))}
    </View>
  );
}

export default function LayoutSelectScreen({ navigation, route }) {
  const app = useApp();

  const project = useMemo(
    () => getVentureFromRouteOrContext(app, route),
    [app.ventures, app.allUnits, route?.params]
  );

  const layout = useMemo(() => getLayoutMeta(project), [project]);

  const units = useMemo(() => {
    const contextUnits = getUnitsFromContext(app, project);
    return buildRealUnits(project, contextUnits, layout);
  }, [app.ventures, app.allUnits, project, layout]);

  const [selectedUnitId, setSelectedUnitId] = useState(() =>
    getFirstSelectedUnit(units, route?.params)
  );

  const [activeFilter, setActiveFilter] = useState('All');

  useEffect(() => {
    setSelectedUnitId(getFirstSelectedUnit(units, route?.params));
  }, [units, route?.params?.selectedUnitId, route?.params?.unitId]);

  const selectedUnit = units.find(unit => unit.id === selectedUnitId) || null;

  const handleSelect = unitId => {
    setSelectedUnitId(unitId);
  };

  // const openDetails = () => {
  //   if (!selectedUnit) return;

  //   navigation?.navigate?.('PlotDetails', {
  //     ventureId: project.id,
  //     unitId: selectedUnit.id,
  //     selectedUnitId: selectedUnit.id,
  //     selectedUnitNo: selectedUnit.unitNumber,
  //     selectedPlotNo: selectedUnit.unitNumber,
  //     venture: project,
  //     project,
  //     unit: selectedUnit,
  //     unitDetails: selectedUnit,
  //   });
  // };
const openDetails = () => {
  if (!selectedUnit) return;

  navigation?.navigate?.('ViewDetails', {
    ventureId: project.id,
    unitId: selectedUnit.id,
    selectedUnitId: selectedUnit.id,
    selectedUnitNo: selectedUnit.unitNumber,
    selectedPlotNo: selectedUnit.unitNumber,
    venture: project,
    project,
    unit: selectedUnit,
    unitDetails: selectedUnit,
  });
};
  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />

      <SafeAreaView style={styles.safe}>
        <ScreenHeader navigation={navigation} showDownload />

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          <ProjectBanner project={project} layout={layout} />

          <UploadedLayoutPreview project={project} />

          <StatsStrip layout={layout} units={units} />

          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.sectionHeading}>{layout.mapTitle}</Text>
              <Text style={styles.sectionHint}>{layout.hint}</Text>
            </View>

            <View style={styles.mapBadge}>
              <Ionicons name={layout.icon} size={14} color={COLORS.navy} />
              <Text style={styles.mapBadgeText}>{layout.unitName}s</Text>
            </View>
          </View>

          <FilterTabs activeFilter={activeFilter} setActiveFilter={setActiveFilter} />

          <DynamicLayoutMap
            layout={layout}
            units={units}
            selectedUnitId={selectedUnitId}
            activeFilter={activeFilter}
            onSelect={handleSelect}
          />

          <Legend />

          <View style={styles.divider} />

          <Text style={styles.sectionHeading}>Selected {layout.unitName}</Text>

          <SelectedUnitBar selectedUnit={selectedUnit} layout={layout} />

          <UnitQuickCards selectedUnit={selectedUnit} layout={layout} />

          <TouchableOpacity
            activeOpacity={0.88}
            disabled={!selectedUnit}
            style={[styles.primaryButton, !selectedUnit && styles.disabledButton]}
            onPress={openDetails}
          >
            <Text style={styles.primaryButtonText}>View {layout.unitName} Details</Text>
            <Ionicons name="arrow-forward" size={18} color={COLORS.white} />
          </TouchableOpacity>
        </ScrollView>

        <CustomerBottomNavigation navigation={navigation} activeTab="Explore" />
      </SafeAreaView>
    </View>
  );
}

export function PlotDetailsScreen({ navigation, route }) {
  const app = useApp();

  const project = useMemo(
    () => getVentureFromRouteOrContext(app, route),
    [app.ventures, app.allUnits, route?.params]
  );

  const layout = useMemo(() => getLayoutMeta(project), [project]);

  const units = useMemo(() => {
    const contextUnits = getUnitsFromContext(app, project);
    return buildRealUnits(project, contextUnits, layout);
  }, [app.ventures, app.allUnits, project, layout]);

  const initialUnitId =
    route?.params?.unitId ||
    route?.params?.selectedUnitId ||
    route?.params?.unit?.id ||
    route?.params?.unitDetails?.id ||
    getFirstSelectedUnit(units, route?.params);

  const [detailUnitId, setDetailUnitId] = useState(initialUnitId);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [toast, setToast] = useState('');

  useEffect(() => {
    setDetailUnitId(initialUnitId);
  }, [initialUnitId]);

  const selectedUnit =
    units.find(unit => unit.id === detailUnitId) ||
    units.find(unit => unit.unitNumber === route?.params?.selectedUnitNo) ||
    units.find(unit => unit.unitNumber === route?.params?.selectedPlotNo) ||
    normalizeUnit(route?.params?.unit || route?.params?.unitDetails || {}, 0, project, layout);

  const images = useMemo(() => {
    const gallery = [
      ...(selectedUnit?.images || []),
      ...(project?.images || []),
      project?.layoutImage,
      project?.image,
      DEFAULT_IMAGE,
    ].filter(Boolean);

    return [...new Set(gallery)];
  }, [selectedUnit, project]);

  useEffect(() => {
    setSelectedImageIndex(0);
  }, [selectedUnit?.id]);

  const displayImage = images[selectedImageIndex] || DEFAULT_IMAGE;

  const showToast = message => {
    setToast(message);
    setTimeout(() => setToast(''), 1700);
  };

  const openBookingScreen = mode => {
    if (!selectedUnit?.id) {
      showToast('Unit details not found.');
      return;
    }

    if (mode === 'reserve' && !isAvailableStatus(selectedUnit.status)) {
      showToast(`${selectedUnit.unitNumber} is ${selectedUnit.status}. Choose another available ${layout.unitName.toLowerCase()}.`);
      openAnotherUnitSelector();
      return;
    }

    const params = getRouteParams(mode, project, layout, selectedUnit);

    if (mode === 'reserve') {
      navigation?.navigate?.('ReservePaymentSummary', params);
      return;
    }

    navigation?.navigate?.('BookSiteVisit', params);
  };

  const openAnotherUnitSelector = () => {
    if (!project?.id) {
      showToast('Venture details not found.');
      return;
    }

    navigation?.navigate?.('LayoutSelect', {
      ventureId: project.id,
      venture: project,
      project,
      openMode: 'reserve_another',
    });
  };

  const visual = getStatusVisual(selectedUnit?.status);
  const canReserveSelectedUnit = isAvailableStatus(selectedUnit?.status);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />

      <SafeAreaView style={styles.safe}>
        <ScreenHeader
          navigation={navigation}
          title={`${layout.unitName} No. ${selectedUnit?.unitNumber || '-'}`}
        />

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.detailsContent}
        >
          {toast ? (
            <View style={styles.toastBox}>
              <Text style={styles.toastText}>{toast}</Text>
            </View>
          ) : null}

          <View style={styles.heroImageBox}>
            <Image
              source={getImageSource(displayImage)}
              style={styles.heroImage}
              resizeMode="cover"
            />

            <View style={styles.heroOverlay}>
              <View style={[styles.heroBadge, { backgroundColor: visual.soft }]}>
                <Ionicons name={visual.icon} size={13} color={visual.main} />
                <Text style={[styles.heroBadgeText, { color: visual.main }]}>
                  {selectedUnit?.status || 'Available'}
                </Text>
              </View>
            </View>
          </View>

          {images.length > 1 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.thumbnailRow}
            >
              {images.map((image, index) => (
                <TouchableOpacity
                  key={`${image}-${index}`}
                  activeOpacity={0.85}
                  style={[
                    styles.thumbnailBox,
                    selectedImageIndex === index && styles.thumbnailBoxActive,
                  ]}
                  onPress={() => setSelectedImageIndex(index)}
                >
                  <Image source={getImageSource(image)} style={styles.thumbnailImage} />
                </TouchableOpacity>
              ))}
            </ScrollView>
          ) : null}

          <View style={styles.detailTitleBlock}>
            <Text style={styles.unitNumberBig}>
              {layout.unitName} No. {selectedUnit?.unitNumber || '-'}
            </Text>
            <Text style={styles.projectSubTitle}>{project.title}</Text>

            <View style={styles.detailLocationRow}>
              <Ionicons name="location-outline" size={13} color={COLORS.muted} />
              <Text style={styles.detailLocationText}>
                {project.location}
              </Text>
            </View>
          </View>

          <View style={styles.priceHeroCard}>
            <View style={{ flex: 1 }}>
              <Text style={styles.priceHeroLabel}>{layout.unitName} Price</Text>
              <Text style={styles.priceHeroValue} numberOfLines={1}>
                {formatINR(selectedUnit?.price, selectedUnit?.price)}
              </Text>
            </View>

            <View style={styles.typeBox}>
              <Text style={styles.typeBoxLabel}>Property Type</Text>
              <Text style={styles.typeBoxValue} numberOfLines={1}>
                {selectedUnit?.type || layout.unitType}
              </Text>
            </View>
          </View>

          <View style={styles.sectionBlock}>
            <Text style={styles.sectionHeading}>{layout.unitName} Details</Text>

            <View style={styles.detailsTable}>
              {[
                [`${layout.unitName} Number`, selectedUnit?.unitNumber || '-'],
                [layout.key === 'flat' ? 'Flat Size' : `${layout.unitName} Area`, selectedUnit?.area || '-'],
                [layout.key === 'flat' ? 'Configuration' : 'Dimension', selectedUnit?.dimension || '-'],
                ['Facing', selectedUnit?.facing || '-'],
                ['Status', selectedUnit?.status || '-'],
                ['Property Type', selectedUnit?.type || layout.unitType],
                ['Total Value', formatINR(selectedUnit?.totalPropertyValue || selectedUnit?.price, selectedUnit?.price)],
                ...(layout.key === 'flat'
                  ? [
                      ['Tower', selectedUnit?.tower || '-'],
                      ['Floor', selectedUnit?.floor || '-'],
                    ]
                  : []),
                ...(layout.key === 'villa'
                  ? [['Bedrooms', selectedUnit?.bedrooms || '-']]
                  : []),
              ].map(([label, value], index, arr) => (
                <View
                  key={`${label}-${index}`}
                  style={[
                    styles.detailsTableRow,
                    index === arr.length - 1 && { borderBottomWidth: 0 },
                  ]}
                >
                  <Text style={styles.tableLabel}>{label}</Text>
                  <Text style={styles.tableValue} numberOfLines={1}>
                    {value}
                  </Text>
                </View>
              ))}
            </View>
          </View>

          <View style={styles.sectionBlock}>
            <Text style={styles.sectionHeading}>
              Location in {layout.key === 'flat' ? 'Building' : 'Layout'}
            </Text>

            <UploadedLayoutPreview project={project} />

            <DynamicLayoutMap
              layout={layout}
              units={units}
              selectedUnitId={selectedUnit?.id}
              activeFilter="All"
              onSelect={unitId => {
                const nextUnit = units.find(item => item.id === unitId);

                if (!nextUnit) return;

                setDetailUnitId(nextUnit.id);

                navigation?.setParams?.({
                  unitId: nextUnit.id,
                  selectedUnitId: nextUnit.id,
                  selectedUnitNo: nextUnit.unitNumber,
                  selectedPlotNo: nextUnit.unitNumber,
                  unit: nextUnit,
                  unitDetails: nextUnit,
                });
              }}
            />

            <Legend />
          </View>

          <View style={styles.sectionBlock}>
            <Text style={styles.sectionHeading}>Amenities & Highlights</Text>

            <View style={styles.highlightsGrid}>
              {[
                ...layout.highlights,
                ...(selectedUnit?.amenities || []).map(item => ({
                  label: typeof item === 'string' ? item : item?.label || item?.title,
                  icon: 'checkmark-circle-outline',
                })),
                ...(selectedUnit?.features || []).map(item => ({
                  label: typeof item === 'string' ? item : item?.label || item?.title,
                  icon: 'checkmark-circle-outline',
                })),
              ]
                .filter(item => item?.label)
                .slice(0, 10)
                .map((item, index) => (
                  <View key={`${item.label}-${index}`} style={styles.highlightCard}>
                    <View style={styles.highlightIconBox}>
                      <Ionicons name={item.icon} size={20} color={COLORS.green} />
                    </View>

                    <Text style={styles.highlightText}>{item.label}</Text>
                  </View>
                ))}
            </View>
          </View>

          <View style={styles.actionButtonsRow}>
            <TouchableOpacity
              activeOpacity={0.88}
              style={styles.bookVisitButton}
              onPress={() => openBookingScreen('visit')}
            >
              <Ionicons name="calendar-outline" size={17} color={COLORS.navy} />
              <Text style={styles.bookVisitText}>Book Visit</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.88}
              disabled={!selectedUnit}
              style={[
                styles.reserveNowButton,
                !selectedUnit && styles.disabledReserveButton,
                selectedUnit && !canReserveSelectedUnit && styles.chooseAnotherButton,
              ]}
              onPress={() => {
                if (canReserveSelectedUnit) {
                  openBookingScreen('reserve');
                  return;
                }

                openAnotherUnitSelector();
              }}
            >
              <Ionicons
                name={canReserveSelectedUnit ? 'home-outline' : 'grid-outline'}
                size={17}
                color={COLORS.white}
              />
              <Text style={styles.reserveNowText}>
                {canReserveSelectedUnit
                  ? layout.reserveLabel
                  : `Choose Another ${layout.unitName}`}
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>

        <CustomerBottomNavigation navigation={navigation} activeTab="Explore" />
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

  detailsContent: {
    paddingHorizontal: H_PADDING,
    paddingBottom: Platform.OS === 'ios' ? 106 : 94,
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
    backgroundColor: '#F0F4FA',
  },

  logo: {
    width: isTiny ? 130 : 150,
    height: 36,
    marginLeft: 8,
  },

  headerTitle: {
    flex: 1,
    marginLeft: 10,
    color: COLORS.darkNavy,
    fontSize: 16,
    fontWeight: '900',
  },

  headerRightBtn: {
    marginLeft: 'auto',
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F0F4FA',
  },

  projectBanner: {
    marginTop: 14,
    borderRadius: 18,
    minHeight: 162,
    overflow: 'hidden',
    backgroundColor: COLORS.navy,
  },

  bannerImage: {
    width: '100%',
    height: '100%',
    position: 'absolute',
  },

  bannerOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(6, 30, 84, 0.72)',
  },

  projectBannerContent: {
    flex: 1,
    minHeight: 162,
    paddingHorizontal: 16,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },

  projectBannerLeft: {
    flex: 1,
    marginRight: 10,
  },

  projectTitle: {
    color: COLORS.white,
    fontSize: isTiny ? 17 : 20,
    fontWeight: '900',
    lineHeight: 25,
  },

  locationRow: {
    marginTop: 5,
    flexDirection: 'row',
    alignItems: 'center',
  },

  locationText: {
    marginLeft: 4,
    color: '#D7E8FF',
    fontSize: 11.5,
    fontWeight: '700',
    flexShrink: 1,
  },

  categoryRow: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },

  categoryBadge: {
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 9,
    paddingVertical: 5,
    marginRight: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },

  categoryText: {
    marginLeft: 5,
    color: 'rgba(255,255,255,0.95)',
    fontSize: 10.5,
    fontWeight: '900',
  },

  readyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    backgroundColor: COLORS.greenSoft,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },

  readyDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.green,
    marginRight: 5,
  },

  readyText: {
    color: COLORS.green,
    fontSize: 10,
    fontWeight: '900',
  },

  priceBadge: {
    alignItems: 'flex-end',
    maxWidth: width * 0.34,
  },

  priceLabel: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 10,
    fontWeight: '800',
  },

  bannerPrice: {
    marginTop: 3,
    color: COLORS.white,
    fontSize: isTiny ? 13 : 15.5,
    fontWeight: '900',
  },

  uploadedLayoutBox: {
    marginTop: 14,
    height: 154,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#E7EDF6',
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  uploadedLayoutImage: {
    width: '100%',
    height: '100%',
  },

  uploadedLayoutBadge: {
    position: 'absolute',
    left: 10,
    top: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(7,51,127,0.9)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    flexDirection: 'row',
    alignItems: 'center',
  },

  uploadedLayoutBadgeText: {
    marginLeft: 5,
    color: COLORS.white,
    fontSize: 10,
    fontWeight: '900',
  },

  noUploadedLayout: {
    marginTop: 14,
    minHeight: 122,
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: COLORS.borderDark,
    backgroundColor: '#F7FAFF',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
  },

  noUploadedLayoutTitle: {
    marginTop: 7,
    color: COLORS.darkNavy,
    fontSize: 13,
    fontWeight: '900',
  },

  noUploadedLayoutText: {
    marginTop: 4,
    color: COLORS.muted,
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
    fontWeight: '700',
  },

  statsStrip: {
    marginTop: 14,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    flexDirection: 'row',
    overflow: 'hidden',
    elevation: 2,
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 8,
  },

  statItem: {
    flex: 1,
    paddingVertical: 14,
    alignItems: 'center',
  },

  statNumber: {
    color: COLORS.darkNavy,
    fontSize: 20,
    fontWeight: '900',
    lineHeight: 24,
  },

  statLabel: {
    marginTop: 3,
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: '800',
  },

  statDivider: {
    width: 1,
    backgroundColor: COLORS.border,
    marginVertical: 10,
  },

  sectionHeader: {
    marginTop: 20,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  sectionHeading: {
    color: COLORS.darkNavy,
    fontSize: 15.5,
    fontWeight: '900',
  },

  sectionHint: {
    marginTop: 3,
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '700',
  },

  mapBadge: {
    minHeight: 30,
    borderRadius: 999,
    backgroundColor: COLORS.blueSoft,
    borderWidth: 1,
    borderColor: COLORS.borderDark,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },

  mapBadgeText: {
    marginLeft: 5,
    color: COLORS.navy,
    fontSize: 10.5,
    fontWeight: '900',
  },

  filterRow: {
    flexDirection: 'row',
    marginBottom: 12,
  },

  filterTab: {
    height: 32,
    paddingHorizontal: 14,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
    backgroundColor: '#F0F4FA',
  },

  filterTabActive: {
    backgroundColor: COLORS.navy,
  },

  filterTabText: {
    color: COLORS.darkNavy,
    fontSize: 12,
    fontWeight: '800',
  },

  filterTabTextActive: {
    color: COLORS.white,
  },

  layoutMapBox: {
    borderRadius: 16,
    backgroundColor: '#F0F4F9',
    padding: isTiny ? 8 : 11,
    borderWidth: 1,
    borderColor: '#DDE4EF',
  },

  flatLayoutMapBox: {
    backgroundColor: '#F5F8FD',
  },

  treeRow: {
    height: 15,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    marginVertical: 3,
  },

  treeDot: {
    width: 11,
    height: 11,
    borderRadius: 5.5,
    backgroundColor: '#3E9C27',
    borderWidth: 1,
    borderColor: '#237A15',
  },

  buildingTopBar: {
    height: 27,
    borderRadius: 8,
    backgroundColor: '#E7EFFB',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginBottom: 5,
  },

  buildingTopText: {
    marginLeft: 5,
    color: COLORS.navy,
    fontSize: 11,
    fontWeight: '900',
  },

  topRoad: {
    height: 26,
    borderRadius: 5,
    backgroundColor: COLORS.road,
    alignItems: 'center',
    justifyContent: 'center',
  },

  flatTopRoad: {
    backgroundColor: COLORS.corridor,
  },

  roadText: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.3,
  },

  mapMiddle: {
    flexDirection: 'row',
    marginVertical: 2,
  },

  leftRoad: {
    width: 28,
    backgroundColor: COLORS.road,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 3,
    borderRadius: 5,
  },

  flatLeftRoad: {
    backgroundColor: COLORS.corridor,
  },

  leftRoadText: {
    width: 92,
    color: COLORS.white,
    fontSize: 9,
    fontWeight: '900',
    textAlign: 'center',
    transform: [{ rotate: '-90deg' }],
  },

  gridBox: {
    flex: 1,
  },

  floorLabel: {
    color: COLORS.muted,
    fontSize: 9,
    fontWeight: '900',
    marginLeft: 2,
    marginBottom: 2,
  },

  unitRow: {
    flexDirection: 'row',
  },

  unitCell: {
    flex: 1,
    height: isTiny ? 47 : isSmall ? 52 : 58,
    margin: 1.5,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },

  flatCell: {
    height: isTiny ? 43 : isSmall ? 48 : 52,
    borderRadius: 8,
  },

  villaCell: {
    borderRadius: 9,
  },

  unitCellSelected: {
    backgroundColor: COLORS.selectedBlue,
    borderColor: '#003DA5',
  },

  unitCellUnavailable: {
    opacity: 0.94,
  },

  unitCellFaded: {
    opacity: 0.28,
  },

  unitCellText: {
    fontSize: isTiny ? 9.5 : 10.5,
    fontWeight: '900',
    textAlign: 'center',
  },

  villaCellText: {
    fontSize: isTiny ? 9.2 : 10,
  },

  flatCellText: {
    fontSize: isTiny ? 9.2 : 10,
  },

  unitMiniText: {
    marginTop: 2,
    color: COLORS.muted,
    fontSize: 8,
    fontWeight: '800',
  },

  unitMiniTextSelected: {
    color: 'rgba(255,255,255,0.85)',
  },

  unitCellSelectedText: {
    color: COLORS.white,
  },

  unitCellSoldText: {
    color: COLORS.soldText,
  },

  unitCheckmark: {
    position: 'absolute',
    bottom: 3,
    right: 4,
  },

  emptyCell: {
    flex: 1,
    height: isTiny ? 47 : isSmall ? 52 : 58,
    margin: 1.5,
  },

  innerRoad: {
    height: 20,
    backgroundColor: COLORS.road,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 3,
    marginVertical: 2,
  },

  flatInnerRoad: {
    height: 18,
    backgroundColor: COLORS.corridor,
  },

  innerRoadText: {
    color: COLORS.white,
    fontSize: 9,
    fontWeight: '900',
  },

  parkingStrip: {
    height: 27,
    borderRadius: 8,
    backgroundColor: '#EEF2F7',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginTop: 6,
  },

  parkingText: {
    marginLeft: 5,
    color: COLORS.muted,
    fontSize: 10.5,
    fontWeight: '900',
  },

  emptyUnitsBox: {
    minHeight: 180,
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

  legendRow: {
    marginTop: 14,
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
  },

  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 7,
    marginBottom: 5,
  },

  legendDot: {
    width: 12,
    height: 12,
    borderRadius: 3,
    marginRight: 5,
  },

  legendText: {
    color: COLORS.muted,
    fontSize: 10.5,
    fontWeight: '800',
  },

  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 18,
  },

  selectedBar: {
    marginTop: 10,
    borderRadius: 15,
    borderWidth: 1.5,
    borderColor: COLORS.selectedBlue,
    backgroundColor: COLORS.selectedBlueBg,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  selectedBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },

  selectedNoCircle: {
    width: 60,
    height: 60,
    borderRadius: 12,
    backgroundColor: COLORS.navy,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },

  selectedNoLabel: {
    color: 'rgba(255,255,255,0.68)',
    fontSize: 8,
    fontWeight: '800',
  },

  selectedNoBig: {
    color: COLORS.white,
    fontSize: isTiny ? 10.5 : 12,
    fontWeight: '900',
    lineHeight: 16,
    textAlign: 'center',
  },

  selectedBarInfo: {
    marginLeft: 11,
    flex: 1,
  },

  selectedBarTitle: {
    color: COLORS.darkNavy,
    fontSize: 13,
    fontWeight: '900',
  },

  selectedBarDim: {
    marginTop: 3,
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '800',
  },

  selectedStatusPill: {
    alignSelf: 'flex-start',
    marginTop: 6,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
    flexDirection: 'row',
    alignItems: 'center',
  },

  selectedStatusText: {
    marginLeft: 4,
    fontSize: 9.5,
    fontWeight: '900',
  },

  selectedBarPrice: {
    color: COLORS.green,
    fontSize: isTiny ? 12 : 14,
    fontWeight: '900',
    marginLeft: 8,
    maxWidth: width * 0.28,
  },

  noSelectedText: {
    color: COLORS.muted,
    fontSize: 13,
    fontWeight: '800',
  },

  quickDetailsRow: {
    marginTop: 12,
    flexDirection: 'row',
  },

  quickDetailCard: {
    flex: 1,
    marginRight: 8,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    paddingVertical: 10,
    paddingHorizontal: 4,
    alignItems: 'center',
  },

  quickDetailValue: {
    marginTop: 5,
    color: COLORS.darkNavy,
    fontSize: 11.5,
    fontWeight: '900',
  },

  quickDetailLabel: {
    marginTop: 3,
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: '800',
  },

  primaryButton: {
    marginTop: 18,
    height: 54,
    borderRadius: 13,
    backgroundColor: COLORS.navy,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 10,
  },

  disabledButton: {
    opacity: 0.45,
  },

  primaryButtonText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '900',
    marginRight: 8,
  },

  toastBox: {
    marginTop: 12,
    borderRadius: 10,
    backgroundColor: COLORS.darkNavy,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },

  toastText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '900',
    textAlign: 'center',
  },

  heroImageBox: {
    marginTop: 14,
    borderRadius: 18,
    overflow: 'hidden',
    height: 196,
    backgroundColor: '#E7EDF6',
  },

  heroImage: {
    width: '100%',
    height: '100%',
  },

  heroOverlay: {
    position: 'absolute',
    top: 12,
    right: 12,
  },

  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },

  heroBadgeText: {
    marginLeft: 5,
    fontSize: 11,
    fontWeight: '900',
  },

  thumbnailRow: {
    paddingTop: 10,
  },

  thumbnailBox: {
    width: 60,
    height: 50,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: 'transparent',
    marginRight: 8,
    overflow: 'hidden',
  },

  thumbnailBoxActive: {
    borderColor: COLORS.navy,
  },

  thumbnailImage: {
    width: '100%',
    height: '100%',
  },

  detailTitleBlock: {
    marginTop: 16,
  },

  unitNumberBig: {
    color: COLORS.darkNavy,
    fontSize: isTiny ? 22 : 25,
    fontWeight: '900',
    lineHeight: 32,
  },

  projectSubTitle: {
    marginTop: 2,
    color: COLORS.navy,
    fontSize: 13,
    fontWeight: '900',
  },

  detailLocationRow: {
    marginTop: 5,
    flexDirection: 'row',
    alignItems: 'center',
  },

  detailLocationText: {
    flex: 1,
    marginLeft: 4,
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: '700',
  },

  priceHeroCard: {
    marginTop: 14,
    borderRadius: 15,
    backgroundColor: COLORS.navy,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  priceHeroLabel: {
    color: 'rgba(255,255,255,0.68)',
    fontSize: 11,
    fontWeight: '800',
  },

  priceHeroValue: {
    color: COLORS.white,
    fontSize: isTiny ? 18 : 21,
    fontWeight: '900',
    marginTop: 2,
  },

  typeBox: {
    alignItems: 'flex-end',
    borderLeftWidth: 1,
    borderLeftColor: 'rgba(255,255,255,0.16)',
    paddingLeft: 14,
    marginLeft: 10,
    maxWidth: width * 0.36,
  },

  typeBoxLabel: {
    color: 'rgba(255,255,255,0.68)',
    fontSize: 10.5,
    fontWeight: '800',
  },

  typeBoxValue: {
    color: '#9FD577',
    fontSize: isTiny ? 12 : 14,
    fontWeight: '900',
    marginTop: 2,
  },

  sectionBlock: {
    marginTop: 22,
  },

  detailsTable: {
    marginTop: 10,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    overflow: 'hidden',
  },

  detailsTableRow: {
    minHeight: 46,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },

  tableLabel: {
    flex: 1,
    color: COLORS.muted,
    fontSize: 12.5,
    fontWeight: '800',
  },

  tableValue: {
    color: COLORS.darkNavy,
    fontSize: 13,
    fontWeight: '900',
    maxWidth: '56%',
    textAlign: 'right',
  },

  highlightsGrid: {
    marginTop: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },

  highlightCard: {
    width: '50%',
    paddingRight: 8,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },

  highlightIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.greenSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 9,
  },

  highlightText: {
    flex: 1,
    color: COLORS.darkNavy,
    fontSize: 11.5,
    fontWeight: '800',
    lineHeight: 16,
  },

  actionButtonsRow: {
    marginTop: 22,
    marginBottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
  },

  bookVisitButton: {
    flex: 1,
    height: 52,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: COLORS.navy,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginRight: 9,
  },

  bookVisitText: {
    marginLeft: 6,
    color: COLORS.navy,
    fontSize: 13,
    fontWeight: '900',
  },

  reserveNowButton: {
    flex: 1.35,
    height: 52,
    borderRadius: 14,
    backgroundColor: COLORS.navy,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    elevation: 3,
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.18,
    shadowOffset: { width: 0, height: 5 },
    shadowRadius: 10,
  },

  disabledReserveButton: {
    backgroundColor: '#9AA3B2',
  },

  chooseAnotherButton: {
    backgroundColor: COLORS.orange,
  },

  reserveNowText: {
    marginLeft: 6,
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '900',
  },
});