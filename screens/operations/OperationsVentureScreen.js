

import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Image,
  TextInput,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import OperationsBottomNavigation from '../../navigation/OperationsBottomNavigation';
import { useApp } from '../../context/AppContext';

const LOGO = require('../../assets/images/homelogo.png');

const COLORS = {
  navy: '#082B5F',
  navyDark: '#061B3E',
  text: '#24314D',
  muted: '#667085',
  teal: '#008B8B',
  tealDark: '#006E70',
  tealSoft: '#E7F8F7',
  white: '#FFFFFF',
  bg: '#FBFEFF',
  line: '#E2E8F0',
  green: '#2F8A19',
  greenSoft: '#EAF8E4',
  orange: '#F57C00',
  orangeSoft: '#FFF0DF',
  blue: '#0C65A8',
  blueSoft: '#E9F4FF',
  red: '#D92D20',
  redSoft: '#FFE7E5',
  greySoft: '#F2F4F7',
};

const SHADOW = {
  shadowColor: '#0B1F3D',
  shadowOpacity: 0.07,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 6 },
  elevation: 4,
};

const VENTURE_TYPES = ['Farm Plots', 'Residential Flats', 'Villas'];
const UNIT_STATUS = ['Available', 'Pending', 'Booked'];
const FACING_OPTIONS = ['East', 'West', 'North', 'South'];
const BHK_OPTIONS = ['1 BHK', '2 BHK', '3 BHK', '4 BHK'];

const FALLBACK_IMAGE =
  'https://placehold.co/900x560/EFF6FF/082B5F/png?text=Aurov+Realty';

function getUnitTypeByVenture(type) {
  const value = String(type || '').toLowerCase();

  if (value.includes('flat') || value.includes('apartment')) return 'Flat';
  if (value.includes('villa')) return 'Villa';

  return 'Plot';
}

function getUnitPlural(unitType) {
  const type = String(unitType || '').toLowerCase();
  if (type.includes('flat')) return 'Flats';
  if (type.includes('villa')) return 'Villas';
  return 'Plots';
}

function getUnitPrefix(unitTypeOrVentureType) {
  const unitType = getUnitTypeByVenture(unitTypeOrVentureType);
  if (unitType === 'Flat') return 'FLAT';
  if (unitType === 'Villa') return 'VILLA';
  return 'PLOT';
}

function toPositiveInteger(value, fallback = 1) {
  const number = Number.parseInt(String(value || '').replace(/[^0-9]/g, ''), 10);
  return Number.isFinite(number) && number > 0 ? number : fallback;
}

function getGeneratedUnitNumber(prefix, startNumber, index = 0) {
  const cleanPrefix = String(prefix || 'UNIT').trim().toUpperCase().replace(/\s+/g, '-');
  const number = toPositiveInteger(startNumber, 1) + index;
  return `${cleanPrefix}-${String(number).padStart(2, '0')}`;
}

function getBulkLimitLabel(unitType) {
  return `How many ${getUnitPlural(unitType)} to add *`;
}

function getBulkRangeText(unitForm) {
  const count = toPositiveInteger(unitForm.unitCount, 1);
  const first = getGeneratedUnitNumber(unitForm.unitPrefix, unitForm.startNumber, 0);
  const last = getGeneratedUnitNumber(unitForm.unitPrefix, unitForm.startNumber, count - 1);
  return count > 1 ? `${first} to ${last}` : (String(unitForm.unitNumber || '').trim() || first);
}

function getDefaultLayoutView(type) {
  const value = String(type || '').toLowerCase();

  if (value.includes('flat') || value.includes('apartment')) return 'Flats';
  if (value.includes('villa')) return 'Villas';

  return 'Plots';
}

function emptyVentureForm() {
  return {
    name: '',
    type: 'Farm Plots',
    layoutView: 'Plots',
    location: '',
    rera: '',
    description: '',
    layoutImage: '',
    images: [],
  };
}

function emptyUnitForm(ventureType) {
  const unitType = getUnitTypeByVenture(ventureType);

  return {
    unitType,
    unitCount: '1',
    unitPrefix: getUnitPrefix(unitType),
    startNumber: '1',
    unitNumber: '',
    area: '',
    facing: '',
    bhk: '',
    floor: '',
    tower: '',
    bedrooms: '',
    price: '',
    status: 'Available',
    images: [],
  };
}

function getImageSource(image) {
  if (!image) return { uri: FALLBACK_IMAGE };
  if (typeof image === 'string') return { uri: image.trim() || FALLBACK_IMAGE };
  if (image && typeof image === 'object' && 'uri' in image && !String(image.uri || '').trim()) return { uri: FALLBACK_IMAGE };
  return image;
}

function normalizeVenture(venture = {}) {
  const units = Array.isArray(venture.units) ? venture.units : [];
  const type = venture.type || venture.category || 'Farm Plots';

  const available = units.filter(unit => String(unit.status).toLowerCase() === 'available').length;
  const pending = units.filter(unit => String(unit.status).toLowerCase() === 'pending').length;
  const booked = units.filter(unit => String(unit.status).toLowerCase() === 'booked').length;

  return {
    ...venture,
    id: venture.id,
    name: venture.name || venture.title || 'Untitled Venture',
    title: venture.title || venture.name || 'Untitled Venture',
    location: venture.location || 'Location not added',
    type,
    category: venture.category || type,
    layoutView: venture.layoutView || getDefaultLayoutView(type),
    status: venture.status || 'Active',
    rera: venture.rera || 'Not Added',
    description: venture.description || '',
    layoutImage: venture.layoutImage || '',
    images: Array.isArray(venture.images) ? venture.images : [],
    units,
    totalUnits: units.length,
    available,
    pending,
    booked,
  };
}

function normalizeUnit(unit = {}, venture = {}) {
  const type = unit.unitType || unit.type || getUnitTypeByVenture(venture.type);

  return {
    ...unit,
    id: unit.id,
    ventureId: unit.ventureId || venture.id,
    ventureName: unit.ventureName || venture.name || venture.title,
    unitType: type,
    type,
    unitNumber: unit.unitNumber || unit.no || unit.unitNo || '',
    no: unit.no || unit.unitNumber || unit.unitNo || '',
    area: unit.area || '',
    facing: unit.facing || '',
    bhk: unit.bhk || '',
    floor: unit.floor || '',
    tower: unit.tower || '',
    bedrooms: unit.bedrooms || '',
    price: unit.price || unit.totalPropertyValue || '',
    totalPropertyValue: unit.totalPropertyValue || unit.price || '',
    status: unit.status || 'Available',
    images: Array.isArray(unit.images) ? unit.images : [],
  };
}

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
    if (currentState?.routeNames?.includes(routeName)) return navigation;

    const parent = navigation?.getParent?.();
    const parentState = parent?.getState?.();
    if (parentState?.routeNames?.includes(routeName)) return parent;

    const grandParent = parent?.getParent?.();
    const grandParentState = grandParent?.getState?.();
    if (grandParentState?.routeNames?.includes(routeName)) return grandParent;
  } catch (error) {
    return navigation;
  }

  return navigation;
}

function safeNavigate(navigation, routeOptions, params = {}) {
  if (!navigation) return;

  const routeList = Array.isArray(routeOptions) ? routeOptions : [routeOptions];
  const allRoutes = getAllRouteNames(navigation);

  if (!allRoutes.length) {
    navigation?.navigate?.(routeList[0], params);
    return;
  }

  const routeName = routeList.find(item => allRoutes.includes(item));

  if (!routeName) return;

  const targetNavigation = getNavigationForRoute(navigation, routeName);
  targetNavigation?.navigate?.(routeName, params);
}

