

// import React, { useMemo, useState } from 'react';
// import {
//   View,
//   Text,
//   StyleSheet,
//   Image,
//   ScrollView,
//   TouchableOpacity,
//   StatusBar,
//   SafeAreaView,
//   Platform,
//   Dimensions,
//   TextInput,
// } from 'react-native';
// import { Ionicons } from '@expo/vector-icons';
// import CustomerBottomNavigation from '../../navigation/CustomerBottomNavigation';
// import { useApp } from '../../context/AppContext';

// const { width } = Dimensions.get('window');

// const HOME_LOGO = require('../../assets/images/homelogo.png');

// const isTiny = width <= 330;
// const isSmall = width <= 360;

// const H_PADDING = isTiny ? 12 : 14;
// const BOTTOM_NAV_HEIGHT = Platform.OS === 'ios' ? 92 : 82;

// const FALLBACK_IMAGE =
//   '';

// const COLORS = {
//   navy: '#07337F',
//   darkNavy: '#061E54',
//   white: '#FFFFFF',
//   card: '#FFFFFF',
//   border: '#E4EAF3',
//   text: '#101A31',
//   muted: '#5F6876',
//   green: '#159620',
//   teal: '#07839C',
//   blue: '#0B57C2',
//   orange: '#D98200',
//   red: '#D93025',
//   shadow: '#0A2E68',
// };

// const filters = [
//   { label: 'All', value: 'All' },
//   { label: 'Farm Plots', value: 'Farm Plots' },
//   { label: 'Villas', value: 'Villas' },
//   { label: 'Flats', value: 'Flats' },
// ];

// const defaultHighlights = [
//   'Gated Community',
//   'Avenue Plantation',
//   'Underground Electricity',
//   '24/7 Security',
//   'Water Connection',
//   'Clubhouse & Amenities',
// ];

// function getCustomerId(app) {
//   return (
//     app?.auth?.user?.id ||
//     app?.profiles?.customer?.id ||
//     app?.profiles?.customer?.phone ||
//     'CUSTOMER-LOCAL'
//   );
// }

// function getVentureTitle(venture) {
//   return venture?.title || venture?.name || 'Untitled Venture';
// }

// function getVentureImage(venture) {
//   return (
//     venture?.images?.[0] ||
//     venture?.image ||
//     venture?.layoutImage ||
//     FALLBACK_IMAGE
//   );
// }

// function getVentureCategory(venture) {
//   if (venture?.category) return venture.category;

//   const type = `${venture?.type || ''}`.toLowerCase();

//   if (type.includes('flat') || type.includes('apartment')) return 'Flats';
//   if (type.includes('villa')) return 'Villas';

//   return 'Farm Plots';
// }

// function getVentureStatus(venture) {
//   if (venture?.status && venture.status !== 'Active') return venture.status;
//   if ((venture?.available || 0) > 0) return 'READY';
//   if ((venture?.pending || 0) > 0 || (venture?.reserved || 0) > 0) return 'LIMITED';
//   if ((venture?.booked || 0) > 0) return 'BOOKED';
//   return 'NO UNITS';
// }

// function getStatusVisual(status) {
//   const value = `${status || ''}`.toLowerCase();

//   if (value.includes('ready') || value.includes('active') || value.includes('available')) {
//     return {
//       color: COLORS.green,
//       bg: '#E8F8E9',
//       badge: COLORS.green,
//     };
//   }

//   if (value.includes('booked') || value.includes('sold')) {
//     return {
//       color: COLORS.red,
//       bg: '#FFF1F1',
//       badge: COLORS.red,
//     };
//   }

//   if (value.includes('launch') || value.includes('limited') || value.includes('pending')) {
//     return {
//       color: COLORS.orange,
//       bg: '#FFF4DE',
//       badge: COLORS.orange,
//     };
//   }

//   return {
//     color: COLORS.blue,
//     bg: '#EAF2FF',
//     badge: COLORS.navy,
//   };
// }

// function getCategoryBadgeColor(category) {
//   if (category === 'Farm Plots') return COLORS.green;
//   if (category === 'Villas') return COLORS.teal;
//   if (category === 'Flats') return COLORS.navy;
//   return COLORS.blue;
// }

// function getDisplayPrice(venture) {
//   if (venture?.price) return venture.price;

//   const firstUnit = venture?.units?.find(unit => unit?.price || unit?.totalPropertyValue);

//   return firstUnit?.price || firstUnit?.totalPropertyValue || 'Price on request';
// }

// function getUnitCountText(venture) {
//   const category = getVentureCategory(venture);
//   const count = venture?.totalUnits || venture?.units?.length || 0;

//   if (category === 'Flats') return `${count} Units`;
//   if (category === 'Villas') return `${count} Villas`;

//   return `${count} Plots`;
// }

// function getVentureForRoute(venture) {
//   return {
//     ...venture,
//     title: getVentureTitle(venture),
//     category: getVentureCategory(venture),
//     image: getVentureImage(venture),
//     price: getDisplayPrice(venture),
//     status: getVentureStatus(venture),
//   };
// }

// function getHighlightLabel(item) {
//   if (typeof item === 'string') return item;
//   return item?.label || item?.title || item?.name || '';
// }

// export default function ExploreVenturesScreen({ navigation, route }) {
//   const app = useApp();
//   const customerId = getCustomerId(app);

//   const initialCategory = route?.params?.selectedCategory || 'All';

//   const [activeFilter, setActiveFilter] = useState(
//     filters.some(item => item.value === initialCategory) ? initialCategory : 'All'
//   );
//   const [searchText, setSearchText] = useState('');
//   const [toast, setToast] = useState('');

//   const ventures = useMemo(() => {
//     return (app.customerVentures || app.ventures || [])
//       .filter(item => item?.status !== 'Inactive')
//       .map(getVentureForRoute);
//   }, [app.customerVentures, app.ventures]);

//   const filteredVentures = useMemo(() => {
//     const keyword = searchText.trim().toLowerCase();

//     return ventures.filter(item => {
//       const category = getVentureCategory(item);

//       const categoryMatch = activeFilter === 'All' || category === activeFilter;

//       const searchMatch =
//         !keyword ||
//         getVentureTitle(item).toLowerCase().includes(keyword) ||
//         `${item.location || ''}`.toLowerCase().includes(keyword) ||
//         category.toLowerCase().includes(keyword) ||
//         `${item.description || ''}`.toLowerCase().includes(keyword);

//       return categoryMatch && searchMatch;
//     });
//   }, [ventures, activeFilter, searchText]);

//   const wishlistItems = app.wishlist || [];

//   const showToast = message => {
//     setToast(message);
//     setTimeout(() => setToast(''), 1600);
//   };

//   const navigateTo = (screenName, params = {}) => {
//     navigation?.navigate?.(screenName, params);
//   };

//   const openVenture = item => {
//     navigateTo('VentureDetails', {
//       ventureId: item.id,
//       venture: item,
//     });
//   };

//   const isVentureSaved = ventureId => {
//     return wishlistItems.some(
//       item => item.customerId === customerId && item.ventureId === ventureId
//     );
//   };

//   const toggleVentureWishlist = async venture => {
//     const firstUnit =
//       venture?.units?.find(unit => unit.status === 'Available') ||
//       venture?.units?.[0];

//     if (!firstUnit) {
//       showToast('No units added for this venture yet');
//       return;
//     }

//     app.toggleWishlist?.({
//       ventureId: venture.id,
//       unitId: firstUnit.id,
//       customerId,
//     });
//   };

//   const renderEmptyState = () => (
//     <View style={styles.emptyBox}>
//       <View style={styles.emptyIcon}>
//         <Ionicons name="business-outline" size={34} color={COLORS.teal} />
//       </View>

//       <Text style={styles.emptyTitle}>No ventures available</Text>
//       <Text style={styles.emptyText}>
//         Operations Head has not added any active ventures yet. Once Operations creates ventures with
//         layout, images and units, they will appear here automatically.
//       </Text>

//       <TouchableOpacity
//         activeOpacity={0.85}
//         style={styles.emptyButton}
//         onPress={() => {
//           setSearchText('');
//           setActiveFilter('All');
//         }}
//       >
//         <Text style={styles.emptyButtonText}>Refresh View</Text>
//       </TouchableOpacity>
//     </View>
//   );

//   return (
//     <View style={styles.root}>
//       <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />

//       <SafeAreaView style={styles.safe}>
//         <ScrollView
//           showsVerticalScrollIndicator={false}
//           contentContainerStyle={styles.exploreScrollContent}
//         >
//           <View style={styles.exploreHeader}>
//             <Image source={HOME_LOGO} style={styles.exploreLogo} resizeMode="contain" />

//             <TouchableOpacity
//               activeOpacity={0.85}
//               style={styles.profileCircle}
//               onPress={() => navigateTo('CustomerProfile')}
//             >
//               <Ionicons name="person" size={21} color={COLORS.navy} />
//             </TouchableOpacity>
//           </View>

//           <View style={styles.exploreTitleBox}>
//             <Text style={styles.exploreTitle}>Explore Ventures</Text>
//             <Text style={styles.exploreSub}>
//               Browse admin uploaded farm plots, villas and flats
//             </Text>
//           </View>

//           <View style={styles.searchBox}>
//             <View style={styles.searchLeft}>
//               <Ionicons name="search-outline" size={20} color="#17213A" />

