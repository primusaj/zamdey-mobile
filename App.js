import React, { useContext, useEffect, useRef } from 'react'; 
import { View, LogBox, ActivityIndicator } from 'react-native'; 
import { Provider as PaperProvider } from 'react-native-paper';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { MaterialCommunityIcons } from '@expo/vector-icons';

// Contexts
import { AuthProvider, AuthContext } from './src/context/AuthContext';
import { CartProvider, CartContext } from './src/context/CartContext'; 
import { FavoritesProvider, FavoritesContext } from './src/context/FavoritesContext';
import { NotificationProvider, NotificationContext } from './src/context/NotificationContext';

// Components
import AnimatedCartBadge from './src/components/AnimatedCartBadge'; 

// API Client
import { testConnection } from './src/api/client'; 

// Screens
import SplashScreen from './src/screens/SplashScreen';
import OnboardingScreen from './src/screens/OnboardingScreen';
import AuthScreen from './src/screens/AuthScreen';
import LocationPermissionScreen from './src/screens/LocationPermissionScreen'; 
import ManualLocationScreen from './src/screens/ManualLocationScreen';
import HomeScreen from './src/screens/HomeScreen';
import CartScreen from './src/screens/CartScreen'; 
import FavoritesScreen from './src/screens/FavoritesScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import CheckoutScreen from './src/screens/CheckoutScreen';
import OrderSuccessScreen from './src/screens/OrderSuccessScreen';
import RestaurantMenuScreen from './src/screens/RestaurantMenuScreen'; 
import MealDetailsScreen from './src/screens/MealDetailsScreen'; 
import NotificationsScreen from './src/screens/NotificationsScreen'; 
import TrackOrderScreen from './src/screens/TrackOrderScreen';
import SeeAllScreen from './src/screens/SeeAllScreen'; 
import OrderHistoryScreen from './src/screens/OrderHistoryScreen';
import AddressScreen from './src/screens/AddressScreen';
import PaymentMethodsScreen from './src/screens/PaymentMethodsScreen';
import SupportScreen from './src/screens/SupportScreen';

// Ignore warnings
LogBox.ignoreLogs(['Require cycle:', 'Notifications.removeNotificationSubscription']);

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();
const navigationRef = createNavigationContainerRef(); 

// 🏠 MAIN TABS (Bottom Bar)
function MainTabs() {
  const { favorites = [] } = useContext(FavoritesContext) || {};
  const { cartItems = [] } = useContext(CartContext) || {};
  const { unreadCount = 0 } = useContext(NotificationContext) || {};

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarShowLabel: true,
        tabBarActiveTintColor: '#00B14F', 
        tabBarInactiveTintColor: '#97A1A7',
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600', marginBottom: 5 },
        tabBarStyle: { 
          height: 75, paddingTop: 8, paddingBottom: 8, 
          borderTopLeftRadius: 20, borderTopRightRadius: 20, 
          backgroundColor: '#FFF', elevation: 10, position: 'absolute', bottom: 0 
        },
        tabBarIcon: ({ color, focused }) => {
          let iconName;
          let size = focused ? 28 : 26;
          
          if (route.name === 'HomeTab') iconName = focused ? 'home' : 'home-outline';
          else if (route.name === 'CartTab') iconName = focused ? 'cart' : 'cart-outline';
          else if (route.name === 'Favorites') iconName = focused ? 'heart' : 'heart-outline';
          else if (route.name === 'Profile') iconName = focused ? 'account' : 'account-outline';
          
          return (
            <View style={{ width: 32, height: 32, alignItems: 'center', justifyContent: 'center' }}>
              <MaterialCommunityIcons name={iconName} size={size} color={color} />
              
              {route.name === 'Favorites' && (
                <View style={{ position: 'absolute', top: -5, right: -8 }}>
                  <AnimatedCartBadge count={favorites.length} />
                </View>
              )}
              
              {route.name === 'CartTab' && (
                  <View style={{ position: 'absolute', top: -5, right: -8 }}>
                   <AnimatedCartBadge count={cartItems.length} />
                  </View>
              )}

              {route.name === 'Profile' && unreadCount > 0 && (
                  <View style={{ position: 'absolute', top: 0, right: 0, width:10, height:10, borderRadius:5, backgroundColor:'red'}} />
              )}
            </View>
          );
        },
      })}
    >
      <Tab.Screen name="HomeTab" component={HomeScreen} options={{ title: 'Home' }} />
      <Tab.Screen name="Favorites" component={FavoritesScreen} options={{ title: 'Saved' }} />
      <Tab.Screen 
        name="CartTab" 
        component={View} 
        options={{ title: 'Cart' }} 
        listeners={({ navigation }) => ({
            tabPress: (e) => {
                e.preventDefault();
                navigation.navigate('Cart'); 
            },
        })}
      />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

// 🧭 NAVIGATION CONTROLLER
function NavigationRoot() {
  const { isLoading } = useContext(AuthContext); 
  const { activeOrderId } = useContext(CartContext); 

  useEffect(() => {
    if (!isLoading && activeOrderId && navigationRef.isReady()) {
       setTimeout(() => {
           navigationRef.navigate('TrackOrder', { orderId: activeOrderId });
       }, 500);
    }
  }, [isLoading, activeOrderId]);

  if (isLoading) {
    return (
      <View style={{flex:1, justifyContent:'center', alignItems:'center', backgroundColor: '#00B14F'}}>
         <ActivityIndicator size="large" color="#FFF" />
      </View>
    );
  }

  return (
    <NavigationContainer ref={navigationRef}>
      <Stack.Navigator initialRouteName="Splash" screenOptions={{ headerShown: false }}>
        
        {/* === PUBLIC / GUEST SCREENS === */}
        <Stack.Screen name="Splash" component={SplashScreen} />
        <Stack.Screen name="Onboarding" component={OnboardingScreen} />
        <Stack.Screen name="LocationPermission" component={LocationPermissionScreen} />
        <Stack.Screen name="ManualLocation" component={ManualLocationScreen} />
        
        <Stack.Screen name="Auth" component={AuthScreen} />

        {/* === MAIN APP === */}
        <Stack.Screen name="MainTabs" component={MainTabs} />

        {/* === GLOBAL SCREENS === */}
        <Stack.Screen name="Cart" component={CartScreen} options={{ presentation: 'modal' }} />
        <Stack.Screen name="Checkout" component={CheckoutScreen} options={{ title: 'Checkout', headerShown: true }} />
        <Stack.Screen name="OrderSuccess" component={OrderSuccessScreen} />
        
        {/* 🚨 EXACT NAME MATCH FIX APPLIED HERE */}
        <Stack.Screen name="RestaurantMenuScreen" component={RestaurantMenuScreen} />
        <Stack.Screen name="MealDetails" component={MealDetailsScreen} />
        <Stack.Screen name="Notifications" component={NotificationsScreen} />
        
        <Stack.Screen name="TrackOrder" component={TrackOrderScreen} />
        <Stack.Screen name="SeeAll" component={SeeAllScreen} /> 
        <Stack.Screen name="OrderHistory" component={OrderHistoryScreen} />
        <Stack.Screen name="Address" component={AddressScreen} />
        <Stack.Screen name="PaymentMethods" component={PaymentMethodsScreen} />
        <Stack.Screen name="Support" component={SupportScreen} />

      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  
  useEffect(() => {
    if(testConnection) testConnection();
  }, []);

  return (
    <AuthProvider>
      <FavoritesProvider>
        <CartProvider>
          <NotificationProvider>
            <PaperProvider>
               <NavigationRoot />
            </PaperProvider>
          </NotificationProvider>
        </CartProvider>
      </FavoritesProvider>
    </AuthProvider>
  );
}