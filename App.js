import React, { useContext, useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import AppStatusBar from './src/components/AppStatusBar';
import { NavigationProvider, useNavState } from './src/navigation/Navigator';
import { FeedbackProvider } from './src/context/FeedbackContext';
import { AuthProvider } from './src/context/AuthContext';
import { CartProvider, CartContext } from './src/context/CartContext';
import { FavoritesProvider, FavoritesContext } from './src/context/FavoritesContext';
import { NotificationProvider } from './src/context/NotificationContext';
import AnimatedCartBadge from './src/components/AnimatedCartBadge';
import AnimatedFavoriteTabIcon from './src/components/AnimatedFavoriteTabIcon';
import AppIcon from './src/components/AppIcon';
import { useKeyboardStatus } from './src/components/KeyboardUX';
import { THEME, IS_NATIVE_MOBILE, rf } from './src/constants/theme';

import SplashScreen from './src/screens/SplashScreen';
import OnboardingScreen from './src/screens/OnboardingScreen';
import LocationPermissionScreen from './src/screens/LocationPermissionScreen';
import ManualLocationScreen from './src/screens/ManualLocationScreen';
import AuthScreen from './src/screens/AuthScreen';
import HomeScreen from './src/screens/HomeScreen';
import FavoritesScreen from './src/screens/FavoritesScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import RestaurantMenuScreen from './src/screens/RestaurantMenuScreen';
import MealDetailsScreen from './src/screens/MealDetailsScreen';
import CartScreen from './src/screens/CartScreen';
import CheckoutScreen from './src/screens/CheckoutScreen';
import OrderSuccessScreen from './src/screens/OrderSuccessScreen';
import TrackOrderScreen from './src/screens/TrackOrderScreen';
import SeeAllScreen from './src/screens/SeeAllScreen';
import OrderHistoryScreen from './src/screens/OrderHistoryScreen';
import AddressScreen from './src/screens/AddressScreen';
import PaymentMethodsScreen from './src/screens/PaymentMethodsScreen';
import NotificationsScreen from './src/screens/NotificationsScreen';
import SupportScreen from './src/screens/SupportScreen';

function MainTabs() {
  const { activeTab, setActiveTab, navigate } = useNavState();
  const { getTotalCount } = useContext(CartContext);
  const { favorites = [] } = useContext(FavoritesContext) || {};
  const cartCount = getTotalCount();
  const favCount = favorites.length;
  const { keyboardVisible } = useKeyboardStatus();
  const hideTabBar = keyboardVisible && Platform.OS !== 'web';

  useEffect(() => {
    AsyncStorage.multiSet([
      ['hasOpenedApp', 'true'],
      ['hasSeenOnboarding', 'true'],
    ]).catch(() => {});
  }, []);

  const renderTabContent = () => {
    switch (activeTab) {
      case 'Favorites':
        return <FavoritesScreen />;
      case 'Profile':
        return <ProfileScreen />;
      case 'HomeTab':
      default:
        return <HomeScreen />;
    }
  };

  return (
    <View style={styles.tabsContainer}>
      <View style={styles.tabBody}>{renderTabContent()}</View>

      {!hideTabBar && (
        <View style={styles.tabBar}>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => setActiveTab('HomeTab')}
          activeOpacity={0.75}
        >
          <View style={[styles.activeIndicator, activeTab === 'HomeTab' && styles.activeIndicatorOn]} />
          <AppIcon
            name={activeTab === 'HomeTab' ? 'home' : 'home-outline'}
            size={23}
            color={activeTab === 'HomeTab' ? THEME.colors.primaryDark : THEME.colors.inkSubtle}
            filled={activeTab === 'HomeTab'}
          />
          <Text style={[styles.tabLabel, activeTab === 'HomeTab' && styles.tabLabelActive]}>
            Home
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => setActiveTab('Favorites')}
          activeOpacity={0.75}
        >
          <View style={[styles.activeIndicator, activeTab === 'Favorites' && styles.activeIndicatorOn]} />
          <AnimatedFavoriteTabIcon count={favCount} active={activeTab === 'Favorites'} />
          <Text
            style={[
              styles.tabLabel,
              activeTab === 'Favorites' && styles.tabLabelActive,
              activeTab !== 'Favorites' && favCount > 0 && styles.tabLabelFav,
            ]}
          >
            Saved
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => navigate('Cart')}
          activeOpacity={0.75}
        >
          <View style={styles.activeIndicator} />
          <View style={styles.cartTabWrap}>
            <AppIcon name="cart-outline" size={23} color={THEME.colors.inkSubtle} />
            {cartCount > 0 && (
              <View style={styles.floatingBadge}>
                <AnimatedCartBadge count={cartCount} />
              </View>
            )}
          </View>
          <Text style={styles.tabLabel}>Cart</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => setActiveTab('Profile')}
          activeOpacity={0.75}
        >
          <View style={[styles.activeIndicator, activeTab === 'Profile' && styles.activeIndicatorOn]} />
          <AppIcon
            name={activeTab === 'Profile' ? 'account' : 'account-outline'}
            size={23}
            color={activeTab === 'Profile' ? THEME.colors.primaryDark : THEME.colors.inkSubtle}
            filled={activeTab === 'Profile'}
          />
          <Text style={[styles.tabLabel, activeTab === 'Profile' && styles.tabLabelActive]}>
            Profile
          </Text>
        </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

function ScreenRouter() {
  const { current } = useNavState();

  const renderScreen = () => {
    switch (current?.name) {
      case 'Splash':
        return <SplashScreen />;
      case 'Onboarding':
        return <OnboardingScreen />;
      case 'LocationPermission':
        return <LocationPermissionScreen />;
      case 'ManualLocation':
        return <ManualLocationScreen />;
      case 'Auth':
        return <AuthScreen />;
      case 'MainTabs':
        return <MainTabs />;
      case 'RestaurantMenuScreen':
        return <RestaurantMenuScreen />;
      case 'MealDetails':
        return <MealDetailsScreen />;
      case 'Cart':
        return <CartScreen />;
      case 'Checkout':
        return <CheckoutScreen />;
      case 'OrderSuccess':
        return <OrderSuccessScreen />;
      case 'TrackOrder':
        return <TrackOrderScreen />;
      case 'SeeAll':
        return <SeeAllScreen />;
      case 'OrderHistory':
        return <OrderHistoryScreen />;
      case 'Address':
        return <AddressScreen />;
      case 'PaymentMethods':
        return <PaymentMethodsScreen />;
      case 'Notifications':
        return <NotificationsScreen />;
      case 'Support':
        return <SupportScreen />;
      default:
        return <HomeScreen />;
    }
  };

  return (
    <View style={styles.screenShell}>
      <AppStatusBar style={current?.name === 'Splash' ? 'light' : 'dark'} />
      {renderScreen()}
    </View>
  );
}

function resolveInitialRouteFromEntries(entries) {
  const map = Object.fromEntries(entries || []);
  const hasUser = Boolean(map.user && map.token);
  const hasOpened = map.hasOpenedApp === 'true';
  const hasLocation = Boolean(map.userLocation);
  const hasOnboarded = map.hasSeenOnboarding === 'true';

  if (hasUser || hasOpened || hasLocation) {
    return 'MainTabs';
  }
  if (hasOnboarded) {
    return 'LocationPermission';
  }
  return 'Splash';
}

function resolveInitialRouteSync() {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.localStorage) {
    return null;
  }
  try {
    return resolveInitialRouteFromEntries([
      ['user', window.localStorage.getItem('user')],
      ['token', window.localStorage.getItem('token')],
      ['hasOpenedApp', window.localStorage.getItem('hasOpenedApp')],
      ['hasSeenOnboarding', window.localStorage.getItem('hasSeenOnboarding')],
      ['userLocation', window.localStorage.getItem('userLocation')],
    ]);
  } catch {
    return 'Splash';
  }
}

export default function App() {
  const [initialRoute, setInitialRoute] = useState(() => resolveInitialRouteSync());

  useEffect(() => {
    if (initialRoute) return;
    let mounted = true;
    AsyncStorage.multiGet([
      'user',
      'token',
      'hasOpenedApp',
      'hasSeenOnboarding',
      'userLocation',
    ])
      .then((entries) => {
        if (mounted) {
          setInitialRoute(resolveInitialRouteFromEntries(entries));
        }
      })
      .catch(() => {
        if (mounted) setInitialRoute('Splash');
      });
    return () => {
      mounted = false;
    };
  }, [initialRoute]);

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.portalBackdrop} edges={['top', 'bottom']}>
        <View style={styles.mobileFrame}>
          {initialRoute ? (
            <FeedbackProvider>
              <AuthProvider>
                <FavoritesProvider>
                  <CartProvider>
                    <NotificationProvider>
                      <NavigationProvider initialRouteName={initialRoute}>
                        <ScreenRouter />
                      </NavigationProvider>
                    </NotificationProvider>
                  </CartProvider>
                </FavoritesProvider>
              </AuthProvider>
            </FeedbackProvider>
          ) : null}
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  portalBackdrop: {
    flex: 1,
    backgroundColor: Platform.OS === 'web' ? '#E5EBF1' : THEME.colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mobileFrame: {
    flex: 1,
    width: '100%',
    maxWidth: 440,
    backgroundColor: THEME.colors.canvas,
    overflow: 'hidden',
    ...(Platform.OS === 'web'
      ? {
          boxShadow: '0 18px 50px rgba(10, 37, 51, 0.14)',
        }
      : {}),
  },
  screenShell: { flex: 1 },
  tabsContainer: { flex: 1 },
  tabBody: { flex: 1 },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: THEME.colors.surface,
    borderTopWidth: 1,
    borderTopColor: THEME.colors.border,
    height: IS_NATIVE_MOBILE ? 70 : 66,
    paddingBottom: 6,
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  tabItem: {
    flex: 1,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    position: 'relative',
  },
  activeIndicator: {
    position: 'absolute',
    top: 0,
    width: 26,
    height: 3,
    borderRadius: 2,
    backgroundColor: 'transparent',
  },
  activeIndicatorOn: {
    backgroundColor: THEME.colors.primary,
  },
  tabLabel: {
    fontFamily: THEME.font,
    fontSize: rf(12.5),
    fontWeight: '600',
    color: THEME.colors.inkSubtle,
    letterSpacing: -0.1,
  },
  tabLabelActive: {
    color: THEME.colors.primaryDark,
    fontWeight: '700',
  },
  tabLabelFav: {
    color: THEME.colors.danger,
    fontWeight: '700',
  },
  cartTabWrap: {
    position: 'relative',
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatingBadge: {
    position: 'absolute',
    top: -6,
    right: -6,
    zIndex: 10,
  },
});