//               <TextInput
//                 value={searchText}
//                 onChangeText={setSearchText}
//                 placeholder="Search ventures, locations or keywords"
//                 placeholderTextColor="#687286"
//                 style={styles.searchInput}
//                 returnKeyType="search"
//               />
//             </View>

//             {searchText.length > 0 ? (
//               <TouchableOpacity
//                 activeOpacity={0.85}
//                 style={styles.clearButton}
//                 onPress={() => setSearchText('')}
//               >
//                 <Ionicons name="close-circle" size={20} color={COLORS.muted} />
//               </TouchableOpacity>
//             ) : null}

//             <TouchableOpacity activeOpacity={0.85} style={styles.filterIconButton}>
//               <Ionicons name="options-outline" size={22} color={COLORS.navy} />
//             </TouchableOpacity>
//           </View>

//           <View style={styles.filterRow}>
//             {filters.map(item => {
//               const active = activeFilter === item.value;

//               return (
//                 <TouchableOpacity
//                   key={item.value}
//                   activeOpacity={0.88}
//                   style={[styles.filterChip, active && styles.filterChipActive]}
//                   onPress={() => setActiveFilter(item.value)}
//                 >
//                   <Text
//                     style={[styles.filterText, active && styles.filterTextActive]}
//                     numberOfLines={1}
//                   >
//                     {item.label}
//                   </Text>
//                 </TouchableOpacity>
//               );
//             })}
//           </View>

//           <View style={styles.sortRow}>
//             <TouchableOpacity activeOpacity={0.88} style={styles.sortButton}>
//               <Text style={styles.sortText}>Latest</Text>
//               <Ionicons name="chevron-down" size={15} color={COLORS.darkNavy} />
//             </TouchableOpacity>
//           </View>

//           {toast ? (
//             <View style={styles.toast}>
//               <Text style={styles.toastText}>{toast}</Text>
//             </View>
//           ) : null}

//           <View style={styles.listBox}>
//             {filteredVentures.length === 0 ? (
//               renderEmptyState()
//             ) : (
//               filteredVentures.map(item => {
//                 const category = getVentureCategory(item);
//                 const status = getVentureStatus(item);
//                 const visual = getStatusVisual(status);
//                 const isSaved = isVentureSaved(item.id);

//                 return (
//                   <TouchableOpacity
//                     key={item.id}
//                     activeOpacity={0.94}
//                     style={styles.ventureCard}
//                     onPress={() => openVenture(item)}
//                   >
//                     <Image
//                       source={{ uri: getVentureImage(item) }}
//                       style={styles.cardImage}
//                       resizeMode="cover"
//                     />

//                     <View style={styles.cardInfo}>
//                       <View style={styles.cardTopRow}>
//                         <View
//                           style={[
//                             styles.categoryBadge,
//                             { backgroundColor: getCategoryBadgeColor(category) },
//                           ]}
//                         >
//                           <Text style={styles.categoryBadgeText} numberOfLines={1}>
//                             {category.toUpperCase()}
//                           </Text>
//                         </View>

//                         <View
//                           style={[
//                             styles.smallStatusBadge,
//                             { backgroundColor: visual.bg },
//                           ]}
//                         >
//                           <Text
//                             style={[
//                               styles.smallStatusText,
//                               { color: visual.color },
//                             ]}
//                             numberOfLines={1}
//                           >
//                             {status}
//                           </Text>
//                         </View>

//                         <TouchableOpacity
//                           activeOpacity={0.85}
//                           style={styles.heartButton}
//                           onPress={event => {
//                             event.stopPropagation?.();
//                             toggleVentureWishlist(item);
//                           }}
//                         >
//                           <Ionicons
//                             name={isSaved ? 'heart' : 'heart-outline'}
//                             size={19}
//                             color={isSaved ? COLORS.red : COLORS.navy}
//                           />
//                         </TouchableOpacity>
//                       </View>

//                       <Text style={styles.ventureTitle} numberOfLines={1}>
//                         {getVentureTitle(item)}
//                       </Text>

//                       <View style={styles.locationRow}>
//                         <Ionicons
//                           name="location-outline"
//                           size={12}
//                           color="#4C5667"
//                         />
//                         <Text style={styles.locationText} numberOfLines={1}>
//                           {item.location || 'Location not added'}
//                         </Text>
//                       </View>

//                       <Text style={styles.descriptionText} numberOfLines={2}>
//                         {item.description || 'Project details will be updated by admin.'}
//                       </Text>

//                       <View style={styles.unitInfoRow}>
//                         <Text style={styles.unitInfoText}>{getUnitCountText(item)}</Text>
//                         <Text style={styles.unitInfoDot}>•</Text>
//                         <Text style={styles.unitInfoText}>
//                           {item.available || 0} Available
//                         </Text>
//                       </View>

//                       <View style={styles.cardBottom}>
//                         <Text style={styles.priceText}>{getDisplayPrice(item)}</Text>

//                         <View style={styles.reraBadge}>
//                           <Text style={styles.reraText}>
//                             {item.rera && item.rera !== 'Not Added'
//                               ? 'RERA\nAPPROVED'
//                               : 'RERA\nPENDING'}
//                           </Text>
//                         </View>
//                       </View>
//                     </View>
//                   </TouchableOpacity>
//                 );
//               })
//             )}
//           </View>
//         </ScrollView>
//       </SafeAreaView>

//       <CustomerBottomNavigation navigation={navigation} activeTab="Ventures" />
//     </View>
//   );
// }

// export function VentureDetailsScreen({ navigation, route }) {
//   const app = useApp();
//   const customerId = getCustomerId(app);

//   const routeVenture = route?.params?.venture;
//   const routeVentureId = route?.params?.ventureId || routeVenture?.id;

//   const ventureFromContext = app.getVentureById?.(routeVentureId);
//   const venture = getVentureForRoute(ventureFromContext || routeVenture || {});
//   const units = app.getUnitsByVenture?.(venture.id) || venture.units || [];

//   const [imageIndex, setImageIndex] = useState(0);
//   const [toast, setToast] = useState('');

//   const images = useMemo(() => {
//     const gallery = [
//       ...(venture?.images || []),
//       venture?.layoutImage,
//       getVentureImage(venture),
//     ].filter(Boolean);

//     return [...new Set(gallery)];
//   }, [venture]);

//   const displayImage = images[imageIndex] || FALLBACK_IMAGE;

//   const status = getVentureStatus(venture);
//   const visual = getStatusVisual(status);
//   const category = getVentureCategory(venture);

//   const highlights = useMemo(() => {
//     const list = [
//       ...(venture?.highlights || []),
//       ...(venture?.amenities || []),
//     ]
//       .map(getHighlightLabel)
//       .filter(Boolean);

//     return list.length ? list : defaultHighlights;
//   }, [venture]);

//   const isSaved = (app.wishlist || []).some(
//     item => item.customerId === customerId && item.ventureId === venture.id
//   );

//   const showToast = message => {
//     setToast(message);
//     setTimeout(() => setToast(''), 1600);
//   };

//   const goBack = () => {
//     navigation?.goBack?.();
//   };

//   const toggleVentureWishlist = async () => {
//     const firstUnit =
//       units.find(unit => unit.status === 'Available') ||
//       units[0];

//     if (!firstUnit) {
//       showToast('No units added for this venture yet');
//       return;
//     }

//     app.toggleWishlist?.({
//       ventureId: venture.id,
//       unitId: firstUnit.id,
//       customerId,
//     });
//   };

//   const openLayout = () => {
//     if (!venture?.id) {
//       showToast('Venture details not found');
//       return;
//     }

//     navigation?.navigate?.('LayoutSelect', {
//       ventureId: venture.id,
//       venture,
//     });
//   };

//   return (
//     <View style={styles.root}>
//       <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />

//       <SafeAreaView style={styles.safe}>
//         <ScrollView
//           showsVerticalScrollIndicator={false}
//           contentContainerStyle={styles.detailsScrollContent}
//         >
//           <View style={styles.detailsHeader}>
//             <TouchableOpacity activeOpacity={0.85} style={styles.backBtn} onPress={goBack}>
//               <Ionicons name="arrow-back" size={24} color={COLORS.navy} />
//             </TouchableOpacity>

//             <Image source={HOME_LOGO} style={styles.detailsLogo} resizeMode="contain" />

//             <View style={styles.headerActions}>
//               <TouchableOpacity
//                 activeOpacity={0.85}
//                 style={styles.iconBtn}
//                 onPress={() => showToast('Share option can be connected later')}
//               >
//                 <Ionicons name="share-social-outline" size={21} color={COLORS.navy} />
//               </TouchableOpacity>

//               <TouchableOpacity
//                 activeOpacity={0.85}
//                 style={styles.iconBtn}
//                 onPress={toggleVentureWishlist}
//               >
//                 <Ionicons
//                   name={isSaved ? 'heart' : 'heart-outline'}
//                   size={23}
//                   color={isSaved ? COLORS.red : COLORS.navy}
//                 />
//               </TouchableOpacity>
//             </View>
//           </View>

//           {toast ? (
//             <View style={styles.detailsToast}>
//               <Text style={styles.toastText}>{toast}</Text>
//             </View>
//           ) : null}

//           <View style={styles.heroBox}>
//             <Image source={{ uri: displayImage || 'https://placehold.co/900x560/EFF6FF/082B5F/png?text=Aurov+Realty'  }} style={styles.heroImage} resizeMode="cover" />

//             <View style={styles.imageCount}>
//               <Text style={styles.imageCountText}>
//                 {images.length ? imageIndex + 1 : 1} / {images.length || 1}
//               </Text>
//             </View>
//           </View>

//           {images.length > 1 ? (
//             <ScrollView
//               horizontal
//               showsHorizontalScrollIndicator={false}
//               contentContainerStyle={styles.thumbnailRow}
//             >
//               {images.map((image, index) => (
//                 <TouchableOpacity
//                   key={`${image}-${index}`}
//                   activeOpacity={0.85}
//                   style={[
//                     styles.thumbnailBox,
//                     imageIndex === index && styles.thumbnailBoxActive,
//                   ]}
//                   onPress={() => setImageIndex(index)}
//                 >
//                   <Image source={{ uri: image || 'https://placehold.co/900x560/EFF6FF/082B5F/png?text=Aurov+Realty'  }} style={styles.thumbnailImage} />
//                 </TouchableOpacity>
//               ))}
//             </ScrollView>
//           ) : null}

//           <View style={styles.detailsBody}>
//             <View style={styles.badgeRow}>
//               <View
//                 style={[
//                   styles.detailsCategoryBadge,
//                   { backgroundColor: getCategoryBadgeColor(category) },
//                 ]}
//               >
//                 <Text style={styles.detailsCategoryText}>
//                   {category.toUpperCase()}
//                 </Text>
//               </View>

//               <View style={[styles.readyBadge, { backgroundColor: visual.badge }]}>
//                 <Text style={styles.readyText}>{status}</Text>
//               </View>
//             </View>

//             <Text style={styles.detailsTitle}>{getVentureTitle(venture)}</Text>

//             <View style={styles.detailsLocationRow}>
//               <Ionicons name="location-outline" size={15} color="#4C5667" />
//               <Text style={styles.detailsLocationText}>
//                 {venture.location || 'Location not added'}
//               </Text>
//             </View>

//             <View style={styles.statsRow}>
//               <View style={styles.statBox}>
//                 <Ionicons name="map-outline" size={19} color={COLORS.teal} />
//                 <Text style={styles.statValue}>{venture.projectArea || '-'}</Text>
//                 <Text style={styles.statLabel}>Project Area</Text>
//               </View>

//               <View style={styles.statBox}>
//                 <Ionicons name="apps-outline" size={19} color={COLORS.teal} />
//                 <Text style={styles.statValue}>{venture.totalUnits || units.length}</Text>
//                 <Text style={styles.statLabel}>
//                   {category === 'Flats' ? 'Units' : category === 'Villas' ? 'Villas' : 'Plots'}
//                 </Text>
//               </View>

//               <View style={styles.statBox}>
//                 <Ionicons name="checkmark-circle-outline" size={19} color={COLORS.teal} />
//                 <Text style={styles.statValue}>{venture.available || 0}</Text>
//                 <Text style={styles.statLabel}>Available</Text>
//               </View>

//               <View style={[styles.statBox, { borderRightWidth: 0 }]}>
//                 <Ionicons name="trail-sign-outline" size={19} color={COLORS.teal} />
//                 <Text style={styles.statValue}>{venture.roads || '-'}</Text>
//                 <Text style={styles.statLabel}>Roads</Text>
//               </View>
//             </View>

//             <View style={styles.sectionBlock}>
//               <Text style={styles.sectionTitle}>About Project</Text>
//               <Text style={styles.aboutText}>
//                 {venture.description ||
//                   `${getVentureTitle(venture)} details will be updated by admin. You can view the uploaded layout and available units from the layout screen.`}
//               </Text>
//             </View>

//             <View style={styles.sectionBlock}>
//               <Text style={styles.sectionTitle}>Project Highlights</Text>

//               <View style={styles.highlightsGrid}>
//                 {highlights.map((item, index) => (
//                   <View key={`${item}-${index}`} style={styles.highlightItem}>
//                     <Ionicons
//                       name="checkmark-circle-outline"
//                       size={14}
//                       color={COLORS.green}
//                     />
//                     <Text style={styles.highlightText}>{item}</Text>
//                   </View>
//                 ))}
//               </View>
//             </View>

//             <View style={styles.sectionBlock}>
//               <Text style={styles.sectionTitle}>Uploaded Layout</Text>

//               <View style={styles.layoutPreviewCard}>
//                 {venture.layoutImage ? (
//                   <Image
//                     source={{ uri: venture.layoutImage || 'https://placehold.co/900x560/EFF6FF/082B5F/png?text=Aurov+Realty'  }}
//                     style={styles.layoutPreviewImage}
//                     resizeMode="cover"
//                   />
//                 ) : (
//                   <View style={styles.noLayoutBox}>
//                     <Ionicons name="image-outline" size={30} color={COLORS.teal} />
//                     <Text style={styles.noLayoutText}>Layout image not uploaded yet</Text>
//                   </View>
//                 )}
//               </View>
//             </View>
//           </View>
//         </ScrollView>
//       </SafeAreaView>

//       <View style={styles.detailsFooter}>
//         <View>
//           <Text style={styles.startingText}>Starting from</Text>
//           <Text style={styles.footerPrice}>{getDisplayPrice(venture)}</Text>
//         </View>

//         <TouchableOpacity activeOpacity={0.9} style={styles.layoutBtn} onPress={openLayout}>
//           <Text style={styles.layoutBtnText}>View Layout</Text>
//         </TouchableOpacity>
//       </View>

//       <CustomerBottomNavigation navigation={navigation} activeTab="Ventures" />
//     </View>
//   );
// }

// const styles = StyleSheet.create({
//   root: {
//     flex: 1,
//     backgroundColor: COLORS.white,
//   },

//   safe: {
//     flex: 1,
//     backgroundColor: COLORS.white,
//     paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight + 2 : 0,
//   },

//   exploreScrollContent: {
//     paddingHorizontal: H_PADDING,
//     paddingBottom: Platform.OS === 'ios' ? 112 : 104,
//   },

//   exploreHeader: {
//     height: isTiny ? 48 : 52,
//     flexDirection: 'row',
//     alignItems: 'center',
//     justifyContent: 'space-between',
//   },

//   exploreLogo: {
//     width: isTiny ? 128 : isSmall ? 142 : 158,
//     height: isTiny ? 34 : 38,
//   },

//   profileCircle: {
//     width: isTiny ? 34 : 38,
//     height: isTiny ? 34 : 38,
//     borderRadius: 20,
//     backgroundColor: '#EEF3FA',
//     alignItems: 'center',
//     justifyContent: 'center',
//     borderWidth: 1,
//     borderColor: '#E3EAF3',
//   },

//   exploreTitleBox: {
//     marginTop: 8,
//   },

//   exploreTitle: {
//     color: COLORS.darkNavy,
//     fontSize: isTiny ? 20 : isSmall ? 22 : 24,
//     lineHeight: isTiny ? 25 : isSmall ? 27 : 30,
//     fontWeight: '900',
//   },

//   exploreSub: {
//     marginTop: 2,
//     color: '#3D4558',
//     fontSize: isTiny ? 11 : isSmall ? 12 : 13,
//     lineHeight: 18,
//     fontWeight: '500',
//   },

//   searchBox: {
//     height: isTiny ? 40 : 44,
//     marginTop: 12,
//     borderRadius: 9,
//     borderWidth: 1,
//     borderColor: '#D7E0EC',
//     backgroundColor: COLORS.white,
//     paddingHorizontal: 10,
//     flexDirection: 'row',
//     alignItems: 'center',
//   },

//   searchLeft: {
//     flex: 1,
//     flexDirection: 'row',
//     alignItems: 'center',
//   },

//   searchInput: {
//     flex: 1,
//     marginLeft: 8,
//     paddingVertical: 0,
//     color: COLORS.text,
//     fontSize: isTiny ? 10.5 : 11.5,
//     fontWeight: '500',
//   },

//   clearButton: {
//     width: 28,
//     height: 28,
//     alignItems: 'center',
//     justifyContent: 'center',
//   },

//   filterIconButton: {
//     width: 30,
//     height: 30,
//     borderRadius: 10,
//     alignItems: 'center',
//     justifyContent: 'center',
//   },

//   filterRow: {
//     marginTop: 12,
//     flexDirection: 'row',
//     alignItems: 'center',
//   },

//   filterChip: {
//     height: isTiny ? 30 : 34,
//     paddingHorizontal: isTiny ? 10 : 13,
//     borderRadius: 8,
//     backgroundColor: '#F2F5FA',
//     alignItems: 'center',
//     justifyContent: 'center',
//     marginRight: 8,
//   },

//   filterChipActive: {
//     backgroundColor: COLORS.green,
//   },

//   filterText: {
//     color: COLORS.darkNavy,
//     fontSize: isTiny ? 9.5 : 10.5,
//     fontWeight: '800',
//   },

//   filterTextActive: {
//     color: COLORS.white,
//   },

//   sortRow: {
//     marginTop: 8,
//     alignItems: 'flex-end',
//   },

//   sortButton: {
//     height: isTiny ? 31 : 35,
//     minWidth: 74,
//     borderRadius: 8,
//     borderWidth: 1,
//     borderColor: '#DDE5F0',
//     backgroundColor: COLORS.white,
//     paddingHorizontal: 10,
//     flexDirection: 'row',
//     alignItems: 'center',
//     justifyContent: 'center',
//   },

//   sortText: {
//     color: COLORS.darkNavy,
//     fontSize: isTiny ? 10 : 11,
//     fontWeight: '800',
//     marginRight: 4,
//   },

//   toast: {
//     marginTop: 10,
//     borderRadius: 10,
//     backgroundColor: COLORS.darkNavy,
//     paddingHorizontal: 12,
//     paddingVertical: 9,
//   },

//   detailsToast: {
//     marginHorizontal: H_PADDING,
//     marginTop: 6,
//     borderRadius: 10,
//     backgroundColor: COLORS.darkNavy,
//     paddingHorizontal: 12,
//     paddingVertical: 9,
//   },

//   toastText: {
//     color: COLORS.white,
//     fontSize: 11,
//     fontWeight: '800',
//     textAlign: 'center',
//   },

//   listBox: {
//     marginTop: 8,
//   },

//   ventureCard: {
//     minHeight: isTiny ? 134 : isSmall ? 142 : 150,
//     borderRadius: 13,
//     backgroundColor: COLORS.card,
//     borderWidth: 1,
//     borderColor: COLORS.border,
//     marginBottom: 12,
//     padding: isTiny ? 8 : 10,
//     flexDirection: 'row',
//     shadowColor: COLORS.shadow,
//     shadowOpacity: 0.08,
//     shadowOffset: { width: 0, height: 5 },
//     shadowRadius: 11,
//     elevation: 3,
//   },

//   cardImage: {
//     width: isTiny ? 112 : isSmall ? 120 : 132,
//     height: isTiny ? 118 : isSmall ? 126 : 132,
//     borderRadius: 11,
//     backgroundColor: '#DCE7F2',
//   },

//   cardInfo: {
//     flex: 1,
//     paddingLeft: isTiny ? 8 : 10,
//   },

//   cardTopRow: {
//     flexDirection: 'row',
//     alignItems: 'center',
//   },

//   categoryBadge: {
//     maxWidth: isTiny ? 72 : 82,
//     borderRadius: 7,
//     paddingHorizontal: 7,
//     paddingVertical: 4,
//   },

//   categoryBadgeText: {
//     color: COLORS.white,
//     fontSize: isTiny ? 7.2 : 8,
//     fontWeight: '900',
//   },

//   smallStatusBadge: {
//     marginLeft: 6,
//     borderRadius: 7,
//     paddingHorizontal: 7,
//     paddingVertical: 4,
//   },

//   smallStatusText: {
//     fontSize: isTiny ? 7 : 7.8,
//     fontWeight: '900',
//   },

//   heartButton: {
//     marginLeft: 'auto',
//     width: 24,
//     height: 24,
//     borderRadius: 12,
//     alignItems: 'center',
//     justifyContent: 'center',
//   },

//   ventureTitle: {
//     marginTop: 8,
//     color: COLORS.darkNavy,
//     fontSize: isTiny ? 12.5 : isSmall ? 13.5 : 14.5,
//     lineHeight: 18,
//     fontWeight: '900',
//   },

//   locationRow: {
//     marginTop: 3,
//     flexDirection: 'row',
//     alignItems: 'center',
//   },

//   locationText: {
//     flex: 1,
//     marginLeft: 3,
//     color: '#3D4558',
//     fontSize: isTiny ? 9.5 : 10.3,
//     fontWeight: '700',
//   },

//   descriptionText: {
//     marginTop: 7,
//     color: '#3E485C',
//     fontSize: isTiny ? 9.5 : 10.5,
//     lineHeight: isTiny ? 13 : 15,
//     fontWeight: '500',
//   },

//   unitInfoRow: {
//     marginTop: 6,
//     flexDirection: 'row',
//     alignItems: 'center',
//   },

//   unitInfoText: {
//     color: '#4B5565',
//     fontSize: isTiny ? 9.4 : 10.2,
//     fontWeight: '800',
//   },

//   unitInfoDot: {
//     marginHorizontal: 5,
//     color: '#9AA3B2',
//     fontSize: 10,
//     fontWeight: '900',
//   },

//   cardBottom: {
//     marginTop: 'auto',
//     flexDirection: 'row',
//     alignItems: 'flex-end',
//     justifyContent: 'space-between',
//   },

//   priceText: {
//     color: COLORS.teal,
//     fontSize: isTiny ? 16 : isSmall ? 18 : 19,
//     lineHeight: 24,
//     fontWeight: '900',
//     flex: 1,
//   },

//   reraBadge: {
//     minWidth: isTiny ? 58 : 66,
//     minHeight: isTiny ? 39 : 44,
//     borderRadius: 9,
//     backgroundColor: '#E8F8E9',
//     alignItems: 'center',
//     justifyContent: 'center',
//     paddingHorizontal: 5,
//   },

//   reraText: {
//     color: COLORS.green,
//     fontSize: isTiny ? 7.5 : 8.3,
//     lineHeight: isTiny ? 10 : 11,
//     textAlign: 'center',
//     fontWeight: '900',
//   },

//   emptyBox: {
//     marginTop: 28,
//     borderRadius: 18,
//     borderWidth: 1,
//     borderColor: COLORS.border,
//     backgroundColor: COLORS.white,
//     padding: 18,
//     alignItems: 'center',
//     shadowColor: COLORS.shadow,
//     shadowOpacity: 0.06,
//     shadowOffset: { width: 0, height: 5 },
//     shadowRadius: 11,
//     elevation: 2,
//   },

//   emptyIcon: {
//     width: 62,
//     height: 62,
//     borderRadius: 31,
//     backgroundColor: '#EAF9F8',
//     alignItems: 'center',
//     justifyContent: 'center',
//   },

//   emptyTitle: {
//     marginTop: 12,
//     color: COLORS.darkNavy,
//     fontSize: 16,
//     fontWeight: '900',
//   },

//   emptyText: {
//     marginTop: 7,
//     color: COLORS.muted,
//     fontSize: 12,
//     lineHeight: 18,
//     textAlign: 'center',
//     fontWeight: '600',
//   },

//   emptyButton: {
//     marginTop: 14,
//     height: 42,
//     borderRadius: 10,
//     backgroundColor: COLORS.navy,
//     paddingHorizontal: 18,
//     alignItems: 'center',
//     justifyContent: 'center',
//   },

//   emptyButtonText: {
//     color: COLORS.white,
//     fontSize: 12,
//     fontWeight: '900',
//   },

//   detailsScrollContent: {
//     paddingBottom: BOTTOM_NAV_HEIGHT + 105,
//   },

//   detailsHeader: {
//     height: isTiny ? 50 : 54,
//     paddingHorizontal: H_PADDING,
//     flexDirection: 'row',
//     alignItems: 'center',
//   },

//   backBtn: {
//     width: 34,
//     height: 34,
//     borderRadius: 17,
//     alignItems: 'center',
//     justifyContent: 'center',
//   },

//   detailsLogo: {
//     width: isTiny ? 126 : 146,
//     height: 38,
//     marginLeft: 4,
//   },

//   headerActions: {
//     marginLeft: 'auto',
//     flexDirection: 'row',
//     alignItems: 'center',
//   },

//   iconBtn: {
//     width: 34,
//     height: 34,
//     borderRadius: 17,
//     alignItems: 'center',
//     justifyContent: 'center',
//     marginLeft: 4,
//   },

//   heroBox: {
//     height: isTiny ? 155 : isSmall ? 170 : 188,
//     marginTop: 6,
//     backgroundColor: '#DCE7F2',
//   },

//   heroImage: {
//     width: '100%',
//     height: '100%',
//   },

//   imageCount: {
//     position: 'absolute',
//     right: 14,
//     top: 12,
//     borderRadius: 999,
//     backgroundColor: 'rgba(0,0,0,0.55)',
//     paddingHorizontal: 9,
//     paddingVertical: 4,
//   },

//   imageCountText: {
//     color: COLORS.white,
//     fontSize: 10,
//     fontWeight: '800',
//   },

//   thumbnailRow: {
//     paddingHorizontal: H_PADDING,
//     paddingTop: 10,
//   },

//   thumbnailBox: {
//     width: 58,
//     height: 48,
//     borderRadius: 9,
//     borderWidth: 2,
//     borderColor: 'transparent',
//     marginRight: 8,
//     overflow: 'hidden',
//   },

//   thumbnailBoxActive: {
//     borderColor: COLORS.navy,
//   },

//   thumbnailImage: {
//     width: '100%',
//     height: '100%',
//   },

//   detailsBody: {
//     paddingHorizontal: H_PADDING,
//     paddingTop: 16,
//   },

//   badgeRow: {
//     flexDirection: 'row',
//     alignItems: 'center',
//   },

//   detailsCategoryBadge: {
//     borderRadius: 7,
//     paddingHorizontal: 10,
//     paddingVertical: 5,
//   },

//   detailsCategoryText: {
//     color: COLORS.white,
//     fontSize: isTiny ? 8.5 : 9.5,
//     fontWeight: '900',
//   },

//   readyBadge: {
//     marginLeft: 'auto',
//     borderRadius: 999,
//     paddingHorizontal: 11,
//     paddingVertical: 5,
//   },

//   readyText: {
//     color: COLORS.white,
//     fontSize: isTiny ? 8.5 : 9.5,
//     fontWeight: '900',
//   },

//   detailsTitle: {
//     marginTop: 10,
//     color: COLORS.darkNavy,
//     fontSize: isTiny ? 21 : isSmall ? 23 : 25,
//     lineHeight: isTiny ? 26 : 29,
//     fontWeight: '900',
//   },

//   detailsLocationRow: {
//     marginTop: 6,
//     flexDirection: 'row',
//     alignItems: 'center',
//   },

//   detailsLocationText: {
//     flex: 1,
//     marginLeft: 5,
//     color: '#4D566B',
//     fontSize: isTiny ? 12 : 13,
//     fontWeight: '700',
//   },

//   statsRow: {
//     marginTop: 16,
//     borderRadius: 13,
//     borderWidth: 1,
//     borderColor: COLORS.border,
//     backgroundColor: COLORS.white,
//     flexDirection: 'row',
//     overflow: 'hidden',
//   },

//   statBox: {
//     flex: 1,
//     minHeight: isTiny ? 70 : 76,
//     alignItems: 'center',
//     justifyContent: 'center',
//     paddingHorizontal: 4,
//     borderRightWidth: 1,
//     borderRightColor: COLORS.border,
//   },

//   statValue: {
//     marginTop: 5,
//     color: COLORS.darkNavy,
//     fontSize: isTiny ? 10.5 : 11.5,
//     fontWeight: '900',
//     textAlign: 'center',
//   },

//   statLabel: {
//     marginTop: 2,
//     color: '#5B6473',
//     fontSize: isTiny ? 8.3 : 9,
//     fontWeight: '700',
//     textAlign: 'center',
//   },

//   sectionBlock: {
//     marginTop: 20,
//   },

//   sectionTitle: {
//     color: COLORS.darkNavy,
//     fontSize: isTiny ? 15 : 16,
//     fontWeight: '900',
//   },

//   aboutText: {
//     marginTop: 10,
//     color: '#33405A',
//     fontSize: isTiny ? 12 : 13,
//     lineHeight: isTiny ? 18 : 20,
//     fontWeight: '500',
//   },

//   highlightsGrid: {
//     marginTop: 12,
//     flexDirection: 'row',
//     flexWrap: 'wrap',
//   },

//   highlightItem: {
//     width: '50%',
//     marginBottom: 10,
//     flexDirection: 'row',
//     alignItems: 'center',
//     paddingRight: 4,
//   },

//   highlightText: {
//     flex: 1,
//     marginLeft: 5,
//     color: '#33405A',
//     fontSize: isTiny ? 10.5 : 11.5,
//     fontWeight: '700',
//   },

//   layoutPreviewCard: {
//     marginTop: 12,
//     height: 150,
//     borderRadius: 14,
//     borderWidth: 1,
//     borderColor: COLORS.border,
//     backgroundColor: '#F4F7FB',
//     overflow: 'hidden',
//   },

//   layoutPreviewImage: {
//     width: '100%',
//     height: '100%',
//   },

//   noLayoutBox: {
//     flex: 1,
//     alignItems: 'center',
//     justifyContent: 'center',
//   },

//   noLayoutText: {
//     marginTop: 7,
//     color: COLORS.muted,
//     fontSize: 12,
//     fontWeight: '800',
//   },

//   detailsFooter: {
//     position: 'absolute',
//     left: 0,
//     right: 0,
//     bottom: BOTTOM_NAV_HEIGHT,
//     minHeight: 72,
//     paddingHorizontal: H_PADDING,
//     paddingTop: 9,
//     paddingBottom: 9,
//     borderTopWidth: 1,
//     borderTopColor: COLORS.border,
//     backgroundColor: COLORS.white,
//     flexDirection: 'row',
//     alignItems: 'center',
//     zIndex: 20,
//   },

//   startingText: {
//     color: '#5B6473',
//     fontSize: 11,
//     fontWeight: '700',
//   },

//   footerPrice: {
//     marginTop: 2,
//     color: COLORS.teal,
//     fontSize: isTiny ? 18 : 21,
//     fontWeight: '900',
//     maxWidth: width * 0.46,
//   },

//   layoutBtn: {
//     marginLeft: 'auto',
//     height: isTiny ? 44 : 48,
//     minWidth: isTiny ? 138 : 156,
//     borderRadius: 10,
//     backgroundColor: COLORS.navy,
//     alignItems: 'center',
//     justifyContent: 'center',
//     shadowColor: COLORS.shadow,
//     shadowOpacity: 0.18,
//     shadowOffset: { width: 0, height: 5 },
//     shadowRadius: 12,
//     elevation: 4,
//   },

//   layoutBtnText: {
//     color: COLORS.white,
//     fontSize: isTiny ? 13 : 14,
//     fontWeight: '900',
//   },
// });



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
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import CustomerBottomNavigation from '../../navigation/CustomerBottomNavigation';
import { useApp } from '../../context/AppContext';

const { width } = Dimensions.get('window');

const HOME_LOGO = require('../../assets/images/homelogo.png');

const isTiny = width <= 330;
const isSmall = width <= 360;

const H_PADDING = isTiny ? 12 : 14;
const BOTTOM_NAV_HEIGHT = Platform.OS === 'ios' ? 92 : 82;

const FALLBACK_IMAGE =
  'https://placehold.co/900x560/EFF6FF/082B5F/png?text=Aurov+Realty';

const COLORS = {
  navy: '#07337F',
  darkNavy: '#061E54',
  white: '#FFFFFF',
  card: '#FFFFFF',
  border: '#E4EAF3',
  text: '#101A31',
  muted: '#5F6876',
  green: '#159620',
  teal: '#07839C',
  blue: '#0B57C2',
  orange: '#D98200',
  red: '#D93025',
  shadow: '#0A2E68',
};

const filters = [
  { label: 'All', value: 'All' },
  { label: 'Farm Plots', value: 'Farm Plots' },
  { label: 'Villas', value: 'Villas' },
  { label: 'Flats', value: 'Flats' },
];

const defaultHighlights = [
  'Gated Community',
  'Avenue Plantation',
  'Underground Electricity',
  '24/7 Security',
  'Water Connection',
  'Clubhouse & Amenities',
];

function getCustomerId(app) {
  return (
    app?.auth?.user?.id ||
    app?.profiles?.customer?.id ||
    app?.profiles?.customer?.phone ||
    'CUSTOMER-LOCAL'
  );
}

function getVentureTitle(venture) {
  return venture?.title || venture?.name || 'Untitled Venture';
}

function getVentureImage(venture) {
  return (
    venture?.images?.[0] ||
    venture?.image ||
    venture?.layoutImage ||
    FALLBACK_IMAGE
  );
}

function getVentureCategory(venture) {
  if (venture?.category) return venture.category;

  const type = `${venture?.type || ''}`.toLowerCase();

  if (type.includes('flat') || type.includes('apartment')) return 'Flats';
  if (type.includes('villa')) return 'Villas';

  return 'Farm Plots';
}

function getVentureStatus(venture) {
  if (venture?.status && venture.status !== 'Active') return venture.status;
  if ((venture?.available || 0) > 0) return 'READY';
  if ((venture?.pending || 0) > 0 || (venture?.reserved || 0) > 0) return 'LIMITED';
  if ((venture?.booked || 0) > 0) return 'BOOKED';
  return 'NO UNITS';
}

function getStatusVisual(status) {
  const value = `${status || ''}`.toLowerCase();

  if (value.includes('ready') || value.includes('active') || value.includes('available')) {
    return {
      color: COLORS.green,
      bg: '#E8F8E9',
      badge: COLORS.green,
    };
  }

  if (value.includes('booked') || value.includes('sold')) {
    return {
      color: COLORS.red,
      bg: '#FFF1F1',
      badge: COLORS.red,
    };
  }

  if (value.includes('launch') || value.includes('limited') || value.includes('pending')) {
    return {
      color: COLORS.orange,
      bg: '#FFF4DE',
      badge: COLORS.orange,
    };
  }

  return {
    color: COLORS.blue,
    bg: '#EAF2FF',
    badge: COLORS.navy,
  };
}

function getCategoryBadgeColor(category) {
  if (category === 'Farm Plots') return COLORS.green;
  if (category === 'Villas') return COLORS.teal;
  if (category === 'Flats') return COLORS.navy;
  return COLORS.blue;
}

function getDisplayPrice(venture) {
  if (venture?.price) return venture.price;

  const firstUnit = venture?.units?.find(
    unit => unit?.price || unit?.totalPropertyValue
  );

  return firstUnit?.price || firstUnit?.totalPropertyValue || 'Price on request';
}

function getUnitCountText(venture) {
  const category = getVentureCategory(venture);
  const count = venture?.totalUnits || venture?.units?.length || 0;

  if (category === 'Flats') return `${count} Units`;
  if (category === 'Villas') return `${count} Villas`;

  return `${count} Plots`;
}

function getVentureForRoute(venture) {
  return {
    ...venture,
    title: getVentureTitle(venture),
    category: getVentureCategory(venture),
    image: getVentureImage(venture),
    price: getDisplayPrice(venture),
    status: getVentureStatus(venture),
  };
}

function getHighlightLabel(item) {
  if (typeof item === 'string') return item;
  return item?.label || item?.title || item?.name || '';
}

export default function ExploreVenturesScreen({ navigation, route }) {
  const app = useApp();
  const customerId = getCustomerId(app);

  const initialCategory = route?.params?.selectedCategory || 'All';

  const [activeFilter, setActiveFilter] = useState(
    filters.some(item => item.value === initialCategory) ? initialCategory : 'All'
  );
  const [searchText, setSearchText] = useState('');
  const [toast, setToast] = useState('');

  const ventures = useMemo(() => {
    return (app.customerVentures || app.ventures || [])
      .filter(item => item?.status !== 'Inactive')
      .map(getVentureForRoute);
  }, [app.customerVentures, app.ventures]);

  const filteredVentures = useMemo(() => {
    const keyword = searchText.trim().toLowerCase();

    return ventures.filter(item => {
      const category = getVentureCategory(item);
      const categoryMatch = activeFilter === 'All' || category === activeFilter;

      const searchMatch =
        !keyword ||
        getVentureTitle(item).toLowerCase().includes(keyword) ||
        `${item.location || ''}`.toLowerCase().includes(keyword) ||
        category.toLowerCase().includes(keyword) ||
        `${item.description || ''}`.toLowerCase().includes(keyword);

      return categoryMatch && searchMatch;
    });
  }, [ventures, activeFilter, searchText]);

  const wishlistItems = app.wishlist || [];

  const showToast = message => {
    setToast(message);
    setTimeout(() => setToast(''), 1600);
  };

  const navigateTo = (screenName, params = {}) => {
    navigation?.navigate?.(screenName, params);
  };

  const openVenture = item => {
    navigateTo('VentureDetails', {
      ventureId: item.id,
      venture: item,
    });
  };

  const isVentureSaved = ventureId => {
    return wishlistItems.some(
      item => item.customerId === customerId && item.ventureId === ventureId
    );
  };

  const toggleVentureWishlist = async venture => {
    const firstUnit =
      venture?.units?.find(unit => unit.status === 'Available') ||
      venture?.units?.[0];

    if (!firstUnit) {
      showToast('No units added for this venture yet');
      return;
    }

    try {
      await app.toggleWishlist?.({
        ventureId: venture.id,
        unitId: firstUnit.id,
        customerId,
      });
    } catch (error) {
      showToast(error?.message || 'Unable to update wishlist');
    }
  };

  const renderEmptyState = () => (
    <View style={styles.emptyBox}>
      <View style={styles.emptyIcon}>
        <Ionicons name="business-outline" size={34} color={COLORS.teal} />
      </View>

      <Text style={styles.emptyTitle}>No ventures available</Text>
      <Text style={styles.emptyText}>
        Operations Head has not added any active ventures yet. Once Operations creates ventures with
        layout, images and units, they will appear here automatically.
      </Text>

      <TouchableOpacity
        activeOpacity={0.85}
        style={styles.emptyButton}
        onPress={() => {
          setSearchText('');
          setActiveFilter('All');
        }}
      >
        <Text style={styles.emptyButtonText}>Refresh View</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />

      <SafeAreaView style={styles.safe}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.exploreScrollContent}
        >
          <View style={styles.exploreHeader}>
            <Image source={HOME_LOGO} style={styles.exploreLogo} resizeMode="contain" />

            <TouchableOpacity
              activeOpacity={0.85}
              style={styles.profileCircle}
              onPress={() => navigateTo('CustomerProfile')}
            >
              <Ionicons name="person" size={21} color={COLORS.navy} />
            </TouchableOpacity>
          </View>

          <View style={styles.exploreTitleBox}>
            <Text style={styles.exploreTitle}>Explore Ventures</Text>
            <Text style={styles.exploreSub}>
              Browse admin uploaded farm plots, villas and flats
            </Text>
          </View>

          <View style={styles.searchBox}>
            <View style={styles.searchLeft}>
              <Ionicons name="search-outline" size={20} color="#17213A" />

              <TextInput
                value={searchText}
                onChangeText={setSearchText}
                placeholder="Search ventures, locations or keywords"
                placeholderTextColor="#687286"
                style={styles.searchInput}
                returnKeyType="search"
              />
            </View>

            {searchText.length > 0 ? (
              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.clearButton}
                onPress={() => setSearchText('')}
              >
                <Ionicons name="close-circle" size={20} color={COLORS.muted} />
              </TouchableOpacity>
            ) : null}

            <TouchableOpacity activeOpacity={0.85} style={styles.filterIconButton}>
              <Ionicons name="options-outline" size={22} color={COLORS.navy} />
            </TouchableOpacity>
          </View>

          <View style={styles.filterRow}>
            {filters.map(item => {
              const active = activeFilter === item.value;

              return (
                <TouchableOpacity
                  key={item.value}
                  activeOpacity={0.88}
                  style={[styles.filterChip, active && styles.filterChipActive]}
                  onPress={() => setActiveFilter(item.value)}
                >
                  <Text
                    style={[styles.filterText, active && styles.filterTextActive]}
                    numberOfLines={1}
                  >
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.sortRow}>
            <TouchableOpacity activeOpacity={0.88} style={styles.sortButton}>
              <Text style={styles.sortText}>Latest</Text>
              <Ionicons name="chevron-down" size={15} color={COLORS.darkNavy} />
            </TouchableOpacity>
          </View>

          {toast ? (
            <View style={styles.toast}>
              <Text style={styles.toastText}>{toast}</Text>
            </View>
          ) : null}

          <View style={styles.listBox}>
            {filteredVentures.length === 0 ? (
              renderEmptyState()
            ) : (
              filteredVentures.map(item => {
                const category = getVentureCategory(item);
                const status = getVentureStatus(item);
                const visual = getStatusVisual(status);
                const isSaved = isVentureSaved(item.id);

                return (
                  <TouchableOpacity
                    key={item.id}
                    activeOpacity={0.94}
                    style={styles.ventureCard}
                    onPress={() => openVenture(item)}
                  >
                    <Image
                      source={{ uri: getVentureImage(item) }}
                      style={styles.cardImage}
                      resizeMode="cover"
                    />

                    <View style={styles.cardInfo}>
                      <View style={styles.cardTopRow}>
                        <View
                          style={[
                            styles.categoryBadge,
                            { backgroundColor: getCategoryBadgeColor(category) },
                          ]}
                        >
                          <Text style={styles.categoryBadgeText} numberOfLines={1}>
                            {category.toUpperCase()}
                          </Text>
                        </View>

                        <View
                          style={[
                            styles.smallStatusBadge,
                            { backgroundColor: visual.bg },
                          ]}
                        >
                          <Text
                            style={[
                              styles.smallStatusText,
                              { color: visual.color },
                            ]}
                            numberOfLines={1}
                          >
                            {status}
                          </Text>
                        </View>

                        <TouchableOpacity
                          activeOpacity={0.85}
                          style={styles.heartButton}
                          onPress={event => {
                            event.stopPropagation?.();
                            toggleVentureWishlist(item);
                          }}
                        >
                          <Ionicons
                            name={isSaved ? 'heart' : 'heart-outline'}
                            size={19}
                            color={isSaved ? COLORS.red : COLORS.navy}
                          />
                        </TouchableOpacity>
                      </View>

                      <Text style={styles.ventureTitle} numberOfLines={1}>
                        {getVentureTitle(item)}
                      </Text>

                      <View style={styles.locationRow}>
                        <Ionicons
                          name="location-outline"
                          size={12}
                          color="#4C5667"
                        />
                        <Text style={styles.locationText} numberOfLines={1}>
                          {item.location || 'Location not added'}
                        </Text>
                      </View>

                      <Text style={styles.descriptionText} numberOfLines={2}>
                        {item.description || 'Project details will be updated by admin.'}
                      </Text>

                      <View style={styles.unitInfoRow}>
                        <Text style={styles.unitInfoText}>{getUnitCountText(item)}</Text>
                        <Text style={styles.unitInfoDot}>•</Text>
                        <Text style={styles.unitInfoText}>
                          {item.available || 0} Available
                        </Text>
                      </View>

                      <View style={styles.cardBottom}>
                        <Text style={styles.priceText}>{getDisplayPrice(item)}</Text>

                        <View style={styles.reraBadge}>
                          <Text style={styles.reraText}>
                            {item.rera && item.rera !== 'Not Added'
                              ? 'RERA\nAPPROVED'
                              : 'RERA\nPENDING'}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
          </View>
        </ScrollView>
      </SafeAreaView>

      <CustomerBottomNavigation navigation={navigation} activeTab="Ventures" />
    </View>
  );
}

export function VentureDetailsScreen({ navigation, route }) {
  const app = useApp();
  const customerId = getCustomerId(app);

  const routeVenture = route?.params?.venture;
  const routeVentureId = route?.params?.ventureId || routeVenture?.id;

  const ventureFromContext = app.getVentureById?.(routeVentureId);
  const venture = getVentureForRoute(ventureFromContext || routeVenture || {});
  const units = app.getUnitsByVenture?.(venture.id) || venture.units || [];

  const [imageIndex, setImageIndex] = useState(0);
  const [toast, setToast] = useState('');

  const images = useMemo(() => {
    const gallery = [
      ...(venture?.images || []),
      venture?.layoutImage,
      getVentureImage(venture),
    ].filter(Boolean);

    return [...new Set(gallery)];
  }, [venture]);

  const displayImage = images[imageIndex] || FALLBACK_IMAGE;

  const status = getVentureStatus(venture);
  const visual = getStatusVisual(status);
  const category = getVentureCategory(venture);

  const highlights = useMemo(() => {
    const list = [
      ...(venture?.highlights || []),
      ...(venture?.amenities || []),
    ]
      .map(getHighlightLabel)
      .filter(Boolean);

    return list.length ? list : defaultHighlights;
  }, [venture]);

  const isSaved = (app.wishlist || []).some(
    item => item.customerId === customerId && item.ventureId === venture.id
  );

  const showToast = message => {
    setToast(message);
    setTimeout(() => setToast(''), 1600);
  };

  const goBack = () => {
    navigation?.goBack?.();
  };

  const toggleVentureWishlist = async () => {
    const firstUnit =
      units.find(unit => unit.status === 'Available') ||
      units[0];

    if (!firstUnit) {
      showToast('No units added for this venture yet');
      return;
    }

    try {
      await app.toggleWishlist?.({
        ventureId: venture.id,
        unitId: firstUnit.id,
        customerId,
      });
    } catch (error) {
      showToast(error?.message || 'Unable to update wishlist');
    }
  };

  const openLayout = () => {
    if (!venture?.id) {
      showToast('Venture details not found');
      return;
    }

    navigation?.navigate?.('LayoutSelect', {
      ventureId: venture.id,
      venture,
      openMode: 'layout',
    });
  };

  // const openUnits = () => {
  //   if (!venture?.id) {
  //     showToast('Venture details not found');
  //     return;
  //   }

  //   if (!units.length) {
  //     showToast('No units added for this venture yet');
  //     return;
  //   }

  //   navigation?.navigate?.('LayoutSelect', {
  //     ventureId: venture.id,
  //     venture,
  //     openMode: 'units',
  //   });
  // };
const openUnits = () => {
  if (!venture?.id) {
    showToast('Venture details not found');
    return;
  }

  if (!units.length) {
    showToast('No units added for this venture yet');
    return;
  }

  navigation?.navigate?.('ViewUnits', {
    ventureId: venture.id,
    venture,
  });
};
  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />

      <SafeAreaView style={styles.safe}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.detailsScrollContent}
        >
          <View style={styles.detailsHeader}>
            <TouchableOpacity activeOpacity={0.85} style={styles.backBtn} onPress={goBack}>
              <Ionicons name="arrow-back" size={24} color={COLORS.navy} />
            </TouchableOpacity>

            <Image source={HOME_LOGO} style={styles.detailsLogo} resizeMode="contain" />

            <View style={styles.headerActions}>
              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.iconBtn}
                onPress={() => showToast('Share option can be connected later')}
              >
                <Ionicons name="share-social-outline" size={21} color={COLORS.navy} />
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.iconBtn}
                onPress={toggleVentureWishlist}
              >
                <Ionicons
                  name={isSaved ? 'heart' : 'heart-outline'}
                  size={23}
                  color={isSaved ? COLORS.red : COLORS.navy}
                />
              </TouchableOpacity>
            </View>
          </View>

          {toast ? (
            <View style={styles.detailsToast}>
              <Text style={styles.toastText}>{toast}</Text>
            </View>
          ) : null}

          <View style={styles.heroBox}>
            <Image source={{ uri: displayImage || 'https://placehold.co/900x560/EFF6FF/082B5F/png?text=Aurov+Realty'  }} style={styles.heroImage} resizeMode="cover" />

            <View style={styles.imageCount}>
              <Text style={styles.imageCountText}>
                {images.length ? imageIndex + 1 : 1} / {images.length || 1}
              </Text>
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
                    imageIndex === index && styles.thumbnailBoxActive,
                  ]}
                  onPress={() => setImageIndex(index)}
                >
                  <Image source={{ uri: image || 'https://placehold.co/900x560/EFF6FF/082B5F/png?text=Aurov+Realty'  }} style={styles.thumbnailImage} />
                </TouchableOpacity>
              ))}
            </ScrollView>
          ) : null}

          <View style={styles.detailsBody}>
            <View style={styles.badgeRow}>
              <View
                style={[
                  styles.detailsCategoryBadge,
                  { backgroundColor: getCategoryBadgeColor(category) },
                ]}
              >
                <Text style={styles.detailsCategoryText}>
                  {category.toUpperCase()}
                </Text>
              </View>

              <View style={[styles.readyBadge, { backgroundColor: visual.badge }]}>
                <Text style={styles.readyText}>{status}</Text>
              </View>
            </View>

            <Text style={styles.detailsTitle}>{getVentureTitle(venture)}</Text>

            <View style={styles.detailsLocationRow}>
              <Ionicons name="location-outline" size={15} color="#4C5667" />
              <Text style={styles.detailsLocationText}>
                {venture.location || 'Location not added'}
              </Text>
            </View>

            <View style={styles.statsRow}>
              <View style={styles.statBox}>
                <Ionicons name="map-outline" size={19} color={COLORS.teal} />
                <Text style={styles.statValue}>{venture.projectArea || '-'}</Text>
                <Text style={styles.statLabel}>Project Area</Text>
              </View>

              <View style={styles.statBox}>
                <Ionicons name="apps-outline" size={19} color={COLORS.teal} />
                <Text style={styles.statValue}>{venture.totalUnits || units.length}</Text>
                <Text style={styles.statLabel}>
                  {category === 'Flats' ? 'Units' : category === 'Villas' ? 'Villas' : 'Plots'}
                </Text>
              </View>

              <View style={styles.statBox}>
                <Ionicons name="checkmark-circle-outline" size={19} color={COLORS.teal} />
                <Text style={styles.statValue}>{venture.available || 0}</Text>
                <Text style={styles.statLabel}>Available</Text>
              </View>

              <View style={[styles.statBox, { borderRightWidth: 0 }]}>
                <Ionicons name="trail-sign-outline" size={19} color={COLORS.teal} />
                <Text style={styles.statValue}>{venture.roads || '-'}</Text>
                <Text style={styles.statLabel}>Roads</Text>
              </View>
            </View>

            <View style={styles.sectionBlock}>
              <Text style={styles.sectionTitle}>About Project</Text>
              <Text style={styles.aboutText}>
                {venture.description ||
                  `${getVentureTitle(venture)} details will be updated by admin. You can view the uploaded layout and available units from the layout screen.`}
              </Text>
            </View>

            <View style={styles.sectionBlock}>
              <Text style={styles.sectionTitle}>Project Highlights</Text>

              <View style={styles.highlightsGrid}>
                {highlights.map((item, index) => (
                  <View key={`${item}-${index}`} style={styles.highlightItem}>
                    <Ionicons
                      name="checkmark-circle-outline"
                      size={14}
                      color={COLORS.green}
                    />
                    <Text style={styles.highlightText}>{item}</Text>
                  </View>
                ))}
              </View>
            </View>

            <View style={styles.sectionBlock}>
              <Text style={styles.sectionTitle}>Uploaded Layout</Text>

              <View style={styles.layoutPreviewCard}>
                {venture.layoutImage ? (
                  <Image
                    source={{ uri: venture.layoutImage || 'https://placehold.co/900x560/EFF6FF/082B5F/png?text=Aurov+Realty'  }}
                    style={styles.layoutPreviewImage}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={styles.noLayoutBox}>
                    <Ionicons name="image-outline" size={30} color={COLORS.teal} />
                    <Text style={styles.noLayoutText}>Layout image not uploaded yet</Text>
                  </View>
                )}
              </View>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>

      <View style={styles.detailsFooter}>
        <TouchableOpacity
          activeOpacity={0.9}
          style={styles.footerOutlineBtn}
          onPress={openLayout}
        >
          <Text style={styles.footerOutlineText}>View Layout</Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.9}
          style={[styles.footerFilledBtn, !units.length && styles.footerDisabledBtn]}
          onPress={openUnits}
          disabled={!units.length}
        >
          <Text style={styles.footerFilledText}>View Units</Text>
        </TouchableOpacity>
      </View>

      <CustomerBottomNavigation navigation={navigation} activeTab="Ventures" />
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
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight + 2 : 0,
  },

  exploreScrollContent: {
    paddingHorizontal: H_PADDING,
    paddingBottom: Platform.OS === 'ios' ? 112 : 104,
  },

  exploreHeader: {
    height: isTiny ? 48 : 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  exploreLogo: {
    width: isTiny ? 128 : isSmall ? 142 : 158,
    height: isTiny ? 34 : 38,
  },

  profileCircle: {
    width: isTiny ? 34 : 38,
    height: isTiny ? 34 : 38,
    borderRadius: 20,
    backgroundColor: '#EEF3FA',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E3EAF3',
  },

  exploreTitleBox: {
    marginTop: 8,
  },

  exploreTitle: {
    color: COLORS.darkNavy,
    fontSize: isTiny ? 20 : isSmall ? 22 : 24,
    lineHeight: isTiny ? 25 : isSmall ? 27 : 30,
    fontWeight: '900',
  },

  exploreSub: {
    marginTop: 2,
    color: '#3D4558',
    fontSize: isTiny ? 11 : isSmall ? 12 : 13,
    lineHeight: 18,
    fontWeight: '500',
  },

  searchBox: {
    height: isTiny ? 40 : 44,
    marginTop: 12,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#D7E0EC',
    backgroundColor: COLORS.white,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },

  searchLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },

  searchInput: {
    flex: 1,
    marginLeft: 8,
    paddingVertical: 0,
    color: COLORS.text,
    fontSize: isTiny ? 10.5 : 11.5,
    fontWeight: '500',
  },

  clearButton: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },

  filterIconButton: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },

  filterRow: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },

  filterChip: {
    height: isTiny ? 30 : 34,
    paddingHorizontal: isTiny ? 10 : 13,
    borderRadius: 8,
    backgroundColor: '#F2F5FA',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },

  filterChipActive: {
    backgroundColor: COLORS.green,
  },

  filterText: {
    color: COLORS.darkNavy,
    fontSize: isTiny ? 9.5 : 10.5,
    fontWeight: '800',
  },

  filterTextActive: {
    color: COLORS.white,
  },

  sortRow: {
    marginTop: 8,
    alignItems: 'flex-end',
  },

  sortButton: {
    height: isTiny ? 31 : 35,
    minWidth: 74,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#DDE5F0',
    backgroundColor: COLORS.white,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },

  sortText: {
    color: COLORS.darkNavy,
    fontSize: isTiny ? 10 : 11,
    fontWeight: '800',
    marginRight: 4,
  },

  toast: {
    marginTop: 10,
    borderRadius: 10,
    backgroundColor: COLORS.darkNavy,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },

  detailsToast: {
    marginHorizontal: H_PADDING,
    marginTop: 6,
    borderRadius: 10,
    backgroundColor: COLORS.darkNavy,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },

  toastText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '800',
    textAlign: 'center',
  },

  listBox: {
    marginTop: 8,
  },

  ventureCard: {
    minHeight: isTiny ? 134 : isSmall ? 142 : 150,
    borderRadius: 13,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 12,
    padding: isTiny ? 8 : 10,
    flexDirection: 'row',
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 5 },
    shadowRadius: 11,
    elevation: 3,
  },

  cardImage: {
    width: isTiny ? 112 : isSmall ? 120 : 132,
    height: isTiny ? 118 : isSmall ? 126 : 132,
    borderRadius: 11,
    backgroundColor: '#DCE7F2',
  },

  cardInfo: {
    flex: 1,
    paddingLeft: isTiny ? 8 : 10,
  },

  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  categoryBadge: {
    maxWidth: isTiny ? 72 : 82,
    borderRadius: 7,
    paddingHorizontal: 7,
    paddingVertical: 4,
  },

  categoryBadgeText: {
    color: COLORS.white,
    fontSize: isTiny ? 7.2 : 8,
    fontWeight: '900',
  },

  smallStatusBadge: {
    marginLeft: 6,
    borderRadius: 7,
    paddingHorizontal: 7,
    paddingVertical: 4,
  },

  smallStatusText: {
    fontSize: isTiny ? 7 : 7.8,
    fontWeight: '900',
  },

  heartButton: {
    marginLeft: 'auto',
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },

  ventureTitle: {
    marginTop: 8,
    color: COLORS.darkNavy,
    fontSize: isTiny ? 12.5 : isSmall ? 13.5 : 14.5,
    lineHeight: 18,
    fontWeight: '900',
  },

  locationRow: {
    marginTop: 3,
    flexDirection: 'row',
    alignItems: 'center',
  },

  locationText: {
    flex: 1,
    marginLeft: 3,
    color: '#3D4558',
    fontSize: isTiny ? 9.5 : 10.3,
    fontWeight: '700',
  },

  descriptionText: {
    marginTop: 7,
    color: '#3E485C',
    fontSize: isTiny ? 9.5 : 10.5,
    lineHeight: isTiny ? 13 : 15,
    fontWeight: '500',
  },

  unitInfoRow: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
  },

  unitInfoText: {
    color: '#4B5565',
    fontSize: isTiny ? 9.4 : 10.2,
    fontWeight: '800',
  },

  unitInfoDot: {
    marginHorizontal: 5,
    color: '#9AA3B2',
    fontSize: 10,
    fontWeight: '900',
  },

  cardBottom: {
    marginTop: 'auto',
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },

  priceText: {
    color: COLORS.teal,
    fontSize: isTiny ? 16 : isSmall ? 18 : 19,
    lineHeight: 24,
    fontWeight: '900',
    flex: 1,
  },

  reraBadge: {
    minWidth: isTiny ? 58 : 66,
    minHeight: isTiny ? 39 : 44,
    borderRadius: 9,
    backgroundColor: '#E8F8E9',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },

  reraText: {
    color: COLORS.green,
    fontSize: isTiny ? 7.5 : 8.3,
    lineHeight: isTiny ? 10 : 11,
    textAlign: 'center',
    fontWeight: '900',
  },

  emptyBox: {
    marginTop: 28,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    padding: 18,
    alignItems: 'center',
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 5 },
    shadowRadius: 11,
    elevation: 2,
  },

  emptyIcon: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: '#EAF9F8',
    alignItems: 'center',
    justifyContent: 'center',
  },

  emptyTitle: {
    marginTop: 12,
    color: COLORS.darkNavy,
    fontSize: 16,
    fontWeight: '900',
  },

  emptyText: {
    marginTop: 7,
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    fontWeight: '600',
  },

  emptyButton: {
    marginTop: 14,
    height: 42,
    borderRadius: 10,
    backgroundColor: COLORS.navy,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },

  emptyButtonText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '900',
  },

  detailsScrollContent: {
    paddingBottom: Platform.OS === 'ios' ? 190 : 178,
  },

  detailsHeader: {
    height: isTiny ? 50 : 54,
    paddingHorizontal: H_PADDING,
    flexDirection: 'row',
    alignItems: 'center',
  },

  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },

  detailsLogo: {
    width: isTiny ? 126 : 146,
    height: 38,
    marginLeft: 4,
  },

  headerActions: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
  },

  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 4,
  },

  heroBox: {
    height: isTiny ? 155 : isSmall ? 170 : 188,
    marginTop: 6,
    backgroundColor: '#DCE7F2',
  },

  heroImage: {
    width: '100%',
    height: '100%',
  },

  imageCount: {
    position: 'absolute',
    right: 14,
    top: 12,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 9,
    paddingVertical: 4,
  },

  imageCountText: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: '800',
  },

  thumbnailRow: {
    paddingHorizontal: H_PADDING,
    paddingTop: 10,
  },

  thumbnailBox: {
    width: 58,
    height: 48,
    borderRadius: 9,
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

  detailsBody: {
    paddingHorizontal: H_PADDING,
    paddingTop: 16,
  },

  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  detailsCategoryBadge: {
    borderRadius: 7,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },

  detailsCategoryText: {
    color: COLORS.white,
    fontSize: isTiny ? 8.5 : 9.5,
    fontWeight: '900',
  },

  readyBadge: {
    marginLeft: 'auto',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },

  readyText: {
    color: COLORS.white,
    fontSize: isTiny ? 8.5 : 9.5,
    fontWeight: '900',
  },

  detailsTitle: {
    marginTop: 10,
    color: COLORS.darkNavy,
    fontSize: isTiny ? 21 : isSmall ? 23 : 25,
    lineHeight: isTiny ? 26 : 29,
    fontWeight: '900',
  },

  detailsLocationRow: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
  },

  detailsLocationText: {
    flex: 1,
    marginLeft: 5,
    color: '#4D566B',
    fontSize: isTiny ? 12 : 13,
    fontWeight: '700',
  },

  statsRow: {
    marginTop: 16,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    flexDirection: 'row',
    overflow: 'hidden',
  },

  statBox: {
    flex: 1,
    minHeight: isTiny ? 70 : 76,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderRightWidth: 1,
    borderRightColor: COLORS.border,
  },

  statValue: {
    marginTop: 5,
    color: COLORS.darkNavy,
    fontSize: isTiny ? 10.5 : 11.5,
    fontWeight: '900',
    textAlign: 'center',
  },

  statLabel: {
    marginTop: 2,
    color: '#5B6473',
    fontSize: isTiny ? 8.3 : 9,
    fontWeight: '700',
    textAlign: 'center',
  },

  sectionBlock: {
    marginTop: 20,
  },

  sectionTitle: {
    color: COLORS.darkNavy,
    fontSize: isTiny ? 15 : 16,
    fontWeight: '900',
  },

  aboutText: {
    marginTop: 10,
    color: '#33405A',
    fontSize: isTiny ? 12 : 13,
    lineHeight: isTiny ? 18 : 20,
    fontWeight: '500',
  },

  highlightsGrid: {
    marginTop: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },

  highlightItem: {
    width: '50%',
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 4,
  },

  highlightText: {
    flex: 1,
    marginLeft: 5,
    color: '#33405A',
    fontSize: isTiny ? 10.5 : 11.5,
    fontWeight: '700',
  },

  layoutPreviewCard: {
    marginTop: 12,
    height: 150,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#F4F7FB',
    overflow: 'hidden',
  },

  layoutPreviewImage: {
    width: '100%',
    height: '100%',
  },

  noLayoutBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  noLayoutText: {
    marginTop: 7,
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: '800',
  },

  detailsFooter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: BOTTOM_NAV_HEIGHT,
    minHeight: 78,
    paddingHorizontal: H_PADDING,
    paddingTop: 10,
    paddingBottom: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.white,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 20,
  },

  footerOutlineBtn: {
    flex: 1,
    height: isTiny ? 46 : 50,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: COLORS.navy,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  footerOutlineText: {
    color: COLORS.navy,
    fontSize: isTiny ? 13 : 15,
    fontWeight: '900',
  },

  footerFilledBtn: {
    flex: 1,
    height: isTiny ? 46 : 50,
    borderRadius: 10,
    backgroundColor: COLORS.navy,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.18,
    shadowOffset: { width: 0, height: 5 },
    shadowRadius: 12,
    elevation: 4,
  },

  footerFilledText: {
    color: COLORS.white,
    fontSize: isTiny ? 13 : 15,
    fontWeight: '900',
  },

  footerDisabledBtn: {
    backgroundColor: '#9AA6BA',
    shadowOpacity: 0,
    elevation: 0,
  },
});