export default function OperationsVentureScreen({ navigation }) {
  const app = useApp();
  const { width, height } = useWindowDimensions();

  const ventures = useMemo(() => {
    return (app.ventures || []).map(normalizeVenture);
  }, [app.ventures]);

  const [screen, setScreen] = useState('list');
  const [search, setSearch] = useState('');
  const [selectedVentureId, setSelectedVentureId] = useState(null);
  const [selectedUnitId, setSelectedUnitId] = useState(null);

  const [createStep, setCreateStep] = useState(1);
  const [unitStep, setUnitStep] = useState(1);

  const [ventureForm, setVentureForm] = useState(emptyVentureForm());
  const [unitForm, setUnitForm] = useState(emptyUnitForm('Farm Plots'));

  const [message, setMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const selectedVenture = useMemo(() => {
    return ventures.find(item => item.id === selectedVentureId) || null;
  }, [ventures, selectedVentureId]);

  const selectedUnit = useMemo(() => {
    if (!selectedVenture) return null;
    return selectedVenture.units.find(item => item.id === selectedUnitId) || null;
  }, [selectedVenture, selectedUnitId]);

  const selectedVentureUnits = useMemo(() => {
    if (!selectedVenture) return [];
    return (selectedVenture.units || []).map(unit => normalizeUnit(unit, selectedVenture));
  }, [selectedVenture]);

  const filteredVentures = useMemo(() => {
    const q = search.trim().toLowerCase();

    if (!q) return ventures;

    return ventures.filter(
      item =>
        item.name.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q) ||
        item.type.toLowerCase().includes(q)
    );
  }, [ventures, search]);

  const counts = useMemo(
    () => ({
      total: ventures.length,
      farm: ventures.filter(v => v.type === 'Farm Plots').length,
      flats: ventures.filter(v => v.type === 'Residential Flats').length,
      villas: ventures.filter(v => v.type === 'Villas').length,
    }),
    [ventures]
  );

  const showSuccess = text => {
    setMessage('');
    setSuccessMessage(text);
  };

  const pickImages = async ({ currentImages, max = 5, onPicked }) => {
    setMessage('');

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      setMessage('Please allow gallery permission to upload images.');
      return;
    }

    const remaining = max - currentImages.length;

    if (remaining <= 0) {
      setMessage(`Maximum ${max} images allowed.`);
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      quality: 0.85,
    });

    if (result.canceled) return;

    const selectedUris = (result.assets || [])
      .map(asset => asset.uri)
      .filter(Boolean);

    onPicked(selectedUris.slice(0, remaining));
  };

  const pickSingleImage = async onPicked => {
    setMessage('');

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      setMessage('Please allow gallery permission to upload layout image.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: false,
      quality: 0.9,
    });

    if (result.canceled) return;

    const uri = result.assets?.[0]?.uri;

    if (uri) {
      onPicked(uri);
    }
  };

  const updateVentureForm = (key, value) => {
    setVentureForm(prev => {
      const next = { ...prev, [key]: value };

      if (key === 'type') {
        next.layoutView = getDefaultLayoutView(value);
      }

      return next;
    });

    setMessage('');
    setSuccessMessage('');
  };

  const updateUnitForm = (key, value) => {
    setUnitForm(prev => ({ ...prev, [key]: value }));
    setMessage('');
    setSuccessMessage('');
  };

  const startCreateVenture = () => {
    setVentureForm(emptyVentureForm());
    setCreateStep(1);
    setMessage('');
    setSuccessMessage('');
    setSelectedUnitId(null);
    setScreen('createVenture');
  };

  const openVentureDetails = venture => {
    setSelectedVentureId(venture.id);
    setSelectedUnitId(null);
    setMessage('');
    setSuccessMessage('');
    setScreen('ventureDetails');
  };

  const openVentureUnits = venture => {
    setSelectedVentureId(venture.id);
    setSelectedUnitId(null);
    setMessage('');
    setSuccessMessage('');
    setScreen('ventureUnits');
  };

  const openUnitDetails = unit => {
    setSelectedUnitId(unit.id);
    setMessage('');
    setSuccessMessage('');
    setScreen('unitDetails');
  };

  const startEditVenture = () => {
    if (!selectedVenture) return;

    setVentureForm({
      name: selectedVenture.name || selectedVenture.title || '',
      type: selectedVenture.type || selectedVenture.category || 'Farm Plots',
      layoutView: selectedVenture.layoutView || getDefaultLayoutView(selectedVenture.type),
      location: selectedVenture.location || '',
      rera: selectedVenture.rera || '',
      description: selectedVenture.description || '',
      layoutImage: selectedVenture.layoutImage || '',
      images: Array.isArray(selectedVenture.images) ? selectedVenture.images : [],
    });
    setCreateStep(1);
    setMessage('');
    setSuccessMessage('');
    setSelectedUnitId(null);
    setScreen('editVenture');
  };

  const startAddUnit = () => {
    if (!selectedVenture) {
      setMessage('Please select or create a venture first.');
      return;
    }

    setUnitForm(emptyUnitForm(selectedVenture.type));
    setUnitStep(1);
    setMessage('');
    setSuccessMessage('');
    setScreen('addUnit');
  };

  const startEditUnit = () => {
    if (!selectedVenture || !selectedUnit) return;

    const unit = normalizeUnit(selectedUnit, selectedVenture);

    setUnitForm({
      unitType: unit.unitType,
      unitCount: '1',
      unitPrefix: getUnitPrefix(unit.unitType),
      startNumber: '1',
      unitNumber: unit.unitNumber,
      area: unit.area,
      facing: unit.facing,
      bhk: unit.bhk,
      floor: unit.floor,
      tower: unit.tower,
      bedrooms: unit.bedrooms,
      price: unit.price,
      status: unit.status,
      images: unit.images,
    });

    setUnitStep(1);
    setMessage('');
    setSuccessMessage('');
    setScreen('editUnit');
  };

  const saveVenture = async () => {
    if (!ventureForm.name.trim() || !ventureForm.location.trim() || !ventureForm.description.trim()) {
      setMessage('Please fill venture name, location and short description.');
      setCreateStep(1);
      return;
    }

    if (!ventureForm.layoutImage) {
      setMessage('Please upload venture layout image.');
      setCreateStep(2);
      return;
    }

    if (!ventureForm.images.length) {
      setMessage('Please upload at least 1 venture image.');
      setCreateStep(3);
      return;
    }

    const id = `VNT-${Date.now().toString().slice(-8)}`;

    const newVenture = {
      id,
      name: ventureForm.name.trim(),
      title: ventureForm.name.trim(),
      location: ventureForm.location.trim(),
      type: ventureForm.type,
      category: ventureForm.type,
      layoutView: ventureForm.layoutView,
      status: 'Active',
      rera: ventureForm.rera.trim() || 'Not Added',
      description: ventureForm.description.trim(),
      layoutImage: ventureForm.layoutImage,
      images: ventureForm.images,
      units: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    try {
      const result = await app.createVenture?.(newVenture);
      const savedVenture = result?.venture || newVenture;
      const savedId = savedVenture.id || savedVenture.ventureId || id;

      setSelectedVentureId(savedId);
      setSelectedUnitId(null);
      setCreateStep(1);
      setMessage('');
      setSuccessMessage(`${savedVenture.name || newVenture.name} created successfully.`);
      setScreen('ventureDetails');
    } catch (error) {
      setMessage(error?.message || 'Unable to save venture. Please try again.');
    }
  };

  const updateVenture = async () => {
    if (!selectedVenture) return;

    if (!ventureForm.name.trim() || !ventureForm.location.trim() || !ventureForm.description.trim()) {
      setMessage('Please fill venture name, location and short description.');
      setCreateStep(1);
      return;
    }

    if (!ventureForm.layoutImage) {
      setMessage('Please upload venture layout image.');
      setCreateStep(2);
      return;
    }

    if (!ventureForm.images.length) {
      setMessage('Please upload at least 1 venture image.');
      setCreateStep(3);
      return;
    }

    const updates = {
      name: ventureForm.name.trim(),
      title: ventureForm.name.trim(),
      location: ventureForm.location.trim(),
      type: ventureForm.type,
      category: ventureForm.type,
      layoutView: ventureForm.layoutView,
      status: selectedVenture.status || 'Active',
      rera: ventureForm.rera.trim() || 'Not Added',
      description: ventureForm.description.trim(),
      layoutImage: ventureForm.layoutImage,
      images: ventureForm.images,
      updatedAt: new Date().toISOString(),
    };

    try {
      const result = await app.updateVenture?.(selectedVenture.id, updates);
      const savedVenture = result?.venture || { ...selectedVenture, ...updates };
      const savedId = savedVenture.id || savedVenture.ventureId || selectedVenture.id;

      setSelectedVentureId(savedId);
      setSelectedUnitId(null);
      setCreateStep(1);
      setMessage('');
      setSuccessMessage(`${savedVenture.name || updates.name} updated successfully.`);
      setScreen('ventureDetails');
    } catch (error) {
      setMessage(error?.message || 'Unable to update venture. Please try again.');
    }
  };

  const buildUnitFromForm = (unitNumberOverride = null) => {
    const unitNumber = String(unitNumberOverride ?? unitForm.unitNumber ?? '').trim();

    return ({
    unitType: unitForm.unitType,
    type: unitForm.unitType,
    unitNumber,
    no: unitNumber,
    area: unitForm.area.trim(),
    facing: unitForm.facing,
    bhk: unitForm.bhk,
    floor: unitForm.floor.trim(),
    tower: unitForm.tower.trim(),
    bedrooms: unitForm.bedrooms.trim(),
    price: unitForm.price.trim(),
    totalPropertyValue: unitForm.price.trim(),
    status: unitForm.status,
    images: unitForm.images,
  });
  };

  const saveUnit = async () => {
    if (!selectedVenture) return;

    const unitCount = Math.min(toPositiveInteger(unitForm.unitCount, 1), 300);
    const unitPrefix = String(unitForm.unitPrefix || getUnitPrefix(unitForm.unitType)).trim().toUpperCase().replace(/\s+/g, '-');
    const startNumber = toPositiveInteger(unitForm.startNumber, 1);

    if (!unitForm.area.trim() || !unitForm.price.trim()) {
      setMessage('Please fill area and price.');
      setUnitStep(1);
      return;
    }

    if (!unitPrefix) {
      setMessage('Please enter a unit prefix like PLOT, FLAT or VILLA.');
      setUnitStep(1);
      return;
    }

    if (unitCount === 1 && !unitForm.unitNumber.trim() && !unitPrefix) {
      setMessage('Please fill unit number or unit prefix.');
      setUnitStep(1);
      return;
    }

    if (!unitForm.images.length) {
      setMessage('Please upload at least 1 unit image.');
      setUnitStep(2);
      return;
    }

    const createdAt = new Date().toISOString();
    const baseId = Date.now().toString().slice(-8);
    const unitsToCreate = Array.from({ length: unitCount }, (_, index) => {
      const generatedNumber = getGeneratedUnitNumber(unitPrefix, startNumber, index);
      const unitNumber = unitCount === 1 && unitForm.unitNumber.trim() ? unitForm.unitNumber.trim() : generatedNumber;

      return {
        id: `UNIT-${baseId}-${String(index + 1).padStart(2, '0')}`,
        unitId: `UNIT-${baseId}-${String(index + 1).padStart(2, '0')}`,
        ventureId: selectedVenture.id,
        ventureName: selectedVenture.name,
        ...buildUnitFromForm(unitNumber),
        createdAt,
        updatedAt: createdAt,
      };
    });

    try {
      let createdUnits = [];

      if (app.createUnits) {
        const result = await app.createUnits(selectedVenture.id, unitsToCreate);
        createdUnits = result?.units || unitsToCreate;
      } else {
        for (const unit of unitsToCreate) {
          const result = await app.createUnit?.(selectedVenture.id, unit);
          createdUnits.push(result?.unit || unit);
        }
      }

      const firstUnit = createdUnits[0] || unitsToCreate[0];
      setSelectedUnitId(firstUnit.id || firstUnit.unitId);
      setUnitStep(1);
      setMessage('');
      setSuccessMessage(
        unitCount > 1
          ? `${unitCount} ${getUnitPlural(unitForm.unitType)} created successfully in ${selectedVenture.name}.`
          : `${firstUnit.unitNumber || unitsToCreate[0].unitNumber} created successfully in ${selectedVenture.name}.`
      );
      setScreen('ventureUnits');
    } catch (error) {
      setMessage(error?.message || 'Unable to save units. Please try again.');
    }
  };

  const updateUnit = async () => {
    if (!selectedVenture || !selectedUnit) return;

    if (!unitForm.unitNumber.trim() || !unitForm.area.trim() || !unitForm.price.trim()) {
      setMessage('Please fill unit number, area and price.');
      setUnitStep(1);
      return;
    }

    if (!unitForm.images.length) {
      setMessage('Please upload at least 1 unit image.');
      setUnitStep(2);
      return;
    }

    const editedUnit = {
      ...selectedUnit,
      ...buildUnitFromForm(),
      updatedAt: new Date().toISOString(),
    };

    try {
      const result = await app.updateUnit?.(selectedUnit.id, editedUnit);
      const savedUnit = result?.unit || editedUnit;

      setSelectedUnitId(savedUnit.id || savedUnit.unitId || selectedUnit.id);
      setUnitStep(1);
      setMessage('');
      setSuccessMessage(`${savedUnit.unitNumber || editedUnit.unitNumber} updated successfully.`);
      setScreen('unitDetails');
    } catch (error) {
      setMessage(error?.message || 'Unable to update unit. Please try again.');
    }
  };

  const updateLayoutView = async layoutView => {
    if (!selectedVenture) return;

    await app.updateVenture?.(selectedVenture.id, {
      layoutView,
      category:
        layoutView === 'Flats'
          ? 'Residential Flats'
          : layoutView === 'Villas'
            ? 'Villas'
            : 'Farm Plots',
    });

    showSuccess(`Layout view changed to ${layoutView}.`);
  };

  const updateLayoutImage = async uri => {
    if (!selectedVenture) return;

    if (app.setVentureLayoutImage) {
      await app.setVentureLayoutImage(selectedVenture.id, uri);
    } else {
      await app.updateVenture?.(selectedVenture.id, { layoutImage: uri });
    }

    showSuccess('Layout image updated successfully.');
  };

  const addImagesToSelectedVenture = async uris => {
    if (!selectedVenture || !uris.length) return;

    if (app.addVentureImages) {
      await app.addVentureImages(selectedVenture.id, uris);
    } else {
      await app.updateVenture?.(selectedVenture.id, {
        images: [...selectedVenture.images, ...uris].slice(0, 5),
      });
    }

    showSuccess('Venture images updated successfully.');
  };

  const removeSelectedVentureImage = async index => {
    if (!selectedVenture) return;

    const image = selectedVenture.images[index];

    if (app.removeVentureImage) {
      await app.removeVentureImage(selectedVenture.id, image);
    } else {
      await app.updateVenture?.(selectedVenture.id, {
        images: selectedVenture.images.filter((_, i) => i !== index),
      });
    }
  };

  const goBackFromVentureForm = isEdit => {
    if (createStep === 1) {
      setScreen(isEdit ? 'ventureDetails' : 'list');
      setMessage('');
      return;
    }

    setCreateStep(prev => prev - 1);
  };

  const goBackFromUnitForm = isEdit => {
    if (unitStep === 1) {
      setScreen(isEdit ? 'unitDetails' : 'ventureUnits');
      setMessage('');
      return;
    }

    setUnitStep(prev => prev - 1);
  };

  const renderList = () => (
    <>
      <AppHeader
        title="Operations Venture"
        subtitle="Create ventures, upload layouts and manage venture-wise units."
        navigation={navigation}
      />

      {successMessage ? (
        <SuccessBox message={successMessage} onClose={() => setSuccessMessage('')} />
      ) : null}

      <View style={styles.searchBox}>
        <Ionicons name="search-outline" size={22} color={COLORS.text} />

        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search ventures"
          placeholderTextColor={COLORS.muted}
          style={styles.searchInput}
        />

        {search ? (
          <TouchableOpacity activeOpacity={0.85} onPress={() => setSearch('')}>
            <Ionicons name="close-circle" size={20} color={COLORS.muted} />
          </TouchableOpacity>
        ) : null}

        <Ionicons name="options-outline" size={23} color={COLORS.teal} />
      </View>

      <View style={styles.statsRowFour}>
        <StatCard icon="business-outline" label="Total" value={counts.total} color={COLORS.green} bg={COLORS.greenSoft} />
        <StatCard icon="leaf-outline" label="Farm" value={counts.farm} color={COLORS.orange} bg={COLORS.orangeSoft} />
        <StatCard icon="business-sharp" label="Flats" value={counts.flats} color={COLORS.blue} bg={COLORS.blueSoft} />
        <StatCard icon="home-outline" label="Villas" value={counts.villas} color={COLORS.teal} bg={COLORS.tealSoft} />
      </View>

      <TouchableOpacity activeOpacity={0.88} style={styles.createVentureButton} onPress={startCreateVenture}>
        <Ionicons name="add-circle-outline" size={24} color={COLORS.white} />
        <Text style={styles.createVentureText}>Create New Venture</Text>
      </TouchableOpacity>

      <Text style={styles.sectionTitle}>Related Ventures</Text>

      {filteredVentures.length ? (
        filteredVentures.map(item => (
          <VentureListCard
            key={item.id}
            venture={item}
            onOpen={() => openVentureDetails(item)}
            onUnits={() => openVentureUnits(item)}
          />
        ))
      ) : (
        <EmptyState
          icon="business-outline"
          title="No ventures found"
          text="Create your first venture. It will automatically appear in customer screens."
        />
      )}
    </>
  );

  const renderCreateVenture = (isEdit = false) => (
    <>
      <AppHeader
        title={isEdit ? 'Edit Venture' : 'Create Venture'}
        subtitle={isEdit ? 'Update venture details, layout and customer-visible images.' : 'Add venture details, layout and customer-visible images.'}
        navigation={navigation}
        showBack
        onBack={() => goBackFromVentureForm(isEdit)}
      />

      <StepBar steps={['Basic', 'Layout', 'Images', 'Review']} active={createStep} />

      {message ? <MessageBox message={message} /> : null}

      {createStep === 1 ? (
        <View style={styles.formCard}>
          <Text style={styles.formTitle}>{isEdit ? 'Edit Basic Details' : 'Basic Details'}</Text>

          <Input
            label="Venture Name *"
            value={ventureForm.name}
            onChangeText={v => updateVentureForm('name', v)}
            placeholder="Enter venture name"
          />

          <Text style={styles.inputLabel}>Venture Type *</Text>
          <View style={styles.segmentRow}>
            {VENTURE_TYPES.map(type => (
              <SegmentButton
                key={type}
                label={type}
                active={ventureForm.type === type}
                onPress={() => updateVentureForm('type', type)}
              />
            ))}
          </View>

          <Text style={styles.inputLabel}>Customer Layout View *</Text>
          <View style={styles.segmentRow}>
            {['Plots', 'Flats', 'Villas'].map(item => (
              <SegmentButton
                key={item}
                label={item}
                active={ventureForm.layoutView === item}
                onPress={() => updateVentureForm('layoutView', item)}
              />
            ))}
          </View>

          <Input
            label="Location *"
            value={ventureForm.location}
            onChangeText={v => updateVentureForm('location', v)}
            placeholder="Enter location"
          />

          <Input
            label="RERA Number"
            value={ventureForm.rera}
            onChangeText={v => updateVentureForm('rera', v)}
            placeholder="Enter RERA number"
          />

          <Input
            label="Short Description *"
            value={ventureForm.description}
            onChangeText={v => updateVentureForm('description', v)}
            placeholder="Brief about the venture"
            multiline
          />

          <PrimaryButton label="Next" icon="arrow-forward" onPress={() => setCreateStep(2)} />
        </View>
      ) : null}

      {createStep === 2 ? (
        <View style={styles.formCard}>
          <Text style={styles.formTitle}>Upload Layout</Text>
          <Text style={styles.formSubtitle}>
            Upload the layout image used by customers to select plots, flats or villas.
          </Text>

          <UploadBox
            icon="map-outline"
            title={ventureForm.layoutImage ? 'Change Layout Image' : 'Upload Layout Image'}
            subtitle="Choose layout image from gallery"
            onPress={() => pickSingleImage(uri => updateVentureForm('layoutImage', uri))}
          />

          {ventureForm.layoutImage ? (
            <View style={styles.layoutPreviewCard}>
              <Image source={{ uri: ventureForm.layoutImage || 'https://placehold.co/900x560/EFF6FF/082B5F/png?text=Aurov+Realty'  }} style={styles.layoutPreviewImage} />

              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.removeFloating}
                onPress={() => updateVentureForm('layoutImage', '')}
              >
                <Ionicons name="close" size={16} color={COLORS.navy} />
              </TouchableOpacity>
            </View>
          ) : null}

          <View style={styles.twoButtons}>
            <SecondaryButton label="Back" icon="arrow-back" onPress={() => setCreateStep(1)} />
            <PrimaryButton label="Next" icon="arrow-forward" onPress={() => setCreateStep(3)} half />
          </View>
        </View>
      ) : null}

      {createStep === 3 ? (
        <View style={styles.formCard}>
          <Text style={styles.formTitle}>Upload Venture Images</Text>
          <Text style={styles.formSubtitle}>
            Upload real venture images for customer view. You can add up to 5.
          </Text>

          <ImageUploadGrid
            images={ventureForm.images}
            onAdd={() =>
              pickImages({
                currentImages: ventureForm.images,
                max: 5,
                onPicked: uris =>
                  setVentureForm(prev => ({
                    ...prev,
                    images: [...prev.images, ...uris].slice(0, 5),
                  })),
              })
            }
            onRemove={index =>
              setVentureForm(prev => ({
                ...prev,
                images: prev.images.filter((_, i) => i !== index),
              }))
            }
          />

          <View style={styles.twoButtons}>
            <SecondaryButton label="Back" icon="arrow-back" onPress={() => setCreateStep(2)} />
            <PrimaryButton label="Next" icon="arrow-forward" onPress={() => setCreateStep(4)} half />
          </View>
        </View>
      ) : null}

      {createStep === 4 ? (
        <View style={styles.formCard}>
          <Text style={styles.formTitle}>{isEdit ? 'Review Updated Venture' : 'Review Venture'}</Text>

          <InfoRow label="Name" value={ventureForm.name || '-'} />
          <InfoRow label="Type" value={ventureForm.type} />
          <InfoRow label="Layout View" value={ventureForm.layoutView} />
          <InfoRow label="Location" value={ventureForm.location || '-'} />
          <InfoRow label="RERA" value={ventureForm.rera || 'Not Added'} />
          <InfoRow label="Layout" value={ventureForm.layoutImage ? 'Uploaded' : 'Missing'} />
          <InfoRow label="Images" value={`${ventureForm.images.length} uploaded`} />

          {ventureForm.layoutImage ? (
            <Image source={{ uri: ventureForm.layoutImage || 'https://placehold.co/900x560/EFF6FF/082B5F/png?text=Aurov+Realty'  }} style={styles.reviewLayoutImage} />
          ) : null}

          <View style={styles.reviewImagesRow}>
            {ventureForm.images.map((img, index) => (
              <Image key={`${img}-${index}`} source={{ uri: img || 'https://placehold.co/900x560/EFF6FF/082B5F/png?text=Aurov+Realty'  }} style={styles.reviewThumb} />
            ))}
          </View>

          <View style={styles.twoButtons}>
            <SecondaryButton label="Back" icon="arrow-back" onPress={() => setCreateStep(3)} />
            <PrimaryButton label={isEdit ? 'Update Venture' : 'Create Venture'} icon="checkmark" onPress={isEdit ? updateVenture : saveVenture} half />
          </View>
        </View>
      ) : null}
    </>
  );

  const renderVentureDetails = () => {
    if (!selectedVenture) {
      return (
        <>
          <AppHeader
            title="Venture Details"
            subtitle="No venture selected."
            navigation={navigation}
            showBack
            onBack={() => setScreen('list')}
          />
          <EmptyState icon="business-outline" title="No Venture Selected" text="Create or select a venture first." />
        </>
      );
    }

    return (
      <>
        <AppHeader
          title={selectedVenture.name}
          subtitle={`${selectedVenture.type} • ${selectedVenture.location}`}
          navigation={navigation}
          showBack
          onBack={() => setScreen('list')}
        />

        {successMessage ? <SuccessBox message={successMessage} onClose={() => setSuccessMessage('')} /> : null}

        <View style={styles.detailsCard}>
          <Image
            source={getImageSource(selectedVenture.images?.[0] || selectedVenture.layoutImage)}
            style={styles.heroImage}
          />

          <View style={styles.thumbsRow}>
            {(selectedVenture.images || []).slice(0, 5).map((img, index) => (
              <Image key={`${img}-${index}`} source={{ uri: img || 'https://placehold.co/900x560/EFF6FF/082B5F/png?text=Aurov+Realty'  }} style={styles.thumbImage} />
            ))}
          </View>

          <View style={styles.statusTopRow}>
            <StatusBadge status={selectedVenture.status} />

            <View style={styles.detailsTypeActions}>
              <Text style={styles.detailsType}>{selectedVenture.type}</Text>
              <TouchableOpacity activeOpacity={0.85} style={[styles.editUnitBtn, { marginLeft: 8 }]} onPress={startEditVenture}>
                <Ionicons name="create-outline" size={15} color={COLORS.teal} />
                <Text style={styles.editUnitText}>Edit Venture</Text>
              </TouchableOpacity>
            </View>
          </View>

          <InfoRow label="Location" value={selectedVenture.location} />
          <InfoRow label="RERA Number" value={selectedVenture.rera} />
          <InfoRow label="Total Units" value={`${selectedVenture.totalUnits || 0}`} />
          <InfoRow label="Available" value={`${selectedVenture.available || 0}`} />
          <InfoRow label="Pending" value={`${selectedVenture.pending || 0}`} />
          <InfoRow label="Booked" value={`${selectedVenture.booked || 0}`} />

          <Text style={styles.detailsDescription}>
            {selectedVenture.description || 'No description added.'}
          </Text>

          <View style={styles.layoutHeaderRow}>
            <Text style={styles.innerTitle}>Customer Layout</Text>

            <TouchableOpacity
              activeOpacity={0.85}
              style={styles.editLayoutBtn}
              onPress={() => pickSingleImage(updateLayoutImage)}
            >
              <Ionicons name="create-outline" size={15} color={COLORS.teal} />
              <Text style={styles.editLayoutText}>Edit Layout</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.layoutModeRow}>
            {['Plots', 'Flats', 'Villas'].map(item => (
              <SmallOption
                key={item}
                label={item}
                active={selectedVenture.layoutView === item}
                onPress={() => updateLayoutView(item)}
              />
            ))}
          </View>

          {selectedVenture.layoutImage ? (
            <Image source={{ uri: selectedVenture.layoutImage || 'https://placehold.co/900x560/EFF6FF/082B5F/png?text=Aurov+Realty'  }} style={styles.detailsLayoutImage} />
          ) : (
            <TouchableOpacity activeOpacity={0.85} style={styles.uploadBoxSmall} onPress={() => pickSingleImage(updateLayoutImage)}>
              <Ionicons name="map-outline" size={27} color={COLORS.teal} />
              <Text style={styles.uploadTitle}>Upload Layout</Text>
            </TouchableOpacity>
          )}

          <View style={styles.layoutHeaderRow}>
            <Text style={styles.innerTitle}>Venture Images</Text>

            <TouchableOpacity
              activeOpacity={0.85}
              style={styles.editLayoutBtn}
              onPress={() =>
                pickImages({
                  currentImages: selectedVenture.images,
                  max: 5,
                  onPicked: addImagesToSelectedVenture,
                })
              }
            >
              <Ionicons name="images-outline" size={15} color={COLORS.teal} />
              <Text style={styles.editLayoutText}>Add Images</Text>
            </TouchableOpacity>
          </View>

          <ImageUploadGrid
            images={selectedVenture.images}
            onAdd={() =>
              pickImages({
                currentImages: selectedVenture.images,
                max: 5,
                onPicked: addImagesToSelectedVenture,
              })
            }
            onRemove={removeSelectedVentureImage}
          />

          <View style={styles.ventureManageRow}>
            <TouchableOpacity activeOpacity={0.88} style={styles.viewUnitsBtn} onPress={() => openVentureUnits(selectedVenture)}>
              <Ionicons name="cube-outline" size={18} color={COLORS.white} />
              <Text style={styles.viewUnitsText}>View Units</Text>
            </TouchableOpacity>

            <TouchableOpacity activeOpacity={0.88} style={styles.addUnitOutlineBtn} onPress={startAddUnit}>
              <Ionicons name="add-circle-outline" size={18} color={COLORS.teal} />
              <Text style={styles.addUnitOutlineText}>Add Unit</Text>
            </TouchableOpacity>
          </View>
        </View>
      </>
    );
  };

  const renderVentureUnits = () => {
    if (!selectedVenture) {
      return (
        <>
          <AppHeader
            title="Venture Units"
            subtitle="No venture selected."
            navigation={navigation}
            showBack
            onBack={() => setScreen('list')}
          />
          <EmptyState icon="cube-outline" title="No Venture Selected" text="Open a venture to manage units." />
        </>
      );
    }

    return (
      <>
        <AppHeader
          title="Venture Units"
          subtitle={`${selectedVenture.name} • ${selectedVenture.type}`}
          navigation={navigation}
          showBack
          onBack={() => setScreen('ventureDetails')}
        />

        {successMessage ? <SuccessBox message={successMessage} onClose={() => setSuccessMessage('')} /> : null}
        {message ? <MessageBox message={message} /> : null}

        <View style={styles.unitsTopCard}>
          <Image
            source={getImageSource(selectedVenture.images?.[0] || selectedVenture.layoutImage)}
            style={styles.unitsTopImage}
          />

          <View style={styles.unitsTopContent}>
            <Text style={styles.unitsTopTitle}>{selectedVenture.name}</Text>
            <Text style={styles.unitsTopSubtitle}>{selectedVenture.location}</Text>

            <View style={styles.unitsSummaryRow}>
              <SummaryBox label="Total" value={selectedVentureUnits.length} />
              <SummaryBox label="Available" value={selectedVenture.available || 0} />
              <SummaryBox label="Booked" value={selectedVenture.booked || 0} />
            </View>
          </View>
        </View>

        <View style={styles.unitsListHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.formTitle}>Created Units</Text>
            <Text style={styles.unitsSubText}>Only units created under this venture are shown here.</Text>
          </View>

          <TouchableOpacity activeOpacity={0.85} style={styles.addUnitMiniBtn} onPress={startAddUnit}>
            <Ionicons name="add" size={17} color={COLORS.white} />
            <Text style={styles.addUnitMiniText}>Add Unit</Text>
          </TouchableOpacity>
        </View>

        {selectedVentureUnits.length ? (
          selectedVentureUnits.map(unit => (
            <TouchableOpacity key={unit.id} activeOpacity={0.88} onPress={() => openUnitDetails(unit)}>
              <UnitListItem unit={unit} />
            </TouchableOpacity>
          ))
        ) : (
          <View style={styles.emptyInlineCard}>
            <Ionicons name="cube-outline" size={35} color={COLORS.muted} />
            <Text style={styles.emptyTitle}>No Units Created</Text>
            <Text style={styles.emptyText}>Create plots, flats or villas inside this venture.</Text>
            <PrimaryButton label="Create Unit" icon="add" onPress={startAddUnit} />
          </View>
        )}
      </>
    );
  };

  const renderUnitDetails = () => {
    if (!selectedVenture || !selectedUnit) {
      return (
        <>
          <AppHeader
            title="Unit Details"
            subtitle="Selected unit not found."
            navigation={navigation}
            showBack
            onBack={() => setScreen('ventureUnits')}
          />
          <EmptyState icon="cube-outline" title="Unit Not Found" text="Go back and select another unit." />
        </>
      );
    }

    const unit = normalizeUnit(selectedUnit, selectedVenture);

    return (
      <>
        <AppHeader
          title={unit.unitNumber}
          subtitle={`${selectedVenture.name} • ${unit.unitType}`}
          navigation={navigation}
          showBack
          onBack={() => setScreen('ventureUnits')}
        />

        {successMessage ? <SuccessBox message={successMessage} onClose={() => setSuccessMessage('')} /> : null}

        <View style={styles.detailsCard}>
          <Image source={getImageSource(unit.images?.[0] || selectedVenture.images?.[0])} style={styles.heroImage} />

          <View style={styles.thumbsRow}>
            {(unit.images || []).slice(0, 5).map((img, index) => (
              <Image key={`${img}-${index}`} source={{ uri: img || 'https://placehold.co/900x560/EFF6FF/082B5F/png?text=Aurov+Realty'  }} style={styles.thumbImage} />
            ))}
          </View>

          <View style={styles.statusTopRow}>
            <StatusBadge status={unit.status} />

            <TouchableOpacity activeOpacity={0.85} style={styles.editUnitBtn} onPress={startEditUnit}>
              <Ionicons name="create-outline" size={15} color={COLORS.teal} />
              <Text style={styles.editUnitText}>Edit Unit</Text>
            </TouchableOpacity>
          </View>

          <InfoRow label="Unit Type" value={unit.unitType || '-'} />
          <InfoRow label="Unit Number" value={unit.unitNumber || '-'} />
          <InfoRow label="Area" value={unit.area ? `${unit.area} sq.ft` : '-'} />
          <InfoRow label="Facing" value={unit.facing || '-'} />
          <InfoRow label="Price" value={unit.price || '-'} />
          <InfoRow label="Status" value={unit.status || '-'} />

          {unit.unitType === 'Flat' ? (
            <>
              <InfoRow label="BHK" value={unit.bhk || '-'} />
              <InfoRow label="Tower" value={unit.tower || '-'} />
              <InfoRow label="Floor" value={unit.floor || '-'} />
            </>
          ) : null}

          {unit.unitType === 'Villa' ? (
            <InfoRow label="Bedrooms" value={unit.bedrooms || '-'} />
          ) : null}

          <TouchableOpacity activeOpacity={0.88} style={styles.primaryBtn} onPress={startEditUnit}>
            <Text style={styles.primaryText}>Edit Unit Details</Text>
            <Ionicons name="create-outline" size={17} color={COLORS.white} style={{ marginLeft: 7 }} />
          </TouchableOpacity>
        </View>
      </>
    );
  };

  const renderAddOrEditUnit = isEdit => {
    if (!selectedVenture) {
      return (
        <>
          <AppHeader
            title="Add Unit"
            subtitle="No venture selected."
            navigation={navigation}
            showBack
            onBack={() => setScreen('list')}
          />
          <EmptyState icon="business-outline" title="No Venture Selected" text="Create or select a venture first." />
        </>
      );
    }

    return (
      <>
        <AppHeader
          title={isEdit ? 'Edit Unit' : 'Add New Unit'}
          subtitle={`${isEdit ? 'Update' : 'Create'} ${getUnitTypeByVenture(selectedVenture.type)} under ${selectedVenture.name}`}
          navigation={navigation}
          showBack
          onBack={() => goBackFromUnitForm(isEdit)}
        />

        <StepBar steps={['Basic', 'Images', 'Review']} active={unitStep} />

        {message ? <MessageBox message={message} /> : null}

        {unitStep === 1 ? (
          <View style={styles.formCard}>
            <Text style={styles.formTitle}>Unit Basic Details</Text>

            <Text style={styles.inputLabel}>Unit Type</Text>
            <View style={styles.segmentRow}>
              <SegmentButton label={unitForm.unitType} active onPress={() => {}} />
            </View>

            {!isEdit ? (
              <>
                <Input
                  label={getBulkLimitLabel(unitForm.unitType)}
                  value={unitForm.unitCount}
                  onChangeText={v => updateUnitForm('unitCount', v)}
                  placeholder="Example: 25"
                  keyboardType="numeric"
                />

                <View style={styles.twoCol}>
                  <Input
                    label="Number Prefix *"
                    value={unitForm.unitPrefix}
                    onChangeText={v => updateUnitForm('unitPrefix', v.toUpperCase())}
                    placeholder={getUnitPrefix(unitForm.unitType)}
                  />

                  <Input
                    label="Starting No. *"
                    value={unitForm.startNumber}
                    onChangeText={v => updateUnitForm('startNumber', v)}
                    placeholder="1"
                    keyboardType="numeric"
                  />
                </View>

                <Text style={styles.formSubtitle}>
                  Example: {getBulkRangeText(unitForm)}. For one custom unit, enter Unit Number below.
                </Text>
              </>
            ) : null}

            {isEdit || toPositiveInteger(unitForm.unitCount, 1) === 1 ? (
              <Input
                label={isEdit ? 'Unit Number *' : 'Single Unit Number'}
                value={unitForm.unitNumber}
                onChangeText={v => updateUnitForm('unitNumber', v)}
                placeholder={
                  unitForm.unitType === 'Flat'
                    ? 'Example: FLAT-A101'
                    : unitForm.unitType === 'Villa'
                      ? 'Example: VILLA-01'
                      : 'Example: PLOT-01'
                }
              />
            ) : null}

            <Input
              label="Area (sq.ft) *"
              value={unitForm.area}
              onChangeText={v => updateUnitForm('area', v)}
              placeholder="Enter area"
              keyboardType="numeric"
            />

            <Text style={styles.inputLabel}>Facing</Text>
            <View style={styles.optionWrap}>
              {FACING_OPTIONS.map(item => (
                <SmallOption
                  key={item}
                  label={item}
                  active={unitForm.facing === item}
                  onPress={() => updateUnitForm('facing', item)}
                />
              ))}
            </View>

            {unitForm.unitType === 'Flat' ? (
              <>
                <Text style={styles.inputLabel}>BHK</Text>
                <View style={styles.optionWrap}>
                  {BHK_OPTIONS.map(item => (
                    <SmallOption
                      key={item}
                      label={item}
                      active={unitForm.bhk === item}
                      onPress={() => updateUnitForm('bhk', item)}
                    />
                  ))}
                </View>

                <View style={styles.twoCol}>
                  <Input
                    label="Tower"
                    value={unitForm.tower}
                    onChangeText={v => updateUnitForm('tower', v)}
                    placeholder="Tower A"
                  />

                  <Input
                    label="Floor"
                    value={unitForm.floor}
                    onChangeText={v => updateUnitForm('floor', v)}
                    placeholder="Floor"
                    keyboardType="numeric"
                  />
                </View>
              </>
            ) : null}

            {unitForm.unitType === 'Villa' ? (
              <Input
                label="Bedrooms"
                value={unitForm.bedrooms}
                onChangeText={v => updateUnitForm('bedrooms', v)}
                placeholder="Example: 3"
                keyboardType="numeric"
              />
            ) : null}

            <Input
              label="Price (₹) *"
              value={unitForm.price}
              onChangeText={v => updateUnitForm('price', v)}
              placeholder="Example: ₹24,00,000"
            />

            <Text style={styles.inputLabel}>Status</Text>
            <View style={styles.optionWrap}>
              {UNIT_STATUS.map(item => (
                <SmallOption
                  key={item}
                  label={item}
                  active={unitForm.status === item}
                  onPress={() => updateUnitForm('status', item)}
                />
              ))}
            </View>

            <PrimaryButton label="Next" icon="arrow-forward" onPress={() => setUnitStep(2)} />
          </View>
        ) : null}

        {unitStep === 2 ? (
          <View style={styles.formCard}>
            <Text style={styles.formTitle}>Upload Unit Images</Text>
            <Text style={styles.formSubtitle}>Upload real unit images for customer view. You can add up to 5.</Text>

            <ImageUploadGrid
              images={unitForm.images}
              onAdd={() =>
                pickImages({
                  currentImages: unitForm.images,
                  max: 5,
                  onPicked: uris =>
                    setUnitForm(prev => ({
                      ...prev,
                      images: [...prev.images, ...uris].slice(0, 5),
                    })),
                })
              }
              onRemove={index =>
                setUnitForm(prev => ({
                  ...prev,
                  images: prev.images.filter((_, i) => i !== index),
                }))
              }
            />

            <View style={styles.twoButtons}>
              <SecondaryButton label="Back" icon="arrow-back" onPress={() => setUnitStep(1)} />
              <PrimaryButton label="Next" icon="arrow-forward" onPress={() => setUnitStep(3)} half />
            </View>
          </View>
        ) : null}

        {unitStep === 3 ? (
          <View style={styles.formCard}>
            <Text style={styles.formTitle}>{isEdit ? 'Review Edited Unit' : 'Review Unit'}</Text>

            <InfoRow label="Unit Type" value={unitForm.unitType} />
            {!isEdit ? (
              <>
                <InfoRow label={`${getUnitPlural(unitForm.unitType)} to Create`} value={`${Math.min(toPositiveInteger(unitForm.unitCount, 1), 300)}`} />
                <InfoRow label="Number Series" value={getBulkRangeText(unitForm)} />
              </>
            ) : null}
            <InfoRow label="Unit Number" value={isEdit ? (unitForm.unitNumber || '-') : getBulkRangeText(unitForm)} />
            <InfoRow label="Area" value={unitForm.area ? `${unitForm.area} sq.ft` : '-'} />
            <InfoRow label="Facing" value={unitForm.facing || '-'} />
            <InfoRow label="Price" value={unitForm.price || '-'} />
            <InfoRow label="Status" value={unitForm.status} />
            <InfoRow label="Images" value={`${unitForm.images.length} uploaded`} />

            <View style={styles.reviewImagesRow}>
              {unitForm.images.map((img, index) => (
                <Image key={`${img}-${index}`} source={{ uri: img || 'https://placehold.co/900x560/EFF6FF/082B5F/png?text=Aurov+Realty'  }} style={styles.reviewThumb} />
              ))}
            </View>

            <View style={styles.twoButtons}>
              <SecondaryButton label="Back" icon="arrow-back" onPress={() => setUnitStep(2)} />
              <PrimaryButton
                label={isEdit ? 'Update Unit' : (toPositiveInteger(unitForm.unitCount, 1) > 1 ? 'Save Units' : 'Save Unit')}
                icon="checkmark"
                onPress={isEdit ? updateUnit : saveUnit}
                half
              />
            </View>
          </View>
        ) : null}
      </>
    );
  };

  const renderBody = () => {
    if (screen === 'createVenture') return renderCreateVenture(false);
    if (screen === 'editVenture') return renderCreateVenture(true);
    if (screen === 'ventureDetails') return renderVentureDetails();
    if (screen === 'ventureUnits') return renderVentureUnits();
    if (screen === 'unitDetails') return renderUnitDetails();
    if (screen === 'addUnit') return renderAddOrEditUnit(false);
    if (screen === 'editUnit') return renderAddOrEditUnit(true);

    return renderList();
  };

  return (
    <SafeAreaView
      style={[
        styles.safe,
        Platform.OS === 'web' ? { width, height, overflow: 'hidden' } : null,
      ]}
    >
      <View style={styles.page}>
        <View style={styles.bgBlobOne} />
        <View style={styles.bgBlobTwo} />

        <ScrollView
          style={styles.scroll}
          showsVerticalScrollIndicator={false}
          bounces={false}
          contentContainerStyle={styles.scrollContent}
        >
          {renderBody()}
          <View style={{ height: 110 }} />
        </ScrollView>

        <OperationsBottomNavigation
          navigation={navigation}
          active="Ventures"
          activeTab="Ventures"
        />
      </View>
    </SafeAreaView>
  );
}

