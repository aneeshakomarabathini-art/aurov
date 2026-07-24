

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
  TextInput,
  KeyboardAvoidingView,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import CustomerBottomNavigation from '../../navigation/CustomerBottomNavigation';
import { useApp } from '../../context/AppContext';

const { width } = Dimensions.get('window');

const isTiny = width <= 330;
const isSmall = width <= 380;
const isMobile = width <= 430;
const H_PADDING = isTiny ? 12 : isSmall ? 14 : 16;

const COLORS = {
  navy: '#07337F',
  darkNavy: '#061E54',
  white: '#FFFFFF',
  bg: '#F4F6FB',
  card: '#FFFFFF',
  border: '#E4EAF3',
  text: '#101A31',
  muted: '#5F6876',
  green: '#159620',
  lightGreen: '#EAF8ED',
  selectedBlue: '#0054C8',
  selectedBlueBg: '#EAF1FF',
  shadow: '#0A2E68',
  danger: '#D93025',
  disabled: '#A5AFBF',
  orange: '#F6A21A',
  orangeSoft: '#FFF4DE',
};

const DEFAULT_IMAGE =
  'https://placehold.co/900x560/EFF6FF/082B5F/png?text=Aurov+Realty';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const WEEK_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function clean(value, fallback = '') {
  if (value === undefined || value === null) return fallback;
  return String(value).trim() || fallback;
}

function formatHour(hour) {
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const normalHour = hour % 12 || 12;
  return `${normalHour}:00 ${suffix}`;
}

const WORKING_TIME_SLOTS = Array.from({ length: 9 }, (_, index) => {
  const startHour = 9 + index;
  const endHour = startHour + 1;

  return {
    key: `${startHour}-${endHour}`,
    startHour,
    endHour,
    value: `${formatHour(startHour)} - ${formatHour(endHour)}`,
    label: `${formatHour(startHour)} - ${formatHour(endHour)}`,
  };
});

function getToday() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function toDateOnly(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDays(date, days) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return toDateOnly(next);
}

function addMonths(date, months) {
  const next = new Date(date);
  next.setMonth(next.getMonth() + months);
  return new Date(next.getFullYear(), next.getMonth(), 1);
}

function isSameDate(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function isBeforeDate(a, b) {
  return toDateOnly(a).getTime() < toDateOnly(b).getTime();
}

function isAfterDate(a, b) {
  return toDateOnly(a).getTime() > toDateOnly(b).getTime();
}

function getMonthKey(date) {
  return date.getFullYear() * 12 + date.getMonth();
}

function formatVisitDate(date) {
  return `${WEEK_DAYS[date.getDay()]}, ${String(date.getDate()).padStart(2, '0')} ${
    MONTH_SHORT[date.getMonth()]
  } ${date.getFullYear()}`;
}

function formatMonthTitle(date) {
  return `${MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}`;
}

function buildCalendarDays(monthDate) {
  const year = monthDate.getFullYear();
  const month = monthDate.getMonth();
  const firstDay = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells = [];

  for (let i = 0; i < firstDay.getDay(); i += 1) {
    cells.push(null);
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push(new Date(year, month, day));
  }

  while (cells.length % 7 !== 0) {
    cells.push(null);
  }

  return cells;
}

function getSlotOptionsForDate(date) {
  const today = getToday();
  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  return WORKING_TIME_SLOTS.map(slot => {
    const startMinutes = slot.startHour * 60;

    return {
      ...slot,
      disabled: isSameDate(date, today) && startMinutes <= currentMinutes,
    };
  });
}

function getFirstAvailableSlot(date) {
  const available = getSlotOptionsForDate(date).find(slot => !slot.disabled);
  return available?.value || '';
}

function normalizeInitialDate(input) {
  const today = getToday();
  const maxDate = addDays(today, 90);
  let date = today;

  if (input instanceof Date && !Number.isNaN(input.getTime())) {
    date = toDateOnly(input);
  } else if (typeof input === 'string' && input.trim()) {
    const parsed = new Date(input);
    if (!Number.isNaN(parsed.getTime())) {
      date = toDateOnly(parsed);
    }
  }

  if (isBeforeDate(date, today)) {
    date = today;
  }

  if (isAfterDate(date, maxDate)) {
    date = maxDate;
  }

  if (isSameDate(date, today) && !getFirstAvailableSlot(date)) {
    return addDays(today, 1);
  }

  return date;
}

function getProjectKind(project = {}) {
  const text = `${project.category || ''} ${project.type || ''} ${
    project.propertyType || ''
  } ${project.plotType || ''} ${project.layoutView || ''} ${
    project.title || ''
  } ${project.name || ''}`.toLowerCase();

  if (text.includes('flat') || text.includes('apartment') || text.includes('tower')) {
    return 'flat';
  }

  if (text.includes('villa')) {
    return 'villa';
  }

  return 'farm';
}

function getUnitMeta(project = {}) {
  const kind = getProjectKind(project);

  if (kind === 'flat') {
    return {
      key: 'flat',
      unitName: 'Flat',
      selectedTitle: 'Selected Flat',
      numberLabel: 'Flat No.',
      detailsButton: 'View Flat Details',
      icon: 'business-outline',
      defaultNo: '202',
      defaultArea: '1,250 Sft',
      defaultDimension: '2 BHK · 2 Bath',
      defaultFacing: 'East',
      defaultType: '2 BHK Flat',
      category: 'Flats',
    };
  }

  if (kind === 'villa') {
    return {
      key: 'villa',
      unitName: 'Villa',
      selectedTitle: 'Selected Villa',
      numberLabel: 'Villa No.',
      detailsButton: 'View Villa Details',
      icon: 'home-outline',
      defaultNo: 'V06',
      defaultArea: '267 Sq. Yds',
      defaultDimension: "40' × 60'",
      defaultFacing: 'West',
      defaultType: 'Villa Plot',
      category: 'Villas',
    };
  }

  return {
    key: 'farm',
    unitName: 'Plot',
    selectedTitle: 'Selected Plot',
    numberLabel: 'Plot No.',
    detailsButton: 'View Plot Details',
    icon: 'grid-outline',
    defaultNo: '12',
    defaultArea: '200 Sq. Yds',
    defaultDimension: "36' × 50'",
    defaultFacing: 'East',
    defaultType: 'Farm Plot',
    category: 'Farm Plots',
  };
}

function getImageSource(image) {
  if (!image) return { uri: DEFAULT_IMAGE };
  if (typeof image === 'string') return { uri: image.trim() || DEFAULT_IMAGE };
  if (image && typeof image === 'object' && 'uri' in image && !String(image.uri || '').trim()) return { uri: DEFAULT_IMAGE };
  return image;
}

function getProjectImage(project = {}, unit = {}) {
  return (
    unit.images?.[0] ||
    unit.image ||
    project.images?.[0] ||
    project.image ||
    project.layoutImage ||
    DEFAULT_IMAGE
  );
}

function makeProject(app, params = {}) {
  const routeProject = params.venture || params.project || {};
  const ventureId = params.ventureId || routeProject.id;

  const contextProject = ventureId ? app.getVentureById?.(ventureId) : null;

  const project = {
    ...routeProject,
    ...(contextProject || {}),
  };

  const kind = getProjectKind(project);
  const meta =
    kind === 'flat'
      ? { category: 'Flats', price: 'Price on request' }
      : kind === 'villa'
        ? { category: 'Villas', price: 'Price on request' }
        : { category: 'Farm Plots', price: 'Price on request' };

  return {
    id: project.id || ventureId || '',
    title: project.title || project.name || 'Selected Venture',
    name: project.name || project.title || 'Selected Venture',
    category: project.category || meta.category,
    type: project.type || project.category || meta.category,
    location: project.location || 'Location not added',
    status: project.status || 'Active',
    price: project.price || meta.price,
    image: getProjectImage(project),
    images: Array.isArray(project.images) ? project.images : [],
    layoutImage: project.layoutImage || '',
    units: Array.isArray(project.units) ? project.units : [],
  };
}

function makeUnit(app, project, params = {}) {
  const routeUnit = params.unit || params.unitDetails || {};
  const unitId = params.unitId || params.selectedUnitId || routeUnit.id;
  const contextUnit = unitId ? app.getUnitById?.(unitId) : null;

  const unit = {
    ...routeUnit,
    ...(contextUnit || {}),
  };

  const meta = getUnitMeta(project);

  return {
    id: unit.id || unitId || '',
    ventureId: unit.ventureId || project.id,
    no:
      unit.no ||
      unit.unitNumber ||
      params.selectedUnitNo ||
      params.selectedPlotNo ||
      meta.defaultNo,
    unitNumber:
      unit.unitNumber ||
      unit.no ||
      params.selectedUnitNo ||
      params.selectedPlotNo ||
      meta.defaultNo,
    area: unit.area || unit.size || meta.defaultArea,
    dimension: unit.dimension || unit.bhk || unit.configuration || meta.defaultDimension,
    facing: unit.facing || meta.defaultFacing,
    type: unit.type || unit.unitType || meta.defaultType,
    unitType: unit.unitType || unit.type || meta.defaultType,
    price: unit.price || unit.totalPropertyValue || unit.unitPrice || project.price,
    tokenAmount: unit.tokenAmount || '',
    floor: unit.floor || '',
    tower: unit.tower || '',
    bedrooms: unit.bedrooms || '',
    images: Array.isArray(unit.images) ? unit.images : unit.image ? [unit.image] : [],
  };
}

function getCustomerFromApp(app, params = {}) {
  const profile = app.profiles?.customer || {};
  const authUser = app.auth?.user || {};

  return {
    id:
      params.customerId ||
      authUser.id ||
      profile.id ||
      profile.phone ||
      params.mobile ||
      params.phone ||
      'CUSTOMER-LOCAL',
    name:
      params.fullName ||
      params.customerName ||
      params.name ||
      profile.name ||
      authUser.name ||
      '',
    mobile:
      params.mobile ||
      params.phone ||
      profile.phone ||
      profile.mobile ||
      authUser.phone ||
      '',
    email:
      params.email ||
      profile.email ||
      authUser.email ||
      '',
    address:
      params.address ||
      profile.address ||
      '',
  };
}

function Header({ navigation }) {
  return (
    <View style={styles.header}>
      <TouchableOpacity
        activeOpacity={0.75}
        style={styles.headerIconButton}
        onPress={() => navigation?.goBack?.()}
      >
        <Ionicons name="arrow-back" size={22} color={COLORS.navy} />
      </TouchableOpacity>

      <Text style={styles.headerTitle} numberOfLines={1}>
        Book Site Visit
      </Text>

      <TouchableOpacity
        activeOpacity={0.75}
        style={styles.headerIconButton}
        onPress={() => navigation?.navigate?.('SupportScreen')}
      >
        <Ionicons name="help-circle-outline" size={24} color={COLORS.navy} />
      </TouchableOpacity>
    </View>
  );
}

function ProjectCard({ project }) {
  return (
    <View style={styles.projectCard}>
      <Image source={getImageSource(project.image)} style={styles.projectImage} />

      <View style={styles.projectInfo}>
        <Text style={styles.projectTitle} numberOfLines={2}>
          {project.title}
        </Text>

        <View style={styles.projectLocationRow}>
          <Ionicons name="location-outline" size={13} color="#D7E6FF" />
          <Text style={styles.projectLocation} numberOfLines={1}>
            {project.location}
          </Text>
        </View>

        <View style={styles.projectBadgesRow}>
          <View style={styles.categoryBadge}>
            <Text style={styles.categoryBadgeText}>{project.category}</Text>
          </View>

          <View style={styles.readyBadge}>
            <View style={styles.readyDot} />
            <Text style={styles.readyText}>{project.status}</Text>
          </View>
        </View>
      </View>

      <View style={styles.priceBlock}>
        <Text style={styles.projectPrice}>{project.price}</Text>
        <Text style={styles.onwardsText}>Onwards</Text>
      </View>
    </View>
  );
}

function SelectedUnitCard({ project, unit, meta, navigation }) {
  return (
    <View style={styles.selectedCard}>
      <View style={styles.selectedLeft}>
        <View style={styles.selectedIconBox}>
          <Ionicons name={meta.icon} size={25} color={COLORS.green} />
        </View>

        <View style={styles.selectedInfo}>
          <Text style={styles.selectedLabel}>{meta.selectedTitle}</Text>

          <View style={styles.unitNoRow}>
            <Text style={styles.unitNoLabel}>{meta.numberLabel}</Text>
            <Text style={styles.unitNoValue}>{unit.unitNumber}</Text>
          </View>

          <Text style={styles.unitSpecs} numberOfLines={2}>
            {unit.area} · {unit.dimension} · {unit.facing} Facing
          </Text>
        </View>
      </View>

      <View style={styles.selectedRight}>
        <View>
          <Text style={styles.priceLabel}>{meta.unitName} Price</Text>
          <Text style={styles.selectedPrice}>{unit.price}</Text>
        </View>

        <TouchableOpacity
          activeOpacity={0.75}
          style={styles.detailsLink}
          onPress={() =>
            navigation?.navigate?.('PlotDetails', {
              ventureId: project.id,
              unitId: unit.id,
              selectedPlotNo: unit.unitNumber,
              selectedUnitNo: unit.unitNumber,
              venture: project,
              unit,
              unitDetails: unit,
            })
          }
        >
          <Text style={styles.detailsLinkText}>{meta.detailsButton}</Text>
          <Ionicons name="chevron-forward" size={16} color={COLORS.selectedBlue} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

function PickerBox({ icon, label, value, onPress, style }) {
  return (
    <TouchableOpacity
      activeOpacity={0.82}
      style={[styles.pickerBox, style]}
      onPress={onPress}
    >
      <View style={styles.pickerIconBox}>
        <Ionicons name={icon} size={21} color={COLORS.selectedBlue} />
      </View>

      <View style={styles.pickerTextBox}>
        <Text style={styles.pickerLabel}>{label}</Text>
        <Text style={styles.pickerValue} numberOfLines={1}>
          {value}
        </Text>
      </View>

      <Ionicons name="chevron-down" size={18} color={COLORS.navy} />
    </TouchableOpacity>
  );
}

function CalendarDropdown({ selectedDate, currentMonth, onMonthChange, onSelectDate }) {
  const today = getToday();
  const maxDate = addDays(today, 90);
  const days = buildCalendarDays(currentMonth);

  const canGoPrevious = getMonthKey(currentMonth) > getMonthKey(today);
  const canGoNext = getMonthKey(currentMonth) < getMonthKey(maxDate);

  return (
    <View style={styles.calendarCard}>
      <View style={styles.calendarHeaderRow}>
        <TouchableOpacity
          activeOpacity={0.75}
          disabled={!canGoPrevious}
          style={[styles.monthButton, !canGoPrevious && styles.monthButtonDisabled]}
          onPress={() => onMonthChange(addMonths(currentMonth, -1))}
        >
          <Ionicons
            name="chevron-back"
            size={19}
            color={canGoPrevious ? COLORS.navy : COLORS.disabled}
          />
        </TouchableOpacity>

        <Text style={styles.calendarMonthTitle}>{formatMonthTitle(currentMonth)}</Text>

        <TouchableOpacity
          activeOpacity={0.75}
          disabled={!canGoNext}
          style={[styles.monthButton, !canGoNext && styles.monthButtonDisabled]}
          onPress={() => onMonthChange(addMonths(currentMonth, 1))}
        >
          <Ionicons
            name="chevron-forward"
            size={19}
            color={canGoNext ? COLORS.navy : COLORS.disabled}
          />
        </TouchableOpacity>
      </View>

      <View style={styles.weekRow}>
        {WEEK_DAYS.map(day => (
          <Text key={day} style={styles.weekText}>
            {day}
          </Text>
        ))}
      </View>

      <View style={styles.calendarGrid}>
        {days.map((date, index) => {
          const disabled =
            !date || isBeforeDate(date, today) || isAfterDate(date, maxDate);
          const active = date && isSameDate(date, selectedDate);
          const isToday = date && isSameDate(date, today);

          return (
            <View
              key={date ? `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}` : `empty-${index}`}
              style={styles.dateCell}
            >
              {date ? (
                <TouchableOpacity
                  activeOpacity={0.8}
                  disabled={disabled}
                  style={[
                    styles.dateButton,
                    isToday && styles.todayDateButton,
                    active && styles.activeDateButton,
                    disabled && styles.disabledDateButton,
                  ]}
                  onPress={() => onSelectDate(date)}
                >
                  <Text
                    style={[
                      styles.dateText,
                      isToday && styles.todayDateText,
                      active && styles.activeDateText,
                      disabled && styles.disabledDateText,
                    ]}
                  >
                    {date.getDate()}
                  </Text>
                </TouchableOpacity>
              ) : (
                <View style={styles.emptyDateButton} />
              )}
            </View>
          );
        })}
      </View>

      <View style={styles.calendarHint}>
        <Ionicons name="information-circle-outline" size={15} color={COLORS.selectedBlue} />
        <Text style={styles.calendarHintText}>
          You can book a real date from today up to the next 90 days.
        </Text>
      </View>
    </View>
  );
}

function OptionChips({ options, selected, onSelect, emptyText }) {
  const normalized = options.map(item =>
    typeof item === 'string'
      ? { label: item, value: item, disabled: false }
      : {
          label: item.label,
          value: item.value,
          disabled: item.disabled,
        }
  );

  const availableOptions = normalized.filter(item => !item.disabled);

  if (!availableOptions.length) {
    return (
      <View style={styles.noSlotsBox}>
        <Ionicons name="time-outline" size={17} color={COLORS.danger} />
        <Text style={styles.noSlotsText}>
          {emptyText || 'No slots available. Please choose another date.'}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.chipsWrap}>
      {normalized.map(item => {
        const active = selected === item.value;

        return (
          <TouchableOpacity
            key={item.value}
            activeOpacity={0.8}
            disabled={item.disabled}
            style={[
              styles.chip,
              active && styles.chipActive,
              item.disabled && styles.chipDisabled,
            ]}
            onPress={() => onSelect(item.value)}
          >
            <Text
              style={[
                styles.chipText,
                active && styles.chipTextActive,
                item.disabled && styles.chipTextDisabled,
              ]}
            >
              {item.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

function InputBox({
  icon,
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  maxLength,
  error,
  multiline,
}) {
  return (
    <View style={styles.inputWrapper}>
      <View
        style={[
          styles.inputBox,
          multiline && styles.notesInputBox,
          error && styles.inputError,
        ]}
      >
        <Ionicons
          name={icon}
          size={21}
          color={error ? COLORS.danger : COLORS.navy}
          style={styles.inputIcon}
        />

        <View style={styles.inputTextBox}>
          {label ? <Text style={styles.inputLabel}>{label}</Text> : null}

          <TextInput
            value={value}
            onChangeText={onChangeText}
            placeholder={placeholder}
            placeholderTextColor="#8C98AA"
            keyboardType={keyboardType || 'default'}
            maxLength={maxLength}
            multiline={multiline}
            style={[styles.textInput, multiline && styles.notesInput]}
          />
        </View>
      </View>

      {error ? (
        <View style={styles.errorRow}>
          <Ionicons name="alert-circle-outline" size={13} color={COLORS.danger} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}
    </View>
  );
}

function BenefitsCard() {
  const benefits = [
    { icon: 'location-outline', title: 'Experience the', sub: 'Actual Location' },
    { icon: 'person-outline', title: 'Get Expert', sub: 'Assistance' },
    { icon: 'chatbox-ellipses-outline', title: 'Clarify Your', sub: 'Queries' },
    { icon: 'shield-checkmark-outline', title: 'Make Confident', sub: 'Decisions' },
  ];

  return (
    <View style={styles.benefitsCard}>
      <Text style={styles.benefitsTitle}>Why Visit the Site?</Text>

      <View style={styles.benefitsRow}>
        {benefits.map(item => (
          <View key={item.title} style={styles.benefitItem}>
            <Ionicons name={item.icon} size={23} color={COLORS.green} />
            <Text style={styles.benefitText}>{item.title}</Text>
            <Text style={styles.benefitText}>{item.sub}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function TrustStrip() {
  const items = [
    { icon: 'shield-checkmark-outline', label: 'Verified Projects' },
    { icon: 'calendar-outline', label: 'Free Site Visit' },
    { icon: 'headset-outline', label: 'No Obligations' },
    { icon: 'lock-closed-outline', label: 'Your Data is Safe' },
  ];

  return (
    <View style={styles.trustStrip}>
      {items.map(item => (
        <View key={item.label} style={styles.trustItem}>
          <Ionicons name={item.icon} size={16} color={COLORS.selectedBlue} />
          <Text style={styles.trustText}>{item.label}</Text>
        </View>
      ))}
    </View>
  );
}

function FlowInfoCard() {
  return (
    <View style={styles.flowInfoCard}>
      <View style={styles.flowInfoIcon}>
        <Ionicons name="git-branch-outline" size={22} color={COLORS.orange} />
      </View>

      <View style={{ flex: 1 }}>
        <Text style={styles.flowInfoTitle}>Visit request will go to Operations Head</Text>
        <Text style={styles.flowInfoText}>
          After confirmation, Operations Head can view this request and assign an employee for the visit.
        </Text>
      </View>
    </View>
  );
}

export default function BookSiteVisitScreen({ navigation, route }) {
  const app = useApp();
  const params = route?.params || {};

  const project = useMemo(
    () => makeProject(app, params),
    [app.ventures, params?.ventureId, params?.venture]
  );

  const meta = useMemo(() => getUnitMeta(project), [project]);

  const unit = useMemo(
    () => makeUnit(app, project, params),
    [app.ventures, project, params?.unitId, params?.selectedUnitId, params?.unitDetails]
  );

  const initialCustomer = useMemo(
    () => getCustomerFromApp(app, params),
    [app.auth, app.profiles, params]
  );

  const initialDate = useMemo(
    () => normalizeInitialDate(params.visitDate),
    [params.visitDate]
  );

  const [selectedDateObj, setSelectedDateObj] = useState(initialDate);
  const [calendarMonth, setCalendarMonth] = useState(
    new Date(initialDate.getFullYear(), initialDate.getMonth(), 1)
  );

  const timeOptions = useMemo(
    () => getSlotOptionsForDate(selectedDateObj),
    [selectedDateObj]
  );

  const [selectedTime, setSelectedTime] = useState(
    params.visitTime || getFirstAvailableSlot(initialDate)
  );

  const selectedDate = formatVisitDate(selectedDateObj);

  const [showDateOptions, setShowDateOptions] = useState(false);
  const [showTimeOptions, setShowTimeOptions] = useState(false);

  const [fullName, setFullName] = useState(initialCustomer.name);
  const [mobile, setMobile] = useState(initialCustomer.mobile);
  const [email, setEmail] = useState(initialCustomer.email);
  const [address, setAddress] = useState(initialCustomer.address);
  const [notes, setNotes] = useState(params.notes || '');

  const [nameError, setNameError] = useState('');
  const [mobileError, setMobileError] = useState('');
  const [timeError, setTimeError] = useState('');
  const [formError, setFormError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const selectedSlot = timeOptions.find(slot => slot.value === selectedTime);

    if (!selectedSlot || selectedSlot.disabled) {
      setSelectedTime(getFirstAvailableSlot(selectedDateObj));
    }
  }, [selectedDateObj, selectedTime, timeOptions]);

  const clearSubmitState = () => {
    setSubmitted(false);
    setFormError('');
  };

  const validate = () => {
    let valid = true;

    if (!project.id) {
      setFormError('Venture details missing. Please select venture again.');
      valid = false;
    } else if (!unit.id) {
      setFormError('Unit details missing. Please select plot/flat/villa again.');
      valid = false;
    } else {
      setFormError('');
    }

    if (!fullName.trim() || fullName.trim().length < 2) {
      setNameError('Please enter your full name');
      valid = false;
    } else {
      setNameError('');
    }

    if (!/^[6-9]\d{9}$/.test(mobile.trim())) {
      setMobileError('Enter a valid 10-digit mobile number');
      valid = false;
    } else {
      setMobileError('');
    }

    if (!selectedTime) {
      setTimeError('Please select a time between 9 AM and 6 PM');
      valid = false;
    } else {
      setTimeError('');
    }

    return valid;
  };

  const buildVisitPayload = visitId => {
    const customer = {
      id: initialCustomer.id || mobile.trim() || 'CUSTOMER-LOCAL',
      name: fullName.trim(),
      phone: mobile.trim(),
      mobile: mobile.trim(),
      email: email.trim(),
      address: address.trim(),
    };

    return {
      id: visitId,
      ventureId: project.id,
      unitId: unit.id,
      ventureName: project.title,
      unitNumber: unit.unitNumber,
      unitType: meta.unitName,
      date: selectedDate,
      time: selectedTime,
      visitDate: selectedDate,
      visitTime: selectedTime,
      rawDate: selectedDateObj.toISOString(),
      customer,
      customerId: customer.id,
      customerName: customer.name,
      customerPhone: customer.mobile,
      phone: customer.mobile,
      customerEmail: customer.email,
      email: customer.email,
      customerAddress: customer.address,
      address: customer.address,
      notes: notes.trim(),
      status: 'REQUESTED',
      visitStatus: 'REQUESTED',
      source: 'customer',
      createdAt: new Date().toISOString(),
      rescheduleOf: params.visitId || '',
    };
  };

  const handleConfirm = async () => {
    if (submitting) return;

    if (!validate()) {
      setSubmitted(false);
      return;
    }

    setSubmitting(true);
    setFormError('');

    const visitId = params.visitId || `VISIT-${Date.now().toString().slice(-8)}`;
    const visitPayload = buildVisitPayload(visitId);

    try {
      const result = await app.requestSiteVisit?.(visitPayload);
      if (!result?.success) {
        throw new Error(result?.message || 'Unable to save the site visit in the backend.');
      }
      const savedVisit = result.visit || visitPayload;
      setSubmitted(true);
      navigation?.navigate?.('MyBookings', {
        bookingId: savedVisit.visitId || savedVisit.id || visitId,
        visit: {
          ...savedVisit,
          venture: project,
          unit,
          unitDetails: unit,
          mode: 'visit',
          type: 'visit',
        },
      });
    } catch (error) {
      setSubmitted(false);
      setFormError(error?.message || 'Unable to save the site visit. Please check the backend and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />

      <SafeAreaView style={styles.safe}>
        <Header navigation={navigation} />

        <KeyboardAvoidingView
          style={styles.keyboardView}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scrollContent}
          >
            <ProjectCard project={project} />

            <SelectedUnitCard
              project={project}
              unit={unit}
              meta={meta}
              navigation={navigation}
            />

            <FlowInfoCard />

            {formError ? (
              <View style={styles.formErrorBox}>
                <Ionicons name="alert-circle-outline" size={16} color={COLORS.danger} />
                <Text style={styles.formErrorText}>{formError}</Text>
              </View>
            ) : null}

            <Text style={styles.sectionTitle}>Choose Visit Date & Time</Text>

            <View style={styles.pickerRow}>
              <PickerBox
                icon="calendar-outline"
                label="Select Date"
                value={selectedDate}
                style={styles.pickerFirst}
                onPress={() => {
                  setShowDateOptions(!showDateOptions);
                  setShowTimeOptions(false);
                }}
              />

              <PickerBox
                icon="time-outline"
                label="Select Time Slot"
                value={selectedTime || 'Select time'}
                style={styles.pickerLast}
                onPress={() => {
                  setShowTimeOptions(!showTimeOptions);
                  setShowDateOptions(false);
                }}
              />
            </View>

            {showDateOptions && (
              <CalendarDropdown
                selectedDate={selectedDateObj}
                currentMonth={calendarMonth}
                onMonthChange={setCalendarMonth}
                onSelectDate={date => {
                  const fixedDate = toDateOnly(date);
                  setSelectedDateObj(fixedDate);
                  setCalendarMonth(
                    new Date(fixedDate.getFullYear(), fixedDate.getMonth(), 1)
                  );
                  setShowDateOptions(false);
                  setShowTimeOptions(true);
                  setSubmitted(false);
                  setTimeError('');
                  setFormError('');
                }}
              />
            )}

            {showTimeOptions && (
              <OptionChips
                options={timeOptions}
                selected={selectedTime}
                emptyText="No working-hour slots left today. Please choose tomorrow or another date."
                onSelect={value => {
                  setSelectedTime(value);
                  setShowTimeOptions(false);
                  setSubmitted(false);
                  setTimeError('');
                  setFormError('');
                }}
              />
            )}

            {timeError ? (
              <View style={styles.errorRow}>
                <Ionicons name="alert-circle-outline" size={13} color={COLORS.danger} />
                <Text style={styles.errorText}>{timeError}</Text>
              </View>
            ) : null}

            <View style={styles.infoNote}>
              <Ionicons name="calendar-clear-outline" size={18} color={COLORS.selectedBlue} />
              <Text style={styles.infoNoteText}>
                Site visits are available from 9:00 AM to 6:00 PM. Past dates and past time slots are disabled automatically.
              </Text>
            </View>

            <View style={styles.lineDivider} />

            <Text style={styles.sectionTitle}>Your Details</Text>

            <View style={styles.twoInputRow}>
              <View style={styles.halfInput}>
                <InputBox
                  icon="person-outline"
                  label="Full Name"
                  value={fullName}
                  onChangeText={value => {
                    setFullName(value);
                    setNameError('');
                    clearSubmitState();
                  }}
                  placeholder="Enter name"
                  error={nameError}
                />
              </View>

              <View style={styles.halfInputLast}>
                <InputBox
                  icon="call-outline"
                  label="Mobile Number"
                  value={mobile}
                  onChangeText={value => {
                    setMobile(value.replace(/[^0-9]/g, ''));
                    setMobileError('');
                    clearSubmitState();
                  }}
                  placeholder="10-digit mobile"
                  keyboardType="phone-pad"
                  maxLength={10}
                  error={mobileError}
                />
              </View>
            </View>

            <InputBox
              icon="mail-outline"
              label="Email Address"
              value={email}
              onChangeText={value => {
                setEmail(value);
                clearSubmitState();
              }}
              placeholder="your@email.com"
              keyboardType="email-address"
            />

            <InputBox
              icon="location-outline"
              label="Address (Optional)"
              value={address}
              onChangeText={value => {
                setAddress(value);
                clearSubmitState();
              }}
              placeholder="Hyderabad, Telangana"
            />

            <View style={styles.notesTitleRow}>
              <Text style={styles.notesTitle}>Notes</Text>
              <Text style={styles.optionalText}>(Optional)</Text>
            </View>

            <View>
              <InputBox
                icon="document-text-outline"
                label=""
                value={notes}
                onChangeText={value => {
                  setNotes(value);
                  clearSubmitState();
                }}
                placeholder="Any specific requirements for the visit?"
                multiline
                maxLength={150}
              />
              <Text style={styles.notesCount}>{notes.length}/150</Text>
            </View>

            <BenefitsCard />

            <TrustStrip />

            {submitted && (
              <View style={styles.successBox}>
                <Ionicons name="checkmark-circle" size={20} color={COLORS.green} />
                <Text style={styles.successText}>
                  Site visit request created for {meta.unitName} No. {unit.unitNumber} on{' '}
                  {selectedDate} at {selectedTime}.
                </Text>
              </View>
            )}

            <TouchableOpacity
              activeOpacity={0.9}
              disabled={submitting}
              style={[styles.confirmButton, submitting && styles.confirmButtonDisabled]}
              onPress={handleConfirm}
            >
              {submitting ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <>
                  <Ionicons name="calendar-outline" size={21} color={COLORS.white} />
                  <Text style={styles.confirmButtonText}>Confirm Site Visit</Text>
                </>
              )}
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>

        <CustomerBottomNavigation navigation={navigation} activeTab="Bookings" />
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

  keyboardView: {
    flex: 1,
  },

  scrollContent: {
    paddingHorizontal: H_PADDING,
    paddingBottom: Platform.OS === 'ios' ? 108 : 96,
  },

  header: {
    minHeight: 58,
    paddingHorizontal: H_PADDING,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.white,
  },

  headerIconButton: {
    width: isTiny ? 40 : 42,
    height: isTiny ? 40 : 42,
    borderRadius: 13,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },

  headerTitle: {
    flex: 1,
    textAlign: 'center',
    color: COLORS.darkNavy,
    fontSize: isTiny ? 19 : isSmall ? 21 : 23,
    fontWeight: '900',
    marginHorizontal: 8,
  },

  projectCard: {
    marginTop: 8,
    borderRadius: 18,
    backgroundColor: COLORS.navy,
    padding: 12,
    flexDirection: isSmall ? 'column' : 'row',
    alignItems: isSmall ? 'stretch' : 'center',
    elevation: 4,
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.18,
    shadowOffset: { width: 0, height: 5 },
    shadowRadius: 12,
  },

  projectImage: {
    width: isSmall ? '100%' : isTiny ? 96 : 108,
    height: isSmall ? 142 : isTiny ? 76 : 84,
    borderRadius: 13,
    backgroundColor: '#DCE7F2',
  },

  projectInfo: {
    flex: 1,
    marginLeft: isSmall ? 0 : 12,
    marginTop: isSmall ? 10 : 0,
  },

  projectTitle: {
    color: COLORS.white,
    fontSize: isTiny ? 16 : isSmall ? 17 : 18,
    fontWeight: '900',
  },

  projectLocationRow: {
    marginTop: 7,
    flexDirection: 'row',
    alignItems: 'center',
  },

  projectLocation: {
    marginLeft: 4,
    color: '#D7E6FF',
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },

  projectBadgesRow: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },

  categoryBadge: {
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 9,
    paddingVertical: 5,
    marginRight: 8,
    marginBottom: isSmall ? 6 : 0,
  },

  categoryBadgeText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '800',
  },

  readyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 8,
    backgroundColor: '#DFF3D8',
    paddingHorizontal: 9,
    paddingVertical: 5,
    marginBottom: isSmall ? 6 : 0,
  },

  readyDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.green,
    marginRight: 6,
  },

  readyText: {
    color: COLORS.green,
    fontSize: 11,
    fontWeight: '900',
  },

  priceBlock: {
    alignItems: isSmall ? 'flex-start' : 'flex-end',
    marginLeft: isSmall ? 0 : 6,
    marginTop: isSmall ? 6 : 0,
    flexDirection: isSmall ? 'row' : 'column',
    justifyContent: isSmall ? 'space-between' : 'flex-start',
  },

  projectPrice: {
    color: COLORS.white,
    fontSize: isTiny ? 18 : 20,
    fontWeight: '900',
  },

  onwardsText: {
    marginTop: isSmall ? 4 : 5,
    marginLeft: isSmall ? 8 : 0,
    color: '#D7E6FF',
    fontSize: 11,
    fontWeight: '700',
  },

  selectedCard: {
    marginTop: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#BFD0ED',
    backgroundColor: '#F8FBFF',
    padding: isTiny ? 12 : 14,
    flexDirection: isSmall ? 'column' : 'row',
    alignItems: isSmall ? 'stretch' : 'center',
  },

  selectedLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: isSmall ? 0 : 12,
    paddingBottom: isSmall ? 12 : 0,
    borderRightWidth: isSmall ? 0 : 1,
    borderBottomWidth: isSmall ? 1 : 0,
    borderRightColor: '#C9D7EF',
    borderBottomColor: '#C9D7EF',
  },

  selectedIconBox: {
    width: isTiny ? 48 : 52,
    height: isTiny ? 48 : 52,
    borderRadius: 27,
    borderWidth: 1,
    borderColor: '#D7E0F1',
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },

  selectedInfo: {
    flex: 1,
    marginLeft: 12,
  },

  selectedLabel: {
    color: COLORS.darkNavy,
    fontSize: 15,
    fontWeight: '900',
  },

  unitNoRow: {
    marginTop: 5,
    flexDirection: 'row',
    alignItems: 'center',
  },

  unitNoLabel: {
    color: COLORS.darkNavy,
    fontSize: 14,
    fontWeight: '900',
  },

  unitNoValue: {
    marginLeft: 6,
    color: COLORS.selectedBlue,
    fontSize: 22,
    fontWeight: '900',
  },

  unitSpecs: {
    marginTop: 4,
    color: COLORS.darkNavy,
    fontSize: 11.5,
    fontWeight: '700',
  },

  selectedRight: {
    width: isSmall ? '100%' : isTiny ? 94 : 116,
    alignItems: isSmall ? 'center' : 'flex-start',
    paddingLeft: isSmall ? 0 : 12,
    paddingTop: isSmall ? 12 : 0,
    flexDirection: isSmall ? 'row' : 'column',
    justifyContent: isSmall ? 'space-between' : 'flex-start',
  },

  priceLabel: {
    color: COLORS.darkNavy,
    fontSize: 12,
    fontWeight: '700',
  },

  selectedPrice: {
    marginTop: 4,
    color: COLORS.green,
    fontSize: isTiny ? 15 : 17,
    fontWeight: '900',
  },

  detailsLink: {
    marginTop: isSmall ? 0 : 12,
    flexDirection: 'row',
    alignItems: 'center',
  },

  detailsLinkText: {
    color: COLORS.selectedBlue,
    fontSize: 11.5,
    fontWeight: '800',
  },

  flowInfoCard: {
    marginTop: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#F2D19A',
    backgroundColor: COLORS.orangeSoft,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },

  flowInfoIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  flowInfoTitle: {
    color: COLORS.orange,
    fontSize: 13.5,
    fontWeight: '900',
  },

  flowInfoText: {
    marginTop: 3,
    color: COLORS.text,
    fontSize: 11.5,
    lineHeight: 16,
    fontWeight: '700',
  },

  formErrorBox: {
    marginTop: 12,
    borderRadius: 12,
    backgroundColor: '#FFF4F3',
    borderWidth: 1,
    borderColor: '#FFD2CC',
    paddingHorizontal: 12,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
  },

  formErrorText: {
    flex: 1,
    marginLeft: 7,
    color: COLORS.danger,
    fontSize: 12,
    fontWeight: '800',
    lineHeight: 17,
  },

  sectionTitle: {
    marginTop: 20,
    marginBottom: 10,
    color: COLORS.darkNavy,
    fontSize: isTiny ? 16 : 17,
    fontWeight: '900',
  },

  pickerRow: {
    flexDirection: isMobile ? 'column' : 'row',
  },

  pickerBox: {
    flex: 1,
    minHeight: 64,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },

  pickerFirst: {
    marginRight: isMobile ? 0 : 10,
    marginBottom: isMobile ? 10 : 0,
  },

  pickerLast: {
    marginRight: 0,
    marginBottom: 0,
  },

  pickerIconBox: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.selectedBlueBg,
  },

  pickerTextBox: {
    flex: 1,
    marginLeft: 9,
  },

  pickerLabel: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '700',
  },

  pickerValue: {
    marginTop: 4,
    color: COLORS.text,
    fontSize: isTiny ? 12.5 : 13.5,
    fontWeight: '900',
  },

  calendarCard: {
    marginTop: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#D8E5FA',
    backgroundColor: COLORS.white,
    padding: 12,
  },

  calendarHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  monthButton: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#F2F6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },

  monthButtonDisabled: {
    backgroundColor: '#F5F6F8',
  },

  calendarMonthTitle: {
    color: COLORS.darkNavy,
    fontSize: 15,
    fontWeight: '900',
  },

  weekRow: {
    marginTop: 12,
    flexDirection: 'row',
  },

  weekText: {
    width: `${100 / 7}%`,
    textAlign: 'center',
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '900',
  },

  calendarGrid: {
    marginTop: 8,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },

  dateCell: {
    width: `${100 / 7}%`,
    alignItems: 'center',
    marginBottom: 7,
  },

  dateButton: {
    width: isTiny ? 34 : 38,
    height: isTiny ? 34 : 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F7F9FD',
    borderWidth: 1,
    borderColor: '#EEF2F8',
  },

  emptyDateButton: {
    width: isTiny ? 34 : 38,
    height: isTiny ? 34 : 38,
  },

  todayDateButton: {
    borderColor: COLORS.green,
    backgroundColor: '#F4FFF6',
  },

  activeDateButton: {
    backgroundColor: COLORS.selectedBlue,
    borderColor: COLORS.selectedBlue,
  },

  disabledDateButton: {
    backgroundColor: '#F2F3F5',
    borderColor: '#EEF0F3',
  },

  dateText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '900',
  },

  todayDateText: {
    color: COLORS.green,
  },

  activeDateText: {
    color: COLORS.white,
  },

  disabledDateText: {
    color: COLORS.disabled,
  },

  calendarHint: {
    marginTop: 8,
    borderRadius: 10,
    backgroundColor: '#F2F6FF',
    paddingHorizontal: 10,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
  },

  calendarHintText: {
    flex: 1,
    marginLeft: 6,
    color: COLORS.muted,
    fontSize: 11.5,
    fontWeight: '700',
    lineHeight: 16,
  },

  chipsWrap: {
    marginTop: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },

  chip: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    paddingHorizontal: 11,
    paddingVertical: 8,
    marginRight: 8,
    marginBottom: 8,
  },

  chipActive: {
    backgroundColor: COLORS.selectedBlueBg,
    borderColor: COLORS.selectedBlue,
  },

  chipDisabled: {
    backgroundColor: '#F3F4F7',
    borderColor: '#E5E8EE',
  },

  chipText: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '800',
  },

  chipTextActive: {
    color: COLORS.selectedBlue,
  },

  chipTextDisabled: {
    color: COLORS.disabled,
  },

  noSlotsBox: {
    marginTop: 10,
    borderRadius: 12,
    backgroundColor: '#FFF4F3',
    borderWidth: 1,
    borderColor: '#FFD2CC',
    paddingHorizontal: 12,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
  },

  noSlotsText: {
    flex: 1,
    marginLeft: 7,
    color: COLORS.danger,
    fontSize: 12,
    fontWeight: '800',
    lineHeight: 17,
  },

  infoNote: {
    marginTop: 12,
    borderRadius: 12,
    backgroundColor: '#F2F6FF',
    paddingHorizontal: 12,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },

  infoNoteText: {
    flex: 1,
    marginLeft: 8,
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 17,
  },

  lineDivider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginTop: 16,
  },

  twoInputRow: {
    flexDirection: isMobile ? 'column' : 'row',
  },

  halfInput: {
    flex: 1,
    marginRight: isMobile ? 0 : 8,
  },

  halfInputLast: {
    flex: 1,
    marginRight: 0,
  },

  inputWrapper: {
    marginBottom: 10,
  },

  inputBox: {
    minHeight: 62,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },

  inputError: {
    borderColor: COLORS.danger,
  },

  inputIcon: {
    marginRight: 10,
  },

  inputTextBox: {
    flex: 1,
  },

  inputLabel: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 3,
  },

  textInput: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '800',
    padding: 0,
  },

  notesTitleRow: {
    marginTop: 4,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },

  notesTitle: {
    color: COLORS.darkNavy,
    fontSize: 15,
    fontWeight: '900',
  },

  optionalText: {
    marginLeft: 4,
    color: COLORS.darkNavy,
    fontSize: 14,
    fontWeight: '600',
  },

  notesInputBox: {
    minHeight: 96,
    alignItems: 'flex-start',
    paddingTop: 14,
  },

  notesInput: {
    minHeight: 70,
    textAlignVertical: 'top',
    fontWeight: '700',
  },

  notesCount: {
    position: 'absolute',
    right: 13,
    bottom: 18,
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '700',
  },

  errorRow: {
    marginTop: 5,
    marginLeft: 4,
    flexDirection: 'row',
    alignItems: 'center',
  },

  errorText: {
    marginLeft: 4,
    color: COLORS.danger,
    fontSize: 11,
    fontWeight: '700',
  },

  benefitsCard: {
    marginTop: 18,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#CDE9D4',
    backgroundColor: '#F4FFF6',
    padding: 14,
  },

  benefitsTitle: {
    color: COLORS.green,
    fontSize: 14,
    fontWeight: '900',
    marginBottom: 12,
  },

  benefitsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: isSmall ? 'wrap' : 'nowrap',
  },

  benefitItem: {
    flex: isSmall ? 0 : 1,
    width: isSmall ? '50%' : undefined,
    alignItems: 'center',
    minHeight: 74,
    marginBottom: isSmall ? 12 : 0,
  },

  benefitText: {
    marginTop: 2,
    color: COLORS.green,
    fontSize: isTiny ? 10 : 10.5,
    fontWeight: '800',
    textAlign: 'center',
  },

  trustStrip: {
    marginTop: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D8E5FA',
    backgroundColor: '#F5F9FF',
    paddingVertical: 10,
    paddingHorizontal: 8,
    flexDirection: 'row',
    flexWrap: isSmall ? 'wrap' : 'nowrap',
    justifyContent: 'space-between',
  },

  trustItem: {
    width: isSmall ? '50%' : undefined,
    flex: isSmall ? 0 : 1,
    alignItems: 'center',
    marginBottom: isSmall ? 10 : 0,
  },

  trustText: {
    marginTop: 4,
    color: COLORS.selectedBlue,
    fontSize: isTiny ? 9 : 9.5,
    fontWeight: '800',
    textAlign: 'center',
  },

  successBox: {
    marginTop: 14,
    borderRadius: 12,
    backgroundColor: COLORS.lightGreen,
    borderWidth: 1,
    borderColor: '#BFE8C7',
    paddingHorizontal: 12,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
  },

  successText: {
    flex: 1,
    marginLeft: 8,
    color: COLORS.green,
    fontSize: 12,
    fontWeight: '800',
    lineHeight: 17,
  },

  confirmButton: {
    marginTop: 16,
    height: 56,
    borderRadius: 15,
    backgroundColor: COLORS.selectedBlue,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.24,
    shadowOffset: { width: 0, height: 5 },
    shadowRadius: 12,
  },

  confirmButtonDisabled: {
    opacity: 0.75,
  },

  confirmButtonText: {
    marginLeft: 10,
    color: COLORS.white,
    fontSize: isTiny ? 15.5 : 16.5,
    fontWeight: '900',
  },
});