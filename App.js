import React, { useState, useEffect } from 'react';
import { View, Image, StyleSheet, Text, useWindowDimensions, LogBox } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import Icon from 'react-native-vector-icons/Ionicons';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { RFValue } from 'react-native-responsive-fontsize';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from './firebaseConfig'; // adjust path as needed

import { AuthProvider, useAuth } from './AuthContext';

import HomeScreen from './screens/HomeScreen';
import SearchScreen from './screens/SearchScreen';
import UploadScreen from './screens/UploadScreen';
import MessagesScreen from './screens/MessagesScreen';
import ProfileScreen from './screens/ProfileScreen';
import UserProfileScreen from './screens/UserProfileScreen';
import IntroScreen from './screens/IntroScreen';
import LoginScreen from './screens/LoginScreen';
import RegisterScreen from './screens/RegisterScreen';
import VerificationScreen from './screens/VerificationScreen';

// Suppress Firebase Firestore transport warnings - COMPREHENSIVE
LogBox.ignoreLogs([
  '@firebase/firestore',
  'Firestore (12.0.0): WebChannelConnection RPC',
  'WebChannelConnection RPC',
  'transport errored',
  'Name: undefined Message: undefined',
  'Listen\' stream',
  'Write\' stream',
  /.*WebChannelConnection RPC.*/,
  /.*transport errored.*/,
  /.*Firestore \(12\.0\.0\).*/
]);

console.log('🔍 DEBUG IMPORTS:');
console.log('LoginScreen:', LoginScreen);
console.log('RegisterScreen:', RegisterScreen);
console.log('VerificationScreen:', VerificationScreen);
console.log('AuthContext useAuth:', useAuth);

const Tab = createBottomTabNavigator();
const Stack = createStackNavigator();
const avatarUrl = 'https://api.dicebear.com/7.x/thumbs/svg?seed=clipuser';

function TabNavigator() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { user } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);
  const buttonSize = width * 0.13;

  // Listen for unread messages
  useEffect(() => {
    if (!user?.uid) {
      setUnreadCount(0);
      return;
    }

    const messagesQuery = query(
      collection(db, 'messages'),
      where('recipientId', '==', user.uid),
      where('isRead', '==', false)
    );

    const unsubscribe = onSnapshot(messagesQuery, (snapshot) => {
      setUnreadCount(snapshot.docs.length);
    });

    return unsubscribe;
  }, [user?.uid]);

  const uploadButtonStyles = {
    width: buttonSize,
    height: buttonSize,
    borderRadius: buttonSize / 2,
    backgroundColor: '#a855f7',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  };

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarShowLabel: false,
        tabBarStyle: {
          backgroundColor: '#121212',
          height: 60 + insets.bottom,
          borderTopWidth: 0,
          elevation: 0,
          paddingBottom: insets.bottom,
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
        },
        tabBarIcon: ({ focused }) => {
          if (route.name === 'Home') {
            return <Icon name="home-outline" size={24} color={focused ? 'white' : 'gray'} />;
          } else if (route.name === 'Search') {
            return <Icon name="search-outline" size={24} color={focused ? 'white' : 'gray'} />;
          } else if (route.name === 'Upload') {
            return (
              <View style={uploadButtonStyles}>
                <Icon name="add" size={28} color="white" />
              </View>
            );
          } else if (route.name === 'Messages') {
            return (
              <View style={styles.messageIconContainer}>
                <Icon name="mail-outline" size={24} color={focused ? 'white' : 'gray'} />
                {unreadCount > 0 && (
                  <View style={styles.notificationBadge}>
                    <Text style={styles.badgeText}>
                      {unreadCount > 99 ? '99+' : unreadCount.toString()}
                    </Text>
                  </View>
                )}
              </View>
            );
          } else if (route.name === 'Profile') {
            return (
              <Image
                source={{ uri: avatarUrl }}
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 14,
                  borderColor: focused ? 'white' : 'gray',
                  borderWidth: 2,
                }}
              />
            );
          }
        },
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Search" component={SearchScreen} />
      <Tab.Screen name="Upload" component={UploadScreen} />
      <Tab.Screen name="Messages" component={MessagesScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

function AuthStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Register" component={RegisterScreen} />
      <Stack.Screen name="Verification" component={VerificationScreen} />
    </Stack.Navigator>
  );
}

function MainNavigator() {
  const { user, isLoading } = useAuth(); // Added isLoading here

  // Show loading while checking auth state
  if (isLoading) {
    return (
      <View style={styles.centered}>
        <Text style={styles.placeholderText}>Loading...</Text>
      </View>
    );
  }

  if (!user) {
    return <AuthStack />;
  }

  if (!user.emailVerified) {
    return (
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Verification" component={VerificationScreen} />
      </Stack.Navigator>
    );
  }

  // Wrap TabNavigator in a Stack to allow navigation to UserProfile
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="MainTabs" component={TabNavigator} />
      <Stack.Screen name="UserProfile" component={UserProfileScreen} />
    </Stack.Navigator>
  );
}

export default function App() {
  const [showIntro, setShowIntro] = useState(true);

  if (showIntro) {
    return <IntroScreen onFinish={() => setShowIntro(false)} />;
  }

  return (
    <AuthProvider>
      <SafeAreaProvider>
        <NavigationContainer>
          <MainNavigator />
        </NavigationContainer>
      </SafeAreaProvider>
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderText: {
    color: 'white',
    fontSize: RFValue(18),
  },
  messageIconContainer: {
    position: 'relative',
  },
  notificationBadge: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: '#FF3B30',
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: '#121212',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: RFValue(10),
    fontWeight: 'bold',
  },
});