function AppHeader({ title, subtitle, navigation, showBack, onBack }) {
  return (
    <>
      <View style={styles.header}>
        <TouchableOpacity
          activeOpacity={0.85}
          style={styles.logoSide}
          onPress={showBack ? onBack : undefined}
        >
          {showBack ? <Ionicons name="arrow-back" size={22} color={COLORS.navy} /> : null}
          <Image source={LOGO} style={styles.logoImage} resizeMode="contain" />
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          style={styles.avatarWrap}
          onPress={() => safeNavigate(navigation, ['OperationsProfile', 'OperationHeadProfile'])}
        >
          <Ionicons name="person" size={22} color={COLORS.teal} />
        </TouchableOpacity>
      </View>

      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>
    </>
  );
}

function StepBar({ steps, active }) {
  return (
    <View style={styles.stepCard}>
      {steps.map((step, index) => {
        const number = index + 1;
        const completed = number < active;
        const isActive = number === active;

        return (
          <View key={step} style={styles.stepItem}>
            <View style={[styles.stepCircle, (completed || isActive) && styles.stepCircleActive]}>
              {completed ? (
                <Ionicons name="checkmark" size={14} color={COLORS.white} />
              ) : (
                <Text style={[styles.stepNumber, isActive && styles.stepNumberActive]}>
                  {number}
                </Text>
              )}
            </View>

            <Text style={[styles.stepLabel, isActive && styles.stepLabelActive]}>{step}</Text>

            {index !== steps.length - 1 ? (
              <View style={[styles.stepLine, completed && styles.stepLineActive]} />
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

function VentureListCard({ venture, onOpen, onUnits }) {
  return (
    <TouchableOpacity activeOpacity={0.9} style={styles.ventureCard} onPress={onOpen}>
      <Image
        source={getImageSource(venture.images?.[0] || venture.layoutImage)}
        style={styles.ventureImage}
      />

      <View style={styles.ventureContent}>
        <View style={styles.ventureTopRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.ventureName} numberOfLines={1}>{venture.name}</Text>
            <Text style={styles.ventureLocation} numberOfLines={1}>{venture.location}</Text>
          </View>

          <StatusBadge status={venture.status} />
        </View>

        <View style={styles.typeRow}>
          <Ionicons
            name={
              venture.type === 'Villas'
                ? 'home-outline'
                : venture.type === 'Residential Flats'
                  ? 'business-outline'
                  : 'leaf-outline'
            }
            size={14}
            color={COLORS.teal}
          />
          <Text style={styles.typeText}>{venture.type}</Text>
        </View>

        <View style={styles.ventureCountsRow}>
          <CountBox value={venture.totalUnits || 0} label="Units" />
          <CountBox value={venture.available || 0} label="Available" />
          <CountBox value={venture.booked || 0} label="Booked" />
        </View>

        <View style={styles.ventureActions}>
          <TouchableOpacity activeOpacity={0.85} style={styles.ventureAction} onPress={onOpen}>
            <Ionicons name="open-outline" size={17} color={COLORS.teal} />
            <Text style={styles.ventureActionText}>Open Venture</Text>
          </TouchableOpacity>

          <View style={styles.actionDivider} />

          <TouchableOpacity activeOpacity={0.85} style={styles.ventureAction} onPress={onUnits}>
            <Ionicons name="cube-outline" size={17} color={COLORS.navy} />
            <Text style={[styles.ventureActionText, { color: COLORS.navy }]}>View Units</Text>
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );
}

function UnitListItem({ unit }) {
  return (
    <View style={styles.unitListItem}>
      <Image source={getImageSource(unit.images?.[0])} style={styles.unitImage} />

      <View style={styles.unitInfo}>
        <Text style={styles.unitNumber}>{unit.unitNumber || '-'}</Text>
        <Text style={styles.unitMeta}>
          {unit.area || '-'} sq.ft • {unit.facing || 'Facing'} {unit.bhk ? `• ${unit.bhk}` : ''}
        </Text>
        <Text style={styles.unitPrice}>{unit.price || 'Price not added'}</Text>
      </View>

      <StatusBadge status={unit.status} small />
      <Ionicons name="chevron-forward" size={19} color={COLORS.muted} />
    </View>
  );
}

function StatCard({ icon, label, value, color, bg }) {
  return (
    <View style={styles.statCard}>
      <View style={[styles.statIcon, { backgroundColor: bg }]}>
        <Ionicons name={icon} size={22} color={color} />
      </View>

      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
    </View>
  );
}

function CountBox({ value, label }) {
  return (
    <View style={styles.countBox}>
      <Text style={styles.countValue}>{value}</Text>
      <Text style={styles.countLabel}>{label}</Text>
    </View>
  );
}

function SummaryBox({ value, label }) {
  return (
    <View style={styles.summaryBox}>
      <Text style={styles.summaryValue}>{value}</Text>
      <Text style={styles.summaryLabel}>{label}</Text>
    </View>
  );
}

function StatusBadge({ status, small }) {
  const value = String(status || '').toLowerCase();

  const isActive = value.includes('active') || value.includes('available');
  const isPending = value.includes('pending') || value.includes('reserved');
  const isBooked = value.includes('booked') || value.includes('sold');

  const bg = isActive
    ? COLORS.greenSoft
    : isPending
      ? COLORS.orangeSoft
      : isBooked
        ? COLORS.redSoft
        : COLORS.greySoft;

  const color = isActive
    ? COLORS.green
    : isPending
      ? COLORS.orange
      : isBooked
        ? COLORS.red
        : COLORS.muted;

  return (
    <View style={[styles.statusPill, small && styles.statusPillSmall, { backgroundColor: bg }]}>
      <Text style={[styles.statusText, small && styles.statusTextSmall, { color }]}>
        {status || 'Active'}
      </Text>
    </View>
  );
}

function Input({ label, value, onChangeText, placeholder, keyboardType, multiline }) {
  return (
    <View style={styles.inputWrap}>
      <Text style={styles.inputLabel}>{label}</Text>

      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={COLORS.muted}
        style={[styles.input, multiline && styles.textArea]}
        keyboardType={keyboardType}
        multiline={multiline}
      />
    </View>
  );
}

function SegmentButton({ label, active, onPress }) {
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      style={[styles.segmentButton, active && styles.segmentButtonActive]}
      onPress={onPress}
    >
      <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

function SmallOption({ label, active, onPress }) {
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      style={[styles.smallOption, active && styles.smallOptionActive]}
      onPress={onPress}
    >
      <Text style={[styles.smallOptionText, active && styles.smallOptionTextActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

function UploadBox({ icon, title, subtitle, onPress }) {
  return (
    <TouchableOpacity activeOpacity={0.85} style={styles.uploadBox} onPress={onPress}>
      <Ionicons name={icon} size={35} color={COLORS.teal} />
      <Text style={styles.uploadTitle}>{title}</Text>
      <Text style={styles.uploadSubtitle}>{subtitle}</Text>
    </TouchableOpacity>
  );
}

function ImageUploadGrid({ images, onAdd, onRemove }) {
  return (
    <View style={styles.imageGrid}>
      {images.map((img, index) => (
        <View key={`${img}-${index}`} style={styles.uploadedImageWrap}>
          <Image source={{ uri: img || 'https://placehold.co/900x560/EFF6FF/082B5F/png?text=Aurov+Realty'  }} style={styles.uploadedImage} />

          <TouchableOpacity activeOpacity={0.85} style={styles.removeImageBtn} onPress={() => onRemove(index)}>
            <Ionicons name="close" size={14} color={COLORS.navy} />
          </TouchableOpacity>
        </View>
      ))}

      {images.length < 5 ? (
        <TouchableOpacity activeOpacity={0.85} style={styles.addImageBox} onPress={onAdd}>
          <Ionicons name="add" size={29} color={COLORS.navy} />
          <Text style={styles.addImageText}>Add Image</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

function PrimaryButton({ label, icon, onPress, half }) {
  return (
    <TouchableOpacity activeOpacity={0.88} style={[styles.primaryBtn, half && styles.halfButton]} onPress={onPress}>
      <Text style={styles.primaryText}>{label}</Text>
      {icon ? <Ionicons name={icon} size={17} color={COLORS.white} style={{ marginLeft: 7 }} /> : null}
    </TouchableOpacity>
  );
}

function SecondaryButton({ label, icon, onPress }) {
  return (
    <TouchableOpacity activeOpacity={0.88} style={[styles.secondaryBtn, styles.halfButton]} onPress={onPress}>
      {icon ? <Ionicons name={icon} size={17} color={COLORS.teal} style={{ marginRight: 7 }} /> : null}
      <Text style={styles.secondaryText}>{label}</Text>
    </TouchableOpacity>
  );
}

function InfoRow({ label, value }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

function MessageBox({ message }) {
  return (
    <View style={styles.messageBox}>
      <Ionicons name="alert-circle-outline" size={18} color={COLORS.orange} />
      <Text style={styles.messageText}>{message}</Text>
    </View>
  );
}

function SuccessBox({ message, onClose }) {
  return (
    <View style={styles.successBox}>
      <Ionicons name="checkmark-circle-outline" size={19} color={COLORS.green} />
      <Text style={styles.successBoxText}>{message}</Text>
      <TouchableOpacity activeOpacity={0.85} onPress={onClose}>
        <Ionicons name="close" size={16} color={COLORS.green} />
      </TouchableOpacity>
    </View>
  );
}

function EmptyState({ icon, title, text }) {
  return (
    <View style={styles.emptyInlineCard}>
      <Ionicons name={icon} size={38} color={COLORS.muted} />
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  page: {
    flex: 1,
    backgroundColor: COLORS.bg,
    overflow: 'hidden',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 13,
    paddingTop: Platform.OS === 'android' ? 14 : 8,
  },
  bgBlobOne: {
    position: 'absolute',
    top: -25,
    right: -45,
    width: 195,
    height: 155,
    borderBottomLeftRadius: 125,
    backgroundColor: '#DDF5F6',
    opacity: 0.65,
  },
  bgBlobTwo: {
    position: 'absolute',
    top: 70,
    right: 45,
    width: 100,
    height: 82,
    borderRadius: 60,
    backgroundColor: '#EEF9F0',
    opacity: 0.5,
  },
  header: {
    marginTop: 6,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  logoSide: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  logoImage: {
    width: 182,
    height: 48,
    marginLeft: 4,
  },
  avatarWrap: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: COLORS.white,
    borderWidth: 1.5,
    borderColor: COLORS.line,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOW,
  },
  title: {
    color: COLORS.navy,
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '900',
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
  },
  subtitle: {
    marginTop: 5,
    color: COLORS.text,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '500',
  },
  searchBox: {
    marginTop: 20,
    height: 54,
    borderRadius: 16,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    ...SHADOW,
  },
  searchInput: {
    flex: 1,
    marginLeft: 9,
    color: COLORS.text,
    fontSize: 13.5,
    fontWeight: '600',
  },
  statsRowFour: {
    marginTop: 19,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statCard: {
    width: '23.3%',
    minHeight: 104,
    borderRadius: 15,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    ...SHADOW,
  },
  statIcon: {
    width: 42,
    height: 42,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 7,
  },
  statLabel: {
    color: COLORS.navyDark,
    fontSize: 10.5,
    fontWeight: '900',
    textAlign: 'center',
  },
  statValue: {
    marginTop: 5,
    fontSize: 22,
    fontWeight: '900',
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
  },
  createVentureButton: {
    marginTop: 22,
    height: 52,
    borderRadius: 14,
    backgroundColor: COLORS.teal,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOW,
  },
  createVentureText: {
    marginLeft: 8,
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '900',
  },
  sectionTitle: {
    marginTop: 23,
    marginBottom: 11,
    color: COLORS.navy,
    fontSize: 20,
    fontWeight: '900',
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
  },
  ventureCard: {
    marginBottom: 14,
    borderRadius: 16,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    overflow: 'hidden',
    ...SHADOW,
  },
  ventureImage: {
    width: '100%',
    height: 112,
    backgroundColor: COLORS.line,
  },
  ventureContent: {
    padding: 12,
  },
  ventureTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  ventureName: {
    color: COLORS.navy,
    fontSize: 15.5,
    fontWeight: '900',
  },
  ventureLocation: {
    marginTop: 5,
    color: COLORS.text,
    fontSize: 12.3,
    fontWeight: '600',
  },
  typeRow: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  typeText: {
    marginLeft: 6,
    color: COLORS.teal,
    fontSize: 12,
    fontWeight: '900',
  },
  ventureCountsRow: {
    marginTop: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  countBox: {
    width: '31.5%',
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.white,
  },
  countValue: {
    color: COLORS.navy,
    fontSize: 15,
    fontWeight: '900',
  },
  countLabel: {
    marginTop: 3,
    color: COLORS.muted,
    fontSize: 9.5,
    fontWeight: '700',
  },
  summaryBox: {
    width: '31.5%',
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryValue: {
    color: COLORS.navy,
    fontSize: 15,
    fontWeight: '900',
  },
  summaryLabel: {
    marginTop: 3,
    color: COLORS.muted,
    fontSize: 9.2,
    fontWeight: '800',
  },
  ventureActions: {
    marginTop: 13,
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
    paddingTop: 9,
  },
  ventureAction: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ventureActionText: {
    marginLeft: 6,
    color: COLORS.teal,
    fontSize: 12.5,
    fontWeight: '900',
  },
  actionDivider: {
    width: 1,
    height: 22,
    backgroundColor: COLORS.line,
  },
  statusPill: {
    minHeight: 26,
    borderRadius: 13,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusPillSmall: {
    minHeight: 22,
    paddingHorizontal: 8,
  },
  statusText: {
    fontSize: 10.5,
    fontWeight: '900',
  },
  statusTextSmall: {
    fontSize: 9,
  },
  stepCard: {
    marginTop: 18,
    marginBottom: 16,
    borderRadius: 16,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingVertical: 13,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    ...SHADOW,
  },
  stepItem: {
    flex: 1,
    alignItems: 'center',
    position: 'relative',
  },
  stepCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  stepCircleActive: {
    backgroundColor: COLORS.teal,
    borderColor: COLORS.teal,
  },
  stepNumber: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '900',
  },
  stepNumberActive: {
    color: COLORS.white,
  },
  stepLabel: {
    marginTop: 6,
    color: COLORS.muted,
    fontSize: 9.5,
    fontWeight: '700',
  },
  stepLabelActive: {
    color: COLORS.teal,
    fontWeight: '900',
  },
  stepLine: {
    position: 'absolute',
    top: 14,
    left: '58%',
    right: '-42%',
    height: 2,
    backgroundColor: COLORS.line,
  },
  stepLineActive: {
    backgroundColor: COLORS.teal,
  },
  formCard: {
    borderRadius: 18,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 14,
    ...SHADOW,
  },
  formTitle: {
    color: COLORS.navy,
    fontSize: 17,
    fontWeight: '900',
    marginBottom: 8,
  },
  formSubtitle: {
    color: COLORS.text,
    fontSize: 12.5,
    fontWeight: '600',
    marginBottom: 14,
  },
  inputWrap: {
    marginTop: 12,
    flex: 1,
  },
  inputLabel: {
    color: COLORS.navyDark,
    fontSize: 12.4,
    fontWeight: '900',
    marginBottom: 7,
    marginTop: 10,
  },
  input: {
    minHeight: 47,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.white,
    paddingHorizontal: 12,
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '600',
  },
  textArea: {
    minHeight: 78,
    paddingTop: 12,
    textAlignVertical: 'top',
  },
  segmentRow: {
    flexDirection: 'row',
    marginBottom: 3,
  },
  segmentButton: {
    flex: 1,
    minHeight: 42,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    marginRight: 8,
  },
  segmentButtonActive: {
    backgroundColor: COLORS.teal,
    borderColor: COLORS.teal,
  },
  segmentText: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: '800',
    textAlign: 'center',
  },
  segmentTextActive: {
    color: COLORS.white,
  },
  optionWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 4,
  },
  smallOption: {
    minHeight: 36,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.white,
    paddingHorizontal: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
    marginBottom: 8,
  },
  smallOptionActive: {
    backgroundColor: COLORS.tealSoft,
    borderColor: COLORS.teal,
  },
  smallOptionText: {
    color: COLORS.text,
    fontSize: 11.5,
    fontWeight: '800',
  },
  smallOptionTextActive: {
    color: COLORS.teal,
  },
  uploadBox: {
    height: 138,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: COLORS.line,
    borderStyle: 'dashed',
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  uploadBoxSmall: {
    height: 105,
    borderRadius: 15,
    borderWidth: 1.5,
    borderColor: COLORS.line,
    borderStyle: 'dashed',
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  uploadTitle: {
    marginTop: 8,
    color: COLORS.teal,
    fontSize: 13,
    fontWeight: '900',
  },
  uploadSubtitle: {
    marginTop: 4,
    color: COLORS.muted,
    fontSize: 11.5,
    fontWeight: '600',
  },
  layoutPreviewCard: {
    marginTop: 14,
    height: 150,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  layoutPreviewImage: {
    width: '100%',
    height: '100%',
  },
  removeFloating: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 10,
  },
  uploadedImageWrap: {
    width: '30.8%',
    height: 92,
    borderRadius: 13,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.line,
    marginRight: 10,
    marginBottom: 10,
  },
  uploadedImage: {
    width: '100%',
    height: '100%',
  },
  removeImageBtn: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 23,
    height: 23,
    borderRadius: 12,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addImageBox: {
    width: '30.8%',
    height: 92,
    borderRadius: 13,
    borderWidth: 1.5,
    borderColor: COLORS.line,
    borderStyle: 'dashed',
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    marginBottom: 10,
  },
  addImageText: {
    marginTop: 5,
    color: COLORS.navy,
    fontSize: 11,
    fontWeight: '800',
  },
  twoButtons: {
    marginTop: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  twoCol: {
    flexDirection: 'row',
  },
  primaryBtn: {
    marginTop: 16,
    height: 49,
    borderRadius: 13,
    backgroundColor: COLORS.teal,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    ...SHADOW,
  },
  halfButton: {
    flex: 1,
    marginTop: 0,
    marginRight: 8,
  },
  primaryText: {
    color: COLORS.white,
    fontSize: 13.2,
    fontWeight: '900',
  },
  secondaryBtn: {
    height: 49,
    borderRadius: 13,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  secondaryText: {
    color: COLORS.teal,
    fontSize: 13.2,
    fontWeight: '900',
  },
  infoRow: {
    minHeight: 42,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  infoLabel: {
    color: COLORS.muted,
    fontSize: 12.2,
    fontWeight: '700',
  },
  infoValue: {
    maxWidth: '62%',
    color: COLORS.navy,
    fontSize: 12.2,
    fontWeight: '900',
    textAlign: 'right',
  },
  reviewLayoutImage: {
    marginTop: 14,
    width: '100%',
    height: 115,
    borderRadius: 13,
  },
  reviewImagesRow: {
    marginTop: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  reviewThumb: {
    width: 54,
    height: 54,
    borderRadius: 9,
    marginRight: 8,
    marginBottom: 8,
  },
  messageBox: {
    minHeight: 42,
    borderRadius: 12,
    backgroundColor: COLORS.orangeSoft,
    paddingHorizontal: 11,
    marginTop: 14,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  messageText: {
    flex: 1,
    marginLeft: 7,
    color: COLORS.orange,
    fontSize: 12,
    fontWeight: '800',
  },
  successBox: {
    minHeight: 42,
    borderRadius: 13,
    backgroundColor: COLORS.greenSoft,
    paddingHorizontal: 11,
    marginTop: 14,
    marginBottom: 2,
    flexDirection: 'row',
    alignItems: 'center',
  },
  successBoxText: {
    flex: 1,
    marginLeft: 7,
    color: COLORS.green,
    fontSize: 12.2,
    fontWeight: '900',
  },
  detailsCard: {
    marginTop: 18,
    borderRadius: 18,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 13,
    ...SHADOW,
  },
  heroImage: {
    width: '100%',
    height: 175,
    borderRadius: 15,
    backgroundColor: COLORS.line,
  },
  thumbsRow: {
    marginTop: 10,
    flexDirection: 'row',
  },
  thumbImage: {
    width: 53,
    height: 47,
    borderRadius: 9,
    backgroundColor: COLORS.line,
    marginRight: 8,
  },
  statusTopRow: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  detailsTypeActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    flexShrink: 1,
  },
  detailsType: {
    color: COLORS.teal,
    fontSize: 12.5,
    fontWeight: '900',
  },
  detailsDescription: {
    marginTop: 14,
    color: COLORS.text,
    fontSize: 12.5,
    lineHeight: 19,
    fontWeight: '600',
  },
  layoutHeaderRow: {
    marginTop: 16,
    marginBottom: 9,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  innerTitle: {
    color: COLORS.navy,
    fontSize: 15,
    fontWeight: '900',
  },
  editLayoutBtn: {
    minHeight: 32,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.teal,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
  },
  editLayoutText: {
    marginLeft: 5,
    color: COLORS.teal,
    fontSize: 11.5,
    fontWeight: '900',
  },
  layoutModeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 10,
  },
  detailsLayoutImage: {
    width: '100%',
    height: 130,
    borderRadius: 13,
    backgroundColor: COLORS.line,
  },
  ventureManageRow: {
    marginTop: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  viewUnitsBtn: {
    flex: 1,
    height: 46,
    borderRadius: 13,
    backgroundColor: COLORS.teal,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  viewUnitsText: {
    marginLeft: 6,
    color: COLORS.white,
    fontSize: 12.3,
    fontWeight: '900',
  },
  addUnitOutlineBtn: {
    flex: 1,
    height: 46,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: COLORS.teal,
    backgroundColor: COLORS.white,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  addUnitOutlineText: {
    marginLeft: 6,
    color: COLORS.teal,
    fontSize: 12.3,
    fontWeight: '900',
  },
  unitsTopCard: {
    marginTop: 18,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.white,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    ...SHADOW,
  },
  unitsTopImage: {
    width: 74,
    height: 74,
    borderRadius: 14,
    backgroundColor: COLORS.line,
  },
  unitsTopContent: {
    flex: 1,
    marginLeft: 11,
  },
  unitsTopTitle: {
    color: COLORS.navy,
    fontSize: 15,
    fontWeight: '900',
  },
  unitsTopSubtitle: {
    marginTop: 5,
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '700',
  },
  unitsSummaryRow: {
    marginTop: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  unitsListHeader: {
    marginTop: 18,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  unitsSubText: {
    color: COLORS.muted,
    fontSize: 11.5,
    fontWeight: '700',
  },
  addUnitMiniBtn: {
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.teal,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  addUnitMiniText: {
    marginLeft: 5,
    color: COLORS.white,
    fontSize: 11.5,
    fontWeight: '900',
  },
  emptyInlineCard: {
    minHeight: 150,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    marginTop: 12,
  },
  emptyTitle: {
    marginTop: 8,
    color: COLORS.navy,
    fontSize: 15,
    fontWeight: '900',
  },
  emptyText: {
    marginTop: 4,
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  unitListItem: {
    minHeight: 74,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.white,
    padding: 9,
    marginBottom: 9,
    flexDirection: 'row',
    alignItems: 'center',
  },
  unitImage: {
    width: 58,
    height: 58,
    borderRadius: 11,
    backgroundColor: COLORS.line,
  },
  unitInfo: {
    flex: 1,
    marginLeft: 10,
  },
  unitNumber: {
    color: COLORS.navy,
    fontSize: 13.5,
    fontWeight: '900',
  },
  unitMeta: {
    marginTop: 3,
    color: COLORS.text,
    fontSize: 11.2,
    fontWeight: '700',
  },
  unitPrice: {
    marginTop: 4,
    color: COLORS.green,
    fontSize: 12.5,
    fontWeight: '900',
  },
  editUnitBtn: {
    height: 32,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.teal,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
  },
  editUnitText: {
    marginLeft: 5,
    color: COLORS.teal,
    fontSize: 11.5,
    fontWeight: '900',
  },
});