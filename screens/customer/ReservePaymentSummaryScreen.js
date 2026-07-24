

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
  KeyboardAvoidingView,
  ActivityIndicator,
  Linking,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import CustomerBottomNavigation from '../../navigation/CustomerBottomNavigation';
import { useApp } from '../../context/AppContext';
import { createRazorpayOrder } from '../../api/razorpayApi';
import { submitManualPayment } from '../../api/paymentsApi';

const { width } = Dimensions.get('window');

const isTiny = width <= 330;
const isSmall = width <= 380;

const MERCHANT_UPI_ID = process.env.EXPO_PUBLIC_MERCHANT_UPI_ID || 'aurovtest@upi';
const MERCHANT_NAME = 'Aurov Realty';

const COLORS = {
  navy: '#07337F',
  darkNavy: '#061E54',
  blue: '#0054C8',
  white: '#FFFFFF',
  bg: '#F7FAFF',
  card: '#FFFFFF',
  border: '#DDE8F8',
  borderBlue: '#BFD4F5',
  text: '#0D1B3D',
  muted: '#5D6B86',
  green: '#159620',
  lightGreen: '#EAF8ED',
  softBlue: '#F0F6FF',
  orange: '#F6A21A',
  orangeSoft: '#FFF4DE',
  danger: '#D93025',
  dangerSoft: '#FDECEC',
  purple: '#6941C6',
  purpleSoft: '#F1EAFE',
  shadow: '#0A2E68',
};

const DEFAULT_IMAGE =
  'https://placehold.co/900x560/EFF6FF/082B5F/png?text=Aurov+Realty';

const DEFAULT_LOGO = require('../../assets/images/homelogo.png');

function firstNonEmpty(...values) {
  return values.find(value => value !== undefined && value !== null && String(value).trim() !== '');
}

const PAYMENT_METHODS = [
  {
    id: 'upi',
    title: 'UPI Payment',
    subtitle: 'Open any UPI app',
    icon: 'phone-portrait-outline',
  },
  {
    id: 'card',
    title: 'Card / Reference',
    subtitle: 'Manual card reference',
    icon: 'card-outline',
  },
  {
    id: 'netbanking',
    title: 'Net Banking',
    subtitle: 'Bank transfer / IMPS',
    icon: 'business-outline',
  },
];

const RAZORPAY_METHOD = {
  id: 'razorpay',
  title: 'Razorpay Test',
  subtitle: 'Card / UPI / Netbanking',
  icon: 'shield-checkmark-outline',
};

function paymentMethodsForMode(mode) {
  if (mode === 'request' || mode === 'payment') {
    return [RAZORPAY_METHOD];
  }

  return PAYMENT_METHODS;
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
  } ${project.plotType || ''} ${project.layoutView || ''} ${
    project.title || ''
  } ${project.name || ''}`.toLowerCase();

  if (text.includes('flat') || text.includes('apartment') || text.includes('tower')) {
    return 'flat';
  }

  if (text.includes('villa')) {
    return 'villa';
  }

  return 'plot';
}

function getUnitMeta(project = {}) {
  const kind = getProjectKind(project);

  if (kind === 'flat') {
    return {
      unitName: 'Flat',
      selectedTitle: 'Selected Flat',
      numberLabel: 'Flat No.',
      category: 'Flat',
      icon: 'business-outline',
    };
  }

  if (kind === 'villa') {
    return {
      unitName: 'Villa',
      selectedTitle: 'Selected Villa',
      numberLabel: 'Villa No.',
      category: 'Villa',
      icon: 'home-outline',
    };
  }

  return {
    unitName: 'Plot',
    selectedTitle: 'Selected Plot',
    numberLabel: 'Plot No.',
    category: 'Farm Plot',
    icon: 'grid-outline',
  };
}

function parseAmount(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;

  const text = String(value || '')
    .replace(/,/g, '')
    .replace(/[^\d.]/g, '');

  const amount = Number(text);
  return Number.isFinite(amount) ? amount : 0;
}

function formatINR(amount) {
  const number = Number(amount || 0);
  if (!number) return 'Not available';
  return `₹${number.toLocaleString('en-IN')}`;
}

function getTenPercentAmount(unit = {}, booking = {}) {
  const savedTenPercent = parseAmount(
    booking?.tenPercentAmount ||
      booking?.tenPercentText ||
      booking?.payableAmount ||
      booking?.advanceAmount
  );

  if (savedTenPercent > 0) return Math.round(savedTenPercent);

  const totalAmount = parseAmount(
    unit.totalPropertyValue ||
      unit.price ||
      unit.unitPrice ||
      booking.totalPropertyValue ||
      booking.totalValue ||
      booking.propertyValue ||
      booking.amount
  );

  if (!totalAmount) return 0;

  return Math.round(totalAmount * 0.1);
}

function getTotalPropertyValue(unit = {}, booking = {}) {
  return (
    unit.totalPropertyValue ||
    unit.price ||
    unit.unitPrice ||
    booking?.totalPropertyValue ||
    booking?.totalValue ||
    booking?.propertyValue ||
    booking?.amount ||
    ''
  );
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
  const routeVentureId = params.ventureId || routeProject.id;
  const booking = params.booking || null;

  const contextProject =
    app.getVentureById?.(routeVentureId || booking?.ventureId) || null;

  const project = {
    ...routeProject,
    ...(contextProject || {}),
  };

  return {
    id: project.id || routeVentureId || booking?.ventureId || '',
    title: project.title || project.name || booking?.ventureName || 'Selected Venture',
    name: project.name || project.title || booking?.ventureName || 'Selected Venture',
    category: project.category || project.type || 'Farm Plot',
    type: project.type || project.category || 'Farm Plots',
    location: project.location || 'Location not added',
    status: project.status || 'Active',
    price: project.price || booking?.totalPropertyValue || 'Price on request',
    image: getProjectImage(project),
    images: Array.isArray(project.images) ? project.images : [],
    layoutImage: project.layoutImage || '',
    units: Array.isArray(project.units) ? project.units : [],
  };
}

function makeUnit(app, project, params = {}) {
  const booking = params.booking || null;
  const routeUnit = params.unit || params.unitDetails || {};
  const unitId = params.unitId || params.selectedUnitId || routeUnit.id || booking?.unitId;

  const contextUnit = unitId ? app.getUnitById?.(unitId) : null;

  const unit = {
    ...routeUnit,
    ...(contextUnit || {}),
  };

  const meta = getUnitMeta(project);

  return {
    id: unit.id || unitId || '',
    ventureId: unit.ventureId || project.id || booking?.ventureId || '',
    no:
      unit.no ||
      unit.unitNumber ||
      params.selectedUnitNo ||
      params.selectedPlotNo ||
      booking?.unitNumber ||
      '-',
    unitNumber:
      unit.unitNumber ||
      unit.no ||
      params.selectedUnitNo ||
      params.selectedPlotNo ||
      booking?.unitNumber ||
      '-',
    area: unit.area || unit.size || booking?.area || '-',
    dimension: unit.dimension || unit.bhk || unit.configuration || booking?.dimension || '-',
    facing: unit.facing || booking?.facing || '-',
    price:
      unit.price ||
      unit.totalPropertyValue ||
      unit.unitPrice ||
      booking?.totalPropertyValue ||
      booking?.totalValue ||
      project.price ||
      'Price on request',
    unitPrice:
      unit.unitPrice ||
      unit.price ||
      unit.totalPropertyValue ||
      booking?.totalPropertyValue ||
      booking?.totalValue ||
      project.price ||
      'Price on request',
    tokenAmount: unit.tokenAmount || booking?.tenPercentText || '',
    totalPropertyValue:
      unit.totalPropertyValue ||
      unit.price ||
      unit.unitPrice ||
      booking?.totalPropertyValue ||
      booking?.totalValue ||
      project.price ||
      '',
    floor: unit.floor || '',
    tower: unit.tower || '',
    bedrooms: unit.bedrooms || '',
    type: unit.type || unit.unitType || meta.unitName,
    unitType: unit.unitType || unit.type || meta.unitName,
    images: Array.isArray(unit.images) ? unit.images : unit.image ? [unit.image] : [],
    status: unit.status || 'Available',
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

function getBookingFromRouteOrContext(app, params = {}) {
  const bookingId = firstNonEmpty(
    params.bookingId,
    params.booking?.bookingId,
    params.booking?.id,
    params.booking?.requestId,
    params.booking?.reservationId,
    params.reservationId,
    params.requestId
  );

  const matchesId = item => {
    if (!item || !bookingId) return false;
    const target = String(bookingId);
    return [item.id, item.bookingId, item.requestId, item.reservationId, item.razorpayOrderId]
      .filter(value => value !== undefined && value !== null)
      .some(value => String(value) === target);
  };

  const contextBooking = (app.bookings || []).find(matchesId);
  if (contextBooking) return contextBooking;

  if (params.booking) {
    return {
      ...params.booking,
      id: firstNonEmpty(params.booking.id, bookingId),
      bookingId: firstNonEmpty(params.booking.bookingId, bookingId),
      requestId: firstNonEmpty(params.booking.requestId, bookingId),
      reservationId: firstNonEmpty(params.booking.reservationId, bookingId),
    };
  }

  if (bookingId) {
    return {
      id: bookingId,
      bookingId,
      requestId: bookingId,
      reservationId: bookingId,
      status: 'PENDING_PAYMENT',
      bookingStatus: 'PENDING_PAYMENT',
      paymentStatus: 'NOT_STARTED',
    };
  }

  return null;
}

function canPayBooking(booking) {
  if (!booking) return false;

  return (
    booking.status === 'ADMIN_APPROVED' ||
    booking.status === 'OPERATIONS_APPROVED' ||
    booking.status === 'Approved' ||
    booking.status === 'PENDING_PAYMENT' ||
    booking.paymentStatus === 'WAITING_10_PERCENT' ||
    booking.paymentStatus === 'Payment Due' ||
    booking.paymentStatus === 'Pending' ||
    booking.paymentStatus === 'NOT_STARTED' ||
    booking.stage === 'Approved'
  );
}

function buildUpiUrl({ amount, bookingId, customerName }) {
  const note = `Booking ${bookingId} manual booking payment ${customerName || ''}`;
  const query = new URLSearchParams({
    pa: MERCHANT_UPI_ID,
    pn: MERCHANT_NAME,
    am: String(Number(amount || 0)),
    cu: 'INR',
    tn: note,
  });

  return `upi://pay?${query.toString()}`;
}

function Header({ navigation }) {
  return (
    <View style={styles.header}>
      <TouchableOpacity
        activeOpacity={0.75}
        style={styles.backBtn}
        onPress={() => navigation?.goBack?.()}
      >
        <Ionicons name="arrow-back" size={22} color={COLORS.navy} />
      </TouchableOpacity>

      <Image source={DEFAULT_LOGO} style={styles.logo} resizeMode="contain" />

      <TouchableOpacity
        activeOpacity={0.75}
        style={styles.profileCircle}
        onPress={() => navigation?.navigate?.('CustomerProfile')}
      >
        <Ionicons name="person" size={18} color={COLORS.white} />
      </TouchableOpacity>
    </View>
  );
}

function FlowStatusCard({ mode, booking }) {
  let title = 'Razorpay Booking Checkout';
  let text = 'Select unit details, pay the booking amount in Razorpay test mode, then the paid request goes to Operations Head for approval.';
  let icon = 'document-text-outline';
  let bg = COLORS.softBlue;
  let color = COLORS.blue;

  if (mode === 'payment') {
    title = 'Razorpay Payment';
    text = 'Complete the booking payment through Razorpay test checkout. Payment details will reflect in Finance and Operations Finance Monitor.';
    icon = 'card-outline';
    bg = COLORS.lightGreen;
    color = COLORS.green;
  }

  if (mode === 'waiting') {
    title = 'Paid Request Sent';
    text = 'Your Razorpay test payment is completed. Operations Head will approve the booking and upload your documents for secure viewing.';
    icon = 'time-outline';
    bg = COLORS.orangeSoft;
    color = COLORS.orange;
  }

  if (mode === 'submitted') {
    title = 'Payment Completed';
    text = 'Payment is recorded and visible to Accounts/Finance. Operations Head approval is pending.';
    icon = 'hourglass-outline';
    bg = COLORS.orangeSoft;
    color = COLORS.orange;
  }

  if (mode === 'confirmed') {
    title = 'Booking Approved';
    text = 'Operations Head approved the paid booking. Uploaded documents will appear automatically; request permission only when you need to download one.';
    icon = 'checkmark-circle-outline';
    bg = COLORS.lightGreen;
    color = COLORS.green;
  }

  if (mode === 'rejected') {
    title = 'Reservation Rejected';
    text = booking?.rejectionReason || 'Operations Head rejected this reservation request.';
    icon = 'close-circle-outline';
    bg = COLORS.dangerSoft;
    color = COLORS.danger;
  }

  return (
    <View style={[styles.flowCard, { backgroundColor: bg }]}>
      <View style={styles.flowIconBox}>
        <Ionicons name={icon} size={24} color={color} />
      </View>

      <View style={{ flex: 1 }}>
        <Text style={[styles.flowTitle, { color }]}>{title}</Text>
        <Text style={styles.flowText}>{text}</Text>
      </View>
    </View>
  );
}

function SelectedUnitCard({ project, unit, meta }) {
  return (
    <View style={styles.selectedCard}>
      <Text style={styles.cardTitle}>Selected Unit</Text>

      <View style={styles.unitMainRow}>
        <Image
          source={getImageSource(getProjectImage(project, unit))}
          style={styles.unitImage}
        />

        <View style={styles.unitInfo}>
          <Text style={styles.projectName} numberOfLines={2}>
            {project.title}
          </Text>

          <View style={styles.badgeRow}>
            <View style={styles.greenBadge}>
              <Text style={styles.greenBadgeText}>{meta.category}</Text>
            </View>

            <Text style={styles.plotNoText}>
              {meta.numberLabel} {unit.unitNumber || unit.no}
            </Text>
          </View>

          <View style={styles.specRow}>
            <View style={styles.specItem}>
              <Ionicons name="scan-outline" size={17} color={COLORS.navy} />
              <Text style={styles.specText}>{unit.area}</Text>
            </View>

            <View style={styles.verticalLine} />

            <View style={styles.specItem}>
              <Ionicons name="navigate-circle-outline" size={18} color={COLORS.navy} />
              <Text style={styles.specText}>{unit.facing} Facing</Text>
            </View>
          </View>
        </View>
      </View>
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
  editable = true,
}) {
  return (
    <View style={styles.inputWrapper}>
      <View style={[styles.inputBox, multiline && styles.textAreaBox, error && styles.inputError]}>
        <View style={styles.inputIconBox}>
          <Ionicons name={icon} size={20} color={error ? COLORS.danger : COLORS.blue} />
        </View>

        <View style={styles.inputContent}>
          <Text style={styles.inputLabel}>{label}</Text>

          <TextInput
            value={value}
            editable={editable}
            onChangeText={onChangeText}
            placeholder={placeholder}
            placeholderTextColor="#8A96A8"
            keyboardType={keyboardType || 'default'}
            maxLength={maxLength}
            multiline={multiline}
            style={[styles.textInput, multiline && styles.textArea, !editable && styles.disabledInput]}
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

function CustomerDetailsForm({
  fullName,
  mobile,
  email,
  address,
  setFullName,
  setMobile,
  setEmail,
  setAddress,
  errors,
  clearError,
  disabled,
}) {
  return (
    <View style={styles.detailsCard}>
      <Text style={styles.cardTitle}>Customer Details</Text>

      <InputBox
        icon="person-outline"
        label="Customer Name"
        value={fullName}
        editable={!disabled}
        onChangeText={value => {
          setFullName(value);
          clearError('name');
        }}
        placeholder="Enter full name"
        error={errors.name}
      />

      <InputBox
        icon="call-outline"
        label="Mobile Number"
        value={mobile}
        editable={!disabled}
        onChangeText={value => {
          setMobile(value.replace(/[^0-9]/g, ''));
          clearError('mobile');
        }}
        placeholder="Enter 10-digit mobile number"
        keyboardType="phone-pad"
        maxLength={10}
        error={errors.mobile}
      />

      <InputBox
        icon="mail-outline"
        label="Email Address"
        value={email}
        editable={!disabled}
        onChangeText={value => {
          setEmail(value);
          clearError('email');
        }}
        placeholder="Enter email address"
        keyboardType="email-address"
        error={errors.email}
      />

      <InputBox
        icon="location-outline"
        label="Address"
        value={address}
        editable={!disabled}
        onChangeText={value => {
          setAddress(value);
          clearError('address');
        }}
        placeholder="Enter address"
        multiline
        error={errors.address}
      />
    </View>
  );
}

function PriceRow({ label, value, strong }) {
  return (
    <View style={styles.priceRow}>
      <Text style={[styles.priceLabel, strong && styles.priceLabelStrong]} numberOfLines={1}>
        {label}
      </Text>

      <View style={styles.dots} />

      <Text style={[styles.priceValue, strong && styles.priceValueStrong]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

function PriceSummaryCard({ unit, booking, manualAmountText, mode }) {
  const totalValue = getTotalPropertyValue(unit, booking);
  const totalNumber = parseAmount(totalValue);
  const totalText = totalNumber ? formatINR(totalNumber) : 'Price not available';
  const amountNumber = parseAmount(manualAmountText || booking?.bookingAmount || booking?.amount);
  const payableText = amountNumber ? formatINR(amountNumber) : 'Customer will enter amount';

  return (
    <View style={styles.priceCard}>
      <View style={styles.priceTitleRow}>
        <Text style={styles.cardTitle}>Booking Payment Summary</Text>
        <View style={styles.tenBadge}>
          <Text style={styles.tenBadgeText}>Razorpay Test</Text>
        </View>
      </View>

      <PriceRow label="Total Property Value" value={totalText} />
      <PriceRow label="Payment Rule" value="Customer enters booking amount manually" />

      <View style={styles.solidDivider} />

      <PriceRow label="Customer Entered Amount" value={payableText} strong />

      <View style={styles.blueDottedLine} />

      <View style={styles.totalRow}>
        <Text style={styles.totalText} numberOfLines={1}>
          {mode === 'payment' ? 'Payable Now' : 'Booking Amount'}
        </Text>

        <Text style={styles.totalAmount} numberOfLines={1}>
          {payableText}
        </Text>
      </View>
    </View>
  );
}

function ManualBookingPaymentForm({
  bookingAmount,
  setBookingAmount,
  paymentReference,
  setPaymentReference,
  remarks,
  setRemarks,
  errors,
  clearError,
  disabled,
}) {
  if (disabled) return null;

  return (
    <View style={styles.detailsCard}>
      <Text style={styles.cardTitle}>Booking Amount Details</Text>
      <Text style={styles.helperText}>
        Enter the booking amount the customer is paying now. Razorpay test checkout will open before the request is sent.
      </Text>

      <InputBox
        icon="cash-outline"
        label="Booking / Payment Amount *"
        value={bookingAmount}
        editable={!disabled}
        onChangeText={value => {
          setBookingAmount(value.replace(/[^0-9.]/g, ''));
          clearError('bookingAmount');
        }}
        placeholder="Enter amount paid / payable"
        keyboardType="numeric"
        error={errors.bookingAmount}
      />

      <InputBox
        icon="receipt-outline"
        label="Internal Reference / Coupon (Optional)"
        value={paymentReference}
        editable={!disabled}
        onChangeText={value => {
          setPaymentReference(value);
          clearError('payment');
        }}
        placeholder="Optional - Razorpay will generate payment ID"
        error=""
      />

      <InputBox
        icon="chatbox-ellipses-outline"
        label="Remarks"
        value={remarks}
        editable={!disabled}
        onChangeText={value => setRemarks(value)}
        placeholder="Enter remarks for Operations Head"
        multiline
        error=""
      />
    </View>
  );
}

function ChecklistCard({ mode }) {
  const items =
    mode === 'payment'
      ? [
          'Enter the exact manual amount paid/payable',
          'UPI payment can open your payment app',
          'Payment goes for Operations / Finance verification',
          'Booking confirms after verification',
        ]
      : [
          'Your selected unit request goes to Operations Head',
          'Operations Head verifies unit availability',
          'Manual amount is saved with the request',
          'Payment details go to Operations and Finance',
        ];

  return (
    <View style={styles.checkCard}>
      <Text style={styles.cardTitle}>Reservation Checklist</Text>

      <View style={styles.checkGrid}>
        {items.map(item => (
          <View key={item} style={styles.checkItem}>
            <View style={styles.checkIcon}>
              <Ionicons name="checkmark" size={14} color={COLORS.green} />
            </View>
            <Text style={styles.checkText}>{item}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function PaymentMethodCard({ selected, onSelect, visible, mode }) {
  if (!visible) return null;

  const methods = paymentMethodsForMode(mode);

  return (
    <View style={styles.paymentCard}>
      <Text style={styles.cardTitle}>Secure Payment Gateway</Text>

      <View style={styles.paymentRow}>
        {methods.map((method, index) => {
          const active = selected === method.id;

          return (
            <TouchableOpacity
              key={method.id}
              activeOpacity={0.86}
              style={[
                styles.paymentOption,
                active && styles.paymentOptionActive,
                index !== methods.length - 1 && !isSmall && styles.paymentOptionGap,
              ]}
              onPress={() => onSelect(method.id)}
            >
              <View style={styles.paymentTopRow}>
                <View style={[styles.paymentIconBox, active && styles.paymentIconBoxActive]}>
                  <Ionicons
                    name={method.icon}
                    size={23}
                    color={active ? COLORS.white : COLORS.navy}
                  />
                </View>

                <View style={[styles.radioOuter, active && styles.radioOuterActive]}>
                  {active ? <View style={styles.radioInner} /> : null}
                </View>
              </View>

              <Text style={styles.paymentTitle} numberOfLines={1}>
                {method.title}
              </Text>

              <Text style={styles.paymentSubtitle} numberOfLines={2}>
                {method.subtitle}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

function PaymentDetailsCard({
  visible,
  method,
  amountText,
  paymentReference,
  setPaymentReference,
  clearError,
}) {
  if (!visible) return null;

  const isRazorpay = method === 'razorpay';
  const isUpi = method === 'upi';
  const isCard = method === 'card';

  return (
    <View style={styles.realPaymentCard}>
      <View style={styles.realPaymentTop}>
        <View style={styles.realPaymentIcon}>
          <Ionicons
            name={isRazorpay ? 'shield-checkmark-outline' : isUpi ? 'qr-code-outline' : isCard ? 'card-outline' : 'business-outline'}
            size={24}
            color={COLORS.blue}
          />
        </View>

        <View style={{ flex: 1 }}>
          <Text style={styles.realPaymentTitle}>
            {isRazorpay
              ? 'Razorpay Test Checkout'
              : isUpi
                ? 'Real UPI Payment'
                : isCard
                  ? 'Card Payment Reference'
                  : 'Bank Transfer Reference'}
          </Text>
          <Text style={styles.realPaymentSub}>
            {isRazorpay
              ? `Pay ${amountText} using Razorpay test mode.`
              : isUpi
                ? `Pay ${amountText} using your UPI app.`
                : `After paying ${amountText}, enter payment reference.`}
          </Text>
        </View>
      </View>

      {isRazorpay ? (
        <View style={styles.upiBox}>
          <InfoMini label="Gateway" value="Razorpay Test Mode" />
          <InfoMini label="Amount" value={amountText} />
          <InfoMini label="Status after payment" value="Operations / Finance Verification" />
        </View>
      ) : null}

      {isUpi ? (
        <View style={styles.upiBox}>
          <InfoMini label="Merchant UPI" value={MERCHANT_UPI_ID} />
          <InfoMini label="Merchant Name" value={MERCHANT_NAME} />
          <InfoMini label="Amount" value={amountText} />
        </View>
      ) : null}

      {!isRazorpay ? (
        <InputBox
          icon="receipt-outline"
          label={isUpi ? 'Transaction ID / UTR optional' : 'Transaction ID / Reference'}
          value={paymentReference}
          onChangeText={value => {
            setPaymentReference(value);
            clearError('payment');
          }}
          placeholder={isUpi ? 'Enter UPI ref after payment' : 'Enter payment reference'}
          error=""
        />
      ) : null}

      <View style={styles.realPaymentNote}>
        <Ionicons name="information-circle-outline" size={17} color={COLORS.blue} />
        <Text style={styles.realPaymentNoteText}>
          {isRazorpay
            ? 'Razorpay opens in test mode. After gateway signature verification, payment is sent to Operations / Finance for final confirmation.'
            : isUpi
              ? 'The Pay button opens your UPI app. Operations / Finance will verify the payment before confirming booking.'
              : 'This screen stores your manual reference for Operations / Finance verification.'}
        </Text>
      </View>
    </View>
  );
}

function InfoMini({ label, value }) {
  return (
    <View style={styles.infoMiniRow}>
      <Text style={styles.infoMiniLabel}>{label}</Text>
      <Text style={styles.infoMiniValue} numberOfLines={1}>{value}</Text>
    </View>
  );
}


function TermsBox({ agreed, setAgreed, error, mode }) {
  return (
    <View style={styles.termsWrapper}>
      <TouchableOpacity
        activeOpacity={0.8}
        style={[styles.checkBox, agreed && styles.checkBoxActive, error && styles.checkBoxError]}
        onPress={() => setAgreed(!agreed)}
      >
        {agreed ? <Ionicons name="checkmark" size={18} color={COLORS.white} /> : null}
      </TouchableOpacity>

      <Text style={styles.termsText}>
        I agree to the{' '}
        <Text style={styles.linkText}>
          {mode === 'payment' ? 'manual payment terms' : 'reservation request terms'}
        </Text>{' '}
        and <Text style={styles.linkText}>cancellation policy</Text>.
      </Text>
    </View>
  );
}

function SecurityNote({ mode }) {
  return (
    <View style={styles.securityNote}>
      <View style={styles.securityIconBox}>
        <Ionicons name="shield-checkmark-outline" size={24} color={COLORS.green} />
      </View>

      <Text style={styles.securityText}>
        {mode === 'payment'
          ? 'Your manual payment details will be submitted for Operations / Finance verification. Booking confirms only after verification.'
          : 'The customer-entered booking amount is saved with the request and sent to Operations Head.'}{' '}
        <Text style={styles.securityGreen}>This keeps the booking flow correct.</Text>
      </Text>
    </View>
  );
}

export default function ReservePaymentSummaryScreen({ navigation, route }) {
  const app = useApp();
  const params = route?.params || {};

  const routeBooking = useMemo(
    () => getBookingFromRouteOrContext(app, params),
    [app.bookings, params?.bookingId, params?.booking]
  );
  const [localPaymentBooking, setLocalPaymentBooking] = useState(null);
  const booking = localPaymentBooking || routeBooking;

  const project = useMemo(() => makeProject(app, { ...params, booking }), [
    app.ventures,
    params,
    booking,
  ]);

  const unit = useMemo(() => makeUnit(app, project, { ...params, booking }), [
    app.ventures,
    project,
    params,
    booking,
  ]);

  const meta = useMemo(() => getUnitMeta(project), [project]);
  const initialCustomer = useMemo(() => getCustomerFromApp(app, params), [app.auth, app.profiles, params]);

  const bookingStatusText = String(booking?.status || '').toUpperCase();
  const bookingPaymentText = String(booking?.paymentStatus || '').toUpperCase();

  const paymentAlreadySubmitted =
    bookingPaymentText === 'PENDING_VERIFICATION' ||
    bookingPaymentText === 'PAID_AWAITING_OPERATIONS_APPROVAL' ||
    bookingPaymentText === 'PAID_AWAITING_APPROVAL' ||
    bookingPaymentText === 'PAID' ||
    bookingStatusText === 'PAYMENT_UPLOADED' ||
    bookingStatusText === 'PAYMENT_PAID_PENDING_OPERATIONS_APPROVAL' ||
    bookingStatusText === 'PENDING_OPERATIONS_APPROVAL';

  const paymentVerified =
    bookingPaymentText === '10_PERCENT_VERIFIED' ||
    bookingPaymentText === 'VERIFIED' ||
    bookingStatusText === 'CONFIRMED' ||
    bookingStatusText === 'BOOKED';

  const rejected =
    bookingStatusText === 'REJECTED' ||
    booking?.approvalStatus === 'REJECTED';

  const waitingForApproval =
    booking &&
    paymentAlreadySubmitted &&
    !paymentVerified &&
    !rejected;

  const screenMode = paymentVerified
    ? 'confirmed'
    : rejected
      ? 'rejected'
      : waitingForApproval
        ? 'waiting'
        : canPayBooking(booking)
          ? 'payment'
          : 'request';

  const savedManualAmount = booking?.bookingAmount || booking?.manualAmount || booking?.amount || '';
  const defaultTokenAmount = getTenPercentAmount(unit, booking);
  const [bookingAmount, setBookingAmount] = useState(String(savedManualAmount || defaultTokenAmount || ''));
  const manualBookingAmount = parseAmount(bookingAmount);
  const payableAmountText = manualBookingAmount ? formatINR(manualBookingAmount) : 'Enter amount';

  const [fullName, setFullName] = useState(initialCustomer.name);
  const [mobile, setMobile] = useState(initialCustomer.mobile);
  const [email, setEmail] = useState(initialCustomer.email);
  const [address, setAddress] = useState(initialCustomer.address);
  const [paymentMethod, setPaymentMethod] = useState(screenMode === 'payment' ? 'razorpay' : 'upi');
  const [paymentReference, setPaymentReference] = useState(booking?.referenceNumber || booking?.transactionId || '');
  const [remarks, setRemarks] = useState(booking?.remarks || booking?.notes || '');
  const [agreed, setAgreed] = useState(false);
  const [processing, setProcessing] = useState(false);

  const [errors, setErrors] = useState({
    name: '',
    mobile: '',
    email: '',
    address: '',
    terms: '',
    payment: '',
    bookingAmount: '',
  });

  const clearError = key => {
    setErrors(prev => ({ ...prev, [key]: '' }));
  };

  const validate = () => {
    const nextErrors = {
      name: '',
      mobile: '',
      email: '',
      address: '',
      terms: '',
      payment: '',
      bookingAmount: '',
    };

    let valid = true;

    if (!fullName.trim() || fullName.trim().length < 2) {
      nextErrors.name = 'Please enter customer name';
      valid = false;
    }

    if (!/^[6-9]\d{9}$/.test(mobile.trim())) {
      nextErrors.mobile = 'Enter valid 10-digit mobile number';
      valid = false;
    }

    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Enter valid email address';
      valid = false;
    }

    if (!address.trim() || address.trim().length < 4) {
      nextErrors.address = 'Please enter customer address';
      valid = false;
    }

    if ((screenMode === 'request' || screenMode === 'payment') && !manualBookingAmount) {
      nextErrors.bookingAmount = 'Please enter booking/payment amount manually';
      valid = false;
    }

    if (!agreed) {
      nextErrors.terms = 'Please accept terms';
      valid = false;
    }

    setErrors(nextErrors);
    return valid;
  };

  const buildCustomer = () => ({
    id: initialCustomer.id || mobile.trim() || 'CUSTOMER-LOCAL',
    name: fullName.trim(),
    phone: mobile.trim(),
    mobile: mobile.trim(),
    email: email.trim(),
    address: address.trim(),
  });


  const createRazorpayCheckoutOrder = async (customer, targetBookingId, sourceBooking = booking) => {
    const bookingIdForOrder = firstNonEmpty(
      targetBookingId,
      sourceBooking?.bookingId,
      sourceBooking?.id,
      sourceBooking?.requestId,
      sourceBooking?.reservationId,
      params.bookingId,
      params.reservationId,
      params.requestId
    );

    if (!bookingIdForOrder) {
      throw new Error('Booking id missing. Please open the payment booking again from My Payments.');
    }

    const orderResult = await createRazorpayOrder({
      bookingId: bookingIdForOrder,
      razorpayOrderId: sourceBooking?.razorpayOrderId || '',
      amount: manualBookingAmount,
      customerName: customer.name,
      customerPhone: customer.phone,
      customerEmail: customer.email,
      ventureName: project.title,
      unitNumber: unit.unitNumber || unit.no,
    });

    if (!orderResult?.ok || !orderResult.data) {
      throw new Error(orderResult?.message || 'Unable to create Razorpay order.');
    }

    const orderBookingId = firstNonEmpty(orderResult.data.bookingId, bookingIdForOrder);
    return {
      order: orderResult.data,
      bookingId: orderBookingId,
      transactionId: orderResult.data.orderId || orderResult.data.razorpayOrderId,
    };
  };

  const openInAppRazorpayCheckout = ({ customer, order, bookingId, source }) => {
    setProcessing(false);
    navigation?.navigate?.('RazorpayCheckout', {
      source,
      order,
      bookingId,
      venture: project,
      unit,
      customer,
      amount: payableAmountText,
      manualBookingAmount,
      remarks: remarks.trim(),
    });
  };

  const handleSubmitRequest = async () => {
    if (processing) return;
    if (!validate()) return;

    if (!project.id || !unit.id) {
      setErrors(prev => ({
        ...prev,
        terms: 'Venture or unit details missing. Please select unit again.',
      }));
      return;
    }

    setPaymentMethod('razorpay');
    setErrors(prev => ({ ...prev, payment: '' }));
    setProcessing(true);

    const customer = buildCustomer();
    const existingRetryBookingId = firstNonEmpty(
      booking?.bookingId,
      booking?.id,
      booking?.requestId,
      booking?.reservationId,
      localPaymentBooking?.bookingId,
      localPaymentBooking?.id
    );
    const requestId = existingRetryBookingId || `BK-${Date.now().toString().slice(-8)}`;
    const createdAt = new Date().toISOString();

    let createdBooking = existingRetryBookingId ? booking : null;

    if (!createdBooking) {
      // Step 1: reserve the unit on the backend first. If payment fails, this booking is kept
      // locally so the next retry reuses the same booking instead of creating another reservation.
      const bookingPayload = {
        id: requestId,
        bookingId: requestId,
        requestId,
        ventureId: project.id,
        unitId: unit.id,
        customer,
        customerId: customer.id,
        customerName: customer.name,
        customerPhone: customer.phone,
        customerEmail: customer.email,
        customerAddress: customer.address,
        ventureName: project.title,
        unitNumber: unit.unitNumber,
        totalPropertyValue: getTotalPropertyValue(unit, booking),
        bookingAmount: String(manualBookingAmount),
        manualAmount: String(manualBookingAmount),
        amount: String(manualBookingAmount),
        paidAmount: manualBookingAmount,
        tokenAmount: manualBookingAmount,
        tenPercentAmount: manualBookingAmount,
        paymentMode: 'Razorpay',
        paymentMethod: 'Razorpay',
        mode: 'Razorpay',
        paymentGateway: 'RAZORPAY_TEST',
        gateway: 'RAZORPAY_TEST',
        remarks: remarks.trim(),
        notes: 'Unit reserved. Waiting for customer to complete Razorpay test payment.',
        status: 'PENDING_PAYMENT',
        bookingStatus: 'PENDING_PAYMENT',
        stage: 'Awaiting Razorpay Payment',
        paymentStatus: 'NOT_STARTED',
        dateTime: createdAt,
        createdAt,
        updatedAt: createdAt,
      };

      try {
        const created = await app.requestReservation?.(bookingPayload);
        if (!created?.success) {
          throw new Error(created?.message || 'Unable to reserve this unit right now.');
        }
        createdBooking = created.booking || bookingPayload;
        setLocalPaymentBooking(createdBooking);
      } catch (error) {
        setProcessing(false);
        setErrors(prev => ({
          ...prev,
          terms: error?.message || 'Unable to reserve this unit right now. Please try again.',
        }));
        return;
      }
    }

    const newBookingId = firstNonEmpty(createdBooking?.bookingId, createdBooking?.id, createdBooking?.requestId, requestId);

    // Step 2: open the real Razorpay test checkout inside the app.
    try {
      const razorpayResult = await createRazorpayCheckoutOrder(customer, newBookingId, createdBooking);
      setLocalPaymentBooking(prev => ({ ...(prev || createdBooking || {}), razorpayOrderId: razorpayResult.transactionId }));
      openInAppRazorpayCheckout({
        customer,
        order: razorpayResult.order,
        bookingId: newBookingId,
        source: 'request',
      });
    } catch (error) {
      setProcessing(false);
      setErrors(prev => ({
        ...prev,
        payment:
          error?.message ||
          'Your unit is reserved, but Razorpay payment failed. Open My Payments to retry payment.',
      }));
    }
  };

  const handleSubmitPayment = async () => {
    if (processing) return;
    if (!validate()) return;

    const paymentBookingId = firstNonEmpty(
      booking?.bookingId,
      booking?.id,
      booking?.requestId,
      booking?.reservationId,
      params.bookingId,
      params.reservationId,
      params.requestId
    );

    if (!paymentBookingId) {
      setErrors(prev => ({
        ...prev,
        terms: 'Booking not found. Please open this from My Payments and tap Pay again.',
      }));
      return;
    }

    setProcessing(true);

    const customer = buildCustomer();
    const transactionId =
      paymentReference.trim() ||
      `${paymentMethod.toUpperCase()}${Date.now().toString().slice(-8)}`;

    if (paymentMethod === 'razorpay') {
      try {
        const razorpayResult = await createRazorpayCheckoutOrder(customer, paymentBookingId, booking);
        openInAppRazorpayCheckout({
          customer,
          order: razorpayResult.order,
          bookingId: paymentBookingId,
          source: 'payment',
        });
        return;
      } catch (error) {
        setProcessing(false);
        setErrors(prev => ({
          ...prev,
          payment: error?.message || 'Razorpay payment failed. Please try again.',
        }));
        return;
      }
    }

    if (paymentMethod === 'upi') {
      try {
        const upiUrl = buildUpiUrl({
          amount: manualBookingAmount,
          bookingId: paymentBookingId,
          customerName: customer.name,
        });

        await Linking.openURL(upiUrl);
      } catch (error) {
        setProcessing(false);
        setErrors(prev => ({
          ...prev,
          payment:
            'Unable to open UPI app. Please check UPI app installation or update merchant UPI ID.',
        }));
        return;
      }
    }

    const paymentResult = await submitManualPayment({
      bookingId: paymentBookingId,
      paymentMode: paymentMethod === 'upi' ? 'UPI' : 'Manual Reference',
      referenceNumber: transactionId,
      amount: manualBookingAmount,
      remarks: remarks.trim(),
    });

    if (!paymentResult?.ok) {
      setProcessing(false);
      setErrors(prev => ({ ...prev, payment: paymentResult?.message || 'Unable to save payment reference in MySQL.' }));
      return;
    }

    const savedPayment = paymentResult.data || {};
    setProcessing(false);
    await app.refreshFromBackend?.().catch(() => null);
    navigation?.navigate?.('PaymentSuccess', {
      resultType: 'payment_submitted',
      venture: project,
      unit,
      customer,
      paymentMethod,
      transactionId: savedPayment.transactionId || savedPayment.referenceNumber || transactionId,
      amount: formatINR(savedPayment.amount || manualBookingAmount),
      bookingId: paymentBookingId,
      paidAt: savedPayment.createdAt || new Date().toISOString(),
      statusTitle: 'Payment Submitted',
      statusSubtitle: 'Your payment reference is saved in MySQL and is waiting for Operations / Finance verification.',
    });
  };

  const handlePrimaryAction = () => {
    if (screenMode === 'payment') {
      handleSubmitPayment();
      return;
    }

    if (screenMode === 'request') {
      handleSubmitRequest();
    }
  };

  const buttonDisabled =
    processing ||
    screenMode === 'waiting' ||
    screenMode === 'submitted' ||
    screenMode === 'confirmed' ||
    screenMode === 'rejected';

  const buttonText =
    screenMode === 'payment'
      ? `Submit Payment ${payableAmountText}`
      : screenMode === 'request'
        ? `Pay ${payableAmountText} & Send Request`
        : screenMode === 'waiting'
          ? 'Waiting for Operations Approval'
          : screenMode === 'submitted'
            ? 'Payment Completed'
            : screenMode === 'confirmed'
              ? 'Booking Approved'
              : 'Reservation Rejected';

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />

      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView
          style={styles.keyboardView}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <Header navigation={navigation} />

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scrollContent}
          >
            <View style={styles.titleBlock}>
              <Text
                style={styles.pageTitle}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
              >
                {screenMode === 'payment' ? 'Payment Summary' : 'Reservation Summary'}
              </Text>
              <Text style={styles.pageSubtitle}>
                {screenMode === 'payment'
                  ? 'Complete the Razorpay test payment for this booking.'
                  : 'Select customer details and pay booking amount through Razorpay test checkout before sending to Operations Head.'}
              </Text>
            </View>

            <FlowStatusCard mode={screenMode} booking={booking} />

            <SelectedUnitCard project={project} unit={unit} meta={meta} />

            <CustomerDetailsForm
              fullName={fullName}
              mobile={mobile}
              email={email}
              address={address}
              setFullName={setFullName}
              setMobile={setMobile}
              setEmail={setEmail}
              setAddress={setAddress}
              errors={errors}
              clearError={clearError}
              disabled={screenMode !== 'request' && screenMode !== 'payment'}
            />

            <ManualBookingPaymentForm
              bookingAmount={bookingAmount}
              setBookingAmount={setBookingAmount}
              paymentReference={paymentReference}
              setPaymentReference={setPaymentReference}
              remarks={remarks}
              setRemarks={setRemarks}
              errors={errors}
              clearError={clearError}
              disabled={screenMode !== 'request' && screenMode !== 'payment'}
            />

            <PriceSummaryCard
              unit={unit}
              booking={booking}
              manualAmountText={bookingAmount}
              mode={screenMode}
            />

            <ChecklistCard mode={screenMode} />

            <PaymentMethodCard
              selected={paymentMethod}
              mode={screenMode}
              onSelect={value => {
                setPaymentMethod(value);
                clearError('payment');
              }}
              visible={screenMode === 'request' || screenMode === 'payment'}
            />

            <PaymentDetailsCard
              visible={screenMode === 'request' || screenMode === 'payment'}
              method={paymentMethod}
              amountText={payableAmountText}
              paymentReference={paymentReference}
              setPaymentReference={setPaymentReference}
              clearError={clearError}
            />

            {errors.payment ? (
              <View style={styles.errorRow}>
                <Ionicons name="alert-circle-outline" size={13} color={COLORS.danger} />
                <Text style={styles.errorText}>{errors.payment}</Text>
              </View>
            ) : null}

            {(screenMode === 'request' || screenMode === 'payment') ? (
              <>
                <TermsBox
                  agreed={agreed}
                  setAgreed={value => {
                    setAgreed(value);
                    clearError('terms');
                  }}
                  error={errors.terms}
                  mode={screenMode}
                />

                {errors.terms ? (
                  <View style={styles.errorRow}>
                    <Ionicons name="alert-circle-outline" size={13} color={COLORS.danger} />
                    <Text style={styles.errorText}>{errors.terms}</Text>
                  </View>
                ) : null}
              </>
            ) : null}

            <TouchableOpacity
              activeOpacity={0.9}
              disabled={buttonDisabled}
              style={[styles.payButton, buttonDisabled && styles.payButtonDisabled]}
              onPress={handlePrimaryAction}
            >
              {processing ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <>
                  <Text style={styles.payButtonText}>{buttonText}</Text>
                  <Ionicons name="arrow-forward" size={23} color={COLORS.white} />
                </>
              )}
            </TouchableOpacity>

            <SecurityNote mode={screenMode} />
          </ScrollView>

          <CustomerBottomNavigation navigation={navigation} activeTab="Bookings" />
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

export function PaymentSuccessScreen({ navigation, route }) {
  const app = useApp();
  const params = route?.params || {};
  const project = params.venture || {};
  const unit = params.unit || {};
  const customer = params.customer || {};
  const amount = params.amount || 'No payment collected';
  const bookingId = params.bookingId || 'AUROV-REQUEST';
  const resultType = params.resultType || 'payment_submitted';
  const transactionId = params.transactionId || '';

  const isRequest = resultType === 'reservation_request';
  const isCheckoutOpened = resultType === 'razorpay_checkout_opened';
  const isPaymentSuccess = resultType === 'payment_success' || resultType === 'paid_reservation_request';

  const title =
    params.statusTitle ||
    (isRequest ? 'Reservation Request Sent' : isCheckoutOpened ? 'Razorpay Checkout Opened' : resultType === 'paid_reservation_request' ? 'Payment Received!' : 'Payment Submitted');

  const subtitle =
    params.statusSubtitle ||
    (isRequest
      ? 'Operations Head will approve the request. Payment opens only after approval.'
      : isCheckoutOpened
        ? 'Complete payment inside the Razorpay checkout screen. After success, payment is verified automatically.'
        : isPaymentSuccess
          ? 'Your payment has been received. Please wait for Operations Head or MD to confirm your booking. You will be notified once confirmed.'
          : 'Your payment is submitted for Operations / Finance verification.');

  const goHome = () => {
    navigation?.reset?.({
      index: 0,
      routes: [{ name: 'CustomerHome' }],
    });
  };

  const goBookings = async () => {
    try {
      await app.refreshFromBackend?.();
    } catch (error) {}
    navigation?.navigate?.('CustomerPaymentBookings', {
      bookingId,
      booking: params.booking,
      source: 'booking',
      paymentJustCompleted: isPaymentSuccess,
      paymentUpdatedAt: params.paymentUpdatedAt || params.paidAt || new Date().toISOString(),
    });
  };

  const goReserveAnother = async () => {
    try {
      await app.refreshFromBackend?.();
    } catch (error) {}

    const ventureId = project.id || project.ventureId || params.ventureId || '';

    navigation?.navigate?.('LayoutSelect', {
      ventureId,
      venture: project,
      project,
      openMode: 'reserve_another',
    });
  };

  const canReserveAnother = Boolean(project.id || project.ventureId || params.ventureId);

  return (
    <View style={styles.successRoot}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />

      <SafeAreaView style={styles.successSafe}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.successContent}
        >
          <Image source={DEFAULT_LOGO} style={styles.successLogo} resizeMode="contain" />

          <View style={[styles.successCircle, (isRequest || isPaymentSuccess) && styles.waitCircle]}>
            <Ionicons
              name={isPaymentSuccess ? 'hourglass-outline' : isRequest ? 'time-outline' : 'checkmark'}
              size={58}
              color={COLORS.white}
            />
          </View>

          <Text style={styles.successTitle}>{title}</Text>

          <Text style={styles.successSubtitle}>{subtitle}</Text>

          {isPaymentSuccess ? (
            <View style={styles.waitConfirmBox}>
              <View style={styles.waitConfirmIconWrap}>
                <Ionicons name="hourglass-outline" size={26} color={COLORS.orange} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.waitConfirmTitle}>Waiting for Confirmation</Text>
                <Text style={styles.waitConfirmText}>
                  Operations Head or MD will review and approve your payment. After approval, your booking is confirmed and documents will be uploaded and available to view.
                </Text>
              </View>
            </View>
          ) : null}

          <View style={styles.successAmountCard}>
            <Text style={styles.successAmountLabel}>
              {isRequest ? 'Payment Status' : isPaymentSuccess ? 'Amount Paid (Awaiting OH/MD Confirmation)' : 'Amount Submitted'}
            </Text>

            <Text style={[styles.successAmount, (isRequest || isPaymentSuccess) && { color: COLORS.orange }]}>
              {amount}
            </Text>

            <View style={styles.successDivider} />

            <View style={styles.receiptRow}>
              <Text style={styles.receiptLabel}>
                {isRequest ? 'Request ID' : 'Booking ID'}
              </Text>
              <Text style={styles.receiptValue}>{bookingId}</Text>
            </View>

            {transactionId ? (
              <View style={styles.receiptRow}>
                <Text style={styles.receiptLabel}>Transaction ID</Text>
                <Text style={styles.receiptValue}>{transactionId}</Text>
              </View>
            ) : null}

            <View style={styles.receiptRow}>
              <Text style={styles.receiptLabel}>Project</Text>
              <Text style={styles.receiptValue} numberOfLines={1}>
                {project.title || project.name || 'Selected Venture'}
              </Text>
            </View>

            <View style={styles.receiptRow}>
              <Text style={styles.receiptLabel}>Unit</Text>
              <Text style={styles.receiptValue}>
                {unit.unitNumber || unit.no || '-'}
              </Text>
            </View>

            <View style={styles.receiptRow}>
              <Text style={styles.receiptLabel}>Customer</Text>
              <Text style={styles.receiptValue} numberOfLines={1}>
                {customer.name || 'Customer'}
              </Text>
            </View>

            <View style={styles.receiptRow}>
              <Text style={styles.receiptLabel}>Mobile</Text>
              <Text style={styles.receiptValue}>
                {customer.mobile || customer.phone || 'Not Available'}
              </Text>
            </View>

            <View style={styles.receiptRow}>
              <Text style={styles.receiptLabel}>Status</Text>
              <View style={[styles.successBadge, (isRequest || isPaymentSuccess) && styles.requestBadge]}>
                <Text style={[styles.successBadgeText, (isRequest || isPaymentSuccess) && styles.requestBadgeText]}>
                  {isRequest ? 'OPERATIONS REVIEW' : isCheckoutOpened ? 'CHECKOUT OPENED' : isPaymentSuccess ? 'WAIT FOR OH/MD CONFIRMATION' : 'VERIFICATION PENDING'}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.successNote}>
            <Ionicons name="information-circle-outline" size={20} color={COLORS.blue} />
            <Text style={styles.successNoteText}>
              {isRequest
                ? 'Operations Head will check the reservation request.'
                : isCheckoutOpened
                  ? 'When the Razorpay test payment succeeds, return to My Payments.'
                  : isPaymentSuccess
                    ? 'Your payment is saved and visible to Operations Head. Once OH or MD approves, your booking status updates to Confirmed and documents become available. Check "My Payments" for live status.'
                    : 'Operations Head will verify your payment. After verification, this unit will be marked as booked.'}
            </Text>
          </View>

          {canReserveAnother ? (
            <TouchableOpacity
              activeOpacity={0.9}
              style={styles.reserveAnotherButton}
              onPress={goReserveAnother}
            >
              <Ionicons name="add-circle-outline" size={22} color={COLORS.white} />
              <Text style={styles.reserveAnotherButtonText}>Reserve Another Unit in Same Venture</Text>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity activeOpacity={0.9} style={styles.homeButton} onPress={goHome}>
            <Ionicons name="home-outline" size={22} color={COLORS.white} />
            <Text style={styles.homeButtonText}>Back to Home</Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.bookingButton}
            onPress={goBookings}
          >
            <Ionicons name="calendar-outline" size={21} color={COLORS.navy} />
            <Text style={styles.bookingButtonText}>View My Payments</Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  razorpayRoot: {
    flex: 1,
    backgroundColor: 'rgba(3, 11, 32, 0.58)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  razorpayPhoneFrame: {
    width: '100%',
    maxWidth: 420,
    height: '92%',
    maxHeight: 720,
    backgroundColor: COLORS.white,
    borderRadius: 18,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOpacity: 0.18,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 12 },
      },
      android: { elevation: 10 },
      default: { boxShadow: '0 18px 40px rgba(0,0,0,0.22)' },
    }),
  },
  razorpayTopBar: {
    backgroundColor: '#2F5BEA',
    minHeight: 84,
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'ios' ? 22 : 16,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  razorpayBackBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  razorpayMerchantBlock: {
    flex: 1,
  },
  razorpayMerchantTitle: {
    color: COLORS.white,
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: -0.2,
  },
  trustedRow: {
    marginTop: 3,
    flexDirection: 'row',
    alignItems: 'center',
  },
  trustedText: {
    marginLeft: 4,
    color: '#DDE8FF',
    fontSize: 11,
    fontWeight: '800',
  },
  razorpayUserCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  razorpayContent: {
    flex: 1,
    paddingHorizontal: 18,
    paddingTop: 22,
    paddingBottom: 10,
    backgroundColor: COLORS.white,
  },
  razorpayTitle: {
    fontSize: 21,
    fontWeight: '900',
    color: COLORS.text,
    marginBottom: 26,
  },
  razorpaySectionText: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.muted,
    marginBottom: 10,
  },
  paymentOptionsCard: {
    borderWidth: 1,
    borderColor: '#E1E6EF',
    borderRadius: 14,
    backgroundColor: COLORS.white,
    overflow: 'hidden',
  },
  gatewayOptionRow: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    backgroundColor: COLORS.white,
  },
  gatewayOptionRowActive: {
    backgroundColor: '#F9FBFF',
  },
  gatewayOptionTitle: {
    marginLeft: 12,
    fontSize: 15,
    fontWeight: '900',
    color: COLORS.text,
  },
  gatewayBadgeRow: {
    flex: 1,
    marginLeft: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  gatewayBadge: {
    paddingHorizontal: 5,
    paddingVertical: 3,
    marginRight: 4,
    borderRadius: 10,
    backgroundColor: '#F1F5FF',
  },
  gatewayBadgeText: {
    fontSize: 8,
    color: COLORS.blue,
    fontWeight: '900',
  },
  gatewayDivider: {
    height: 1,
    backgroundColor: '#EFF2F7',
  },
  gatewaySubOptions: {
    backgroundColor: '#F7F9FD',
    paddingHorizontal: 10,
    paddingBottom: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  gatewaySubOption: {
    width: '48%',
    minHeight: 44,
    marginTop: 10,
    marginRight: '2%',
    backgroundColor: COLORS.white,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5EAF3',
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  gatewaySubOptionText: {
    flex: 1,
    marginRight: 6,
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.text,
  },
  razorpayBookingInfo: {
    marginTop: 14,
    backgroundColor: '#F6F9FF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E1EAFB',
    padding: 12,
  },
  razorpayInfoLabel: {
    fontSize: 11,
    color: COLORS.muted,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  razorpayInfoValue: {
    marginTop: 4,
    fontSize: 13,
    color: COLORS.text,
    fontWeight: '900',
  },
  razorpayInfoCustomer: {
    marginTop: 3,
    fontSize: 12,
    color: COLORS.muted,
    fontWeight: '700',
  },
  checkoutMessageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.softBlue,
    borderRadius: 10,
    padding: 10,
    marginTop: 12,
  },
  checkoutMessageText: {
    flex: 1,
    marginLeft: 7,
    color: COLORS.blue,
    fontSize: 12,
    fontWeight: '800',
  },
  razorpayBottomBar: {
    minHeight: 118,
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: '#EEF2F8',
    paddingHorizontal: 18,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  feeTextBlock: {
    flex: 1,
    paddingRight: 12,
  },
  feeTitle: {
    fontSize: 13,
    color: COLORS.text,
    fontWeight: '900',
  },
  feeSubtitle: {
    marginTop: 5,
    fontSize: 11,
    lineHeight: 15,
    color: COLORS.muted,
    fontWeight: '700',
  },
  feeAmount: {
    marginTop: 10,
    fontSize: 18,
    color: COLORS.text,
    fontWeight: '900',
  },
  feeGreen: {
    color: COLORS.green,
    fontSize: 11,
    fontWeight: '900',
  },
  viewDetailsText: {
    marginTop: 2,
    fontSize: 11,
    color: COLORS.muted,
    fontWeight: '800',
  },
  razorpayContinueBtn: {
    minWidth: 160,
    height: 54,
    borderRadius: 9,
    backgroundColor: '#060615',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  razorpayContinueText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '900',
  },
  feeOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'flex-end',
  },
  feeDimArea: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.58)',
  },
  feeSheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: Platform.OS === 'ios' ? 28 : 20,
  },
  feeSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  feeSheetTitle: {
    fontSize: 18,
    color: COLORS.text,
    fontWeight: '900',
  },
  feeLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  feeLineLabel: {
    fontSize: 14,
    color: COLORS.text,
    fontWeight: '700',
  },
  feeLineValue: {
    fontSize: 14,
    color: COLORS.text,
    fontWeight: '800',
  },
  feeTotalLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 18,
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: '#EEF2F8',
  },
  feeTotalLabel: {
    fontSize: 15,
    color: COLORS.text,
    fontWeight: '900',
  },
  feeTotalValue: {
    fontSize: 18,
    color: COLORS.text,
    fontWeight: '900',
  },
  feePayButton: {
    minHeight: 54,
    borderRadius: 9,
    backgroundColor: '#060615',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  feePayButtonText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '900',
    marginLeft: 8,
  },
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
  header: {
    height: isSmall ? 54 : 60,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.white,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: isTiny ? 130 : 156,
    height: 42,
  },
  profileCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.navy,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#E7EEF9',
  },
  scrollContent: {
    paddingHorizontal: isTiny ? 12 : 16,
    paddingBottom: Platform.OS === 'ios' ? 104 : 92,
  },
  titleBlock: {
    marginTop: 2,
    marginBottom: 12,
  },
  pageTitle: {
    color: COLORS.darkNavy,
    fontSize: isTiny ? 21 : isSmall ? 23 : 25,
    fontWeight: '900',
    lineHeight: 30,
  },
  pageSubtitle: {
    marginTop: 2,
    color: COLORS.muted,
    fontSize: isTiny ? 11.5 : 13,
    fontWeight: '700',
  },
  flowCard: {
    borderRadius: 16,
    padding: 12,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  flowIconBox: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
    backgroundColor: COLORS.white,
  },
  flowTitle: {
    fontSize: 14,
    fontWeight: '900',
  },
  flowText: {
    marginTop: 3,
    color: COLORS.text,
    fontSize: 11.5,
    lineHeight: 16,
    fontWeight: '700',
  },
  selectedCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderBlue,
    backgroundColor: COLORS.white,
    padding: 12,
    marginBottom: 12,
  },
  cardTitle: {
    color: COLORS.darkNavy,
    fontSize: isTiny ? 15 : 17,
    fontWeight: '900',
    marginBottom: 10,
  },
  helperText: {
    color: COLORS.muted,
    fontSize: 12.2,
    fontWeight: '700',
    lineHeight: 18,
    marginTop: -4,
    marginBottom: 10,
  },
  unitMainRow: {
    flexDirection: isSmall ? 'column' : 'row',
  },
  unitImage: {
    width: isSmall ? '100%' : 136,
    height: isSmall ? 118 : 94,
    borderRadius: 10,
    backgroundColor: '#E8EEF7',
  },
  unitInfo: {
    flex: 1,
    marginLeft: isSmall ? 0 : 12,
    marginTop: isSmall ? 10 : 0,
    justifyContent: 'center',
  },
  projectName: {
    color: COLORS.navy,
    fontSize: isTiny ? 16 : 18,
    fontWeight: '900',
  },
  badgeRow: {
    marginTop: 9,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  greenBadge: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#F2FFF4',
    borderWidth: 1,
    borderColor: '#BDEBC7',
    marginRight: 10,
    marginBottom: 4,
  },
  greenBadgeText: {
    color: COLORS.green,
    fontSize: 12,
    fontWeight: '900',
  },
  plotNoText: {
    color: COLORS.navy,
    fontSize: 13,
    fontWeight: '900',
    marginBottom: 4,
  },
  specRow: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  specItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  specText: {
    marginLeft: 6,
    color: COLORS.text,
    fontSize: 12.5,
    fontWeight: '700',
  },
  verticalLine: {
    width: 1,
    height: 22,
    backgroundColor: COLORS.border,
    marginHorizontal: 13,
  },
  detailsCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderBlue,
    backgroundColor: COLORS.white,
    padding: 12,
    marginBottom: 12,
  },
  inputWrapper: {
    marginBottom: 10,
  },
  inputBox: {
    minHeight: 58,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  textAreaBox: {
    minHeight: 82,
    alignItems: 'flex-start',
    paddingTop: 11,
  },
  inputError: {
    borderColor: COLORS.danger,
  },
  inputIconBox: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: COLORS.softBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 9,
  },
  inputContent: {
    flex: 1,
  },
  inputLabel: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '800',
    marginBottom: 3,
  },
  textInput: {
    color: COLORS.text,
    fontSize: 13.5,
    fontWeight: '800',
    paddingVertical: 0,
    paddingHorizontal: 0,
  },
  disabledInput: {
    color: COLORS.muted,
  },
  textArea: {
    minHeight: 48,
    textAlignVertical: 'top',
    paddingTop: 0,
  },
  errorRow: {
    marginTop: 4,
    marginLeft: 4,
    flexDirection: 'row',
    alignItems: 'center',
  },
  errorText: {
    marginLeft: 4,
    color: COLORS.danger,
    fontSize: 11,
    fontWeight: '800',
  },
  priceCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderBlue,
    backgroundColor: COLORS.white,
    padding: 12,
    marginBottom: 12,
  },
  priceTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tenBadge: {
    minWidth: 42,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.lightGreen,
    borderWidth: 1,
    borderColor: '#BDEBC7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  tenBadgeText: {
    color: COLORS.green,
    fontSize: 13,
    fontWeight: '900',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  priceLabel: {
    color: COLORS.text,
    fontSize: isTiny ? 11.5 : 12.5,
    fontWeight: '700',
    maxWidth: isTiny ? 130 : 180,
  },
  priceLabelStrong: {
    color: COLORS.darkNavy,
    fontWeight: '900',
  },
  dots: {
    flex: 1,
    borderBottomWidth: 1,
    borderStyle: 'dotted',
    borderColor: '#B9C5D6',
    marginHorizontal: 8,
    marginTop: 8,
  },
  priceValue: {
    color: COLORS.text,
    fontSize: isTiny ? 12 : 13,
    fontWeight: '800',
  },
  priceValueStrong: {
    color: COLORS.darkNavy,
    fontWeight: '900',
  },
  solidDivider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 4,
  },
  blueDottedLine: {
    borderBottomWidth: 1.5,
    borderStyle: 'dotted',
    borderColor: COLORS.blue,
    marginVertical: 3,
  },
  totalRow: {
    marginTop: 6,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalText: {
    flex: 1,
    color: COLORS.darkNavy,
    fontSize: isTiny ? 15.5 : 17,
    fontWeight: '900',
  },
  totalAmount: {
    color: COLORS.green,
    fontSize: isTiny ? 15 : 20,
    fontWeight: '900',
    textAlign: 'right',
  },
  checkCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderBlue,
    backgroundColor: COLORS.white,
    padding: 12,
    marginBottom: 12,
  },
  checkGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  checkItem: {
    width: isSmall ? '100%' : '50%',
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 9,
    paddingRight: 8,
  },
  checkIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#BDEBC7',
    backgroundColor: '#F2FFF4',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  checkText: {
    flex: 1,
    color: COLORS.text,
    fontSize: 12.2,
    fontWeight: '700',
    lineHeight: 17,
  },
  paymentCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderBlue,
    backgroundColor: COLORS.white,
    padding: 12,
    marginBottom: 12,
  },
  paymentRow: {
    flexDirection: isSmall ? 'column' : 'row',
  },
  paymentOption: {
    flex: 1,
    minHeight: isSmall ? 86 : 106,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    padding: 10,
    marginBottom: isSmall ? 10 : 0,
  },
  paymentOptionGap: {
    marginRight: 10,
  },
  paymentOptionActive: {
    borderColor: COLORS.green,
    backgroundColor: '#F6FFF8',
  },
  paymentTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  paymentIconBox: {
    width: 36,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.softBlue,
  },
  paymentIconBoxActive: {
    backgroundColor: COLORS.green,
  },
  paymentTitle: {
    marginTop: 7,
    color: COLORS.darkNavy,
    fontSize: 13,
    fontWeight: '900',
  },
  paymentSubtitle: {
    marginTop: 3,
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '700',
    lineHeight: 15,
  },
  radioOuter: {
    width: 21,
    height: 21,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#7C8798',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterActive: {
    borderColor: COLORS.blue,
  },
  radioInner: {
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: COLORS.green,
  },
  realPaymentCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderBlue,
    backgroundColor: COLORS.white,
    padding: 12,
    marginBottom: 12,
  },
  realPaymentTop: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  realPaymentIcon: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: COLORS.softBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  realPaymentTitle: {
    color: COLORS.darkNavy,
    fontSize: 15,
    fontWeight: '900',
  },
  realPaymentSub: {
    marginTop: 3,
    color: COLORS.muted,
    fontSize: 11.7,
    fontWeight: '700',
  },
  upiBox: {
    borderRadius: 13,
    backgroundColor: '#F8FBFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 10,
    marginBottom: 8,
  },
  infoMiniRow: {
    minHeight: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  infoMiniLabel: {
    color: COLORS.muted,
    fontSize: 11.5,
    fontWeight: '800',
  },
  infoMiniValue: {
    color: COLORS.darkNavy,
    fontSize: 12,
    fontWeight: '900',
    maxWidth: '58%',
    textAlign: 'right',
  },
  realPaymentNote: {
    borderRadius: 12,
    backgroundColor: COLORS.softBlue,
    borderWidth: 1,
    borderColor: COLORS.borderBlue,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  realPaymentNoteText: {
    flex: 1,
    marginLeft: 7,
    color: COLORS.text,
    fontSize: 11.5,
    fontWeight: '700',
    lineHeight: 16,
  },
  termsWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  checkBox: {
    width: 29,
    height: 29,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: COLORS.blue,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    backgroundColor: COLORS.white,
  },
  checkBoxActive: {
    backgroundColor: COLORS.blue,
  },
  checkBoxError: {
    borderColor: COLORS.danger,
  },
  termsText: {
    flex: 1,
    color: COLORS.text,
    fontSize: 12.5,
    fontWeight: '700',
    lineHeight: 18,
  },
  linkText: {
    color: COLORS.blue,
    fontWeight: '900',
  },
  payButton: {
    minHeight: 54,
    borderRadius: 14,
    backgroundColor: COLORS.navy,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    marginBottom: 10,
    paddingHorizontal: 14,
    elevation: 4,
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.24,
    shadowOffset: { width: 0, height: 5 },
    shadowRadius: 12,
  },
  payButtonDisabled: {
    opacity: 0.65,
  },
  payButtonText: {
    color: COLORS.white,
    fontSize: isTiny ? 13.5 : 15,
    fontWeight: '900',
    marginRight: 10,
    textAlign: 'center',
  },
  securityNote: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#CBEAD1',
    backgroundColor: '#F4FFF6',
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  securityIconBox: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  securityText: {
    flex: 1,
    color: COLORS.text,
    fontSize: 12.2,
    fontWeight: '700',
    lineHeight: 18,
  },
  securityGreen: {
    color: COLORS.green,
    fontWeight: '900',
  },
  successRoot: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  successSafe: {
    flex: 1,
    backgroundColor: COLORS.white,
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight || 0 : 0,
  },
  successContent: {
    flexGrow: 1,
    paddingHorizontal: isTiny ? 16 : 22,
    paddingTop: 26,
    paddingBottom: 28,
    alignItems: 'center',
  },
  successLogo: {
    width: isTiny ? 150 : 175,
    height: 52,
    marginBottom: 24,
  },
  successCircle: {
    width: isTiny ? 102 : 112,
    height: isTiny ? 102 : 112,
    borderRadius: isTiny ? 51 : 56,
    backgroundColor: COLORS.green,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 7,
    shadowColor: COLORS.green,
    shadowOpacity: 0.25,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 14,
  },
  requestCircle: {
    backgroundColor: COLORS.orange,
  },
  waitCircle: {
    backgroundColor: COLORS.orange,
    shadowColor: COLORS.orange,
  },
  waitConfirmBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FFF7ED',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#F6B84E',
    padding: 14,
    marginTop: 18,
    marginBottom: 4,
    gap: 12,
  },
  waitConfirmIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFE8C0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  waitConfirmTitle: {
    color: '#B45309',
    fontSize: 15,
    fontWeight: '900',
    marginBottom: 4,
  },
  waitConfirmText: {
    color: '#92400E',
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 19,
  },
  successTitle: {
    marginTop: 22,
    color: COLORS.darkNavy,
    fontSize: isTiny ? 23 : 27,
    fontWeight: '900',
    textAlign: 'center',
  },
  successSubtitle: {
    marginTop: 8,
    color: COLORS.muted,
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 20,
  },
  successAmountCard: {
    width: '100%',
    marginTop: 24,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.borderBlue,
    backgroundColor: COLORS.white,
    padding: 16,
  },
  successAmountLabel: {
    color: COLORS.muted,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  successAmount: {
    marginTop: 6,
    color: COLORS.green,
    fontSize: isTiny ? 25 : 30,
    fontWeight: '900',
    textAlign: 'center',
  },
  successDivider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 16,
  },
  receiptRow: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  receiptLabel: {
    color: COLORS.muted,
    fontSize: 12.5,
    fontWeight: '700',
  },
  receiptValue: {
    maxWidth: '58%',
    color: COLORS.darkNavy,
    fontSize: 13,
    fontWeight: '900',
    textAlign: 'right',
  },
  successBadge: {
    borderRadius: 10,
    backgroundColor: COLORS.lightGreen,
    borderWidth: 1,
    borderColor: '#BDEBC7',
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  successBadgeText: {
    color: COLORS.green,
    fontSize: 11,
    fontWeight: '900',
  },
  requestBadge: {
    backgroundColor: COLORS.orangeSoft,
    borderColor: '#F6B35F',
  },
  requestBadgeText: {
    color: COLORS.orange,
  },
  successNote: {
    width: '100%',
    marginTop: 14,
    borderRadius: 14,
    backgroundColor: COLORS.softBlue,
    borderWidth: 1,
    borderColor: COLORS.borderBlue,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  successNoteText: {
    flex: 1,
    marginLeft: 8,
    color: COLORS.text,
    fontSize: 12.5,
    fontWeight: '700',
    lineHeight: 18,
  },
  reserveAnotherButton: {
    width: '100%',
    minHeight: 55,
    borderRadius: 15,
    backgroundColor: COLORS.green,
    marginTop: 22,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reserveAnotherButtonText: {
    flexShrink: 1,
    marginLeft: 9,
    color: COLORS.white,
    fontSize: 15.5,
    fontWeight: '900',
    textAlign: 'center',
  },
  homeButton: {
    width: '100%',
    height: 55,
    borderRadius: 15,
    backgroundColor: COLORS.navy,
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  homeButtonText: {
    marginLeft: 9,
    color: COLORS.white,
    fontSize: 17,
    fontWeight: '900',
  },
  bookingButton: {
    width: '100%',
    height: 54,
    borderRadius: 15,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.borderBlue,
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookingButtonText: {
    marginLeft: 9,
    color: COLORS.navy,
    fontSize: 16,
    fontWeight: '900',
  },
});