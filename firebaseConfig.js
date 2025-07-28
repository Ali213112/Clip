import { initializeApp } from 'firebase/app';
import { getAuth, initializeAuth, getReactNativePersistence } from 'firebase/auth';
import { getFirestore, initializeFirestore, connectFirestoreEmulator } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyD1w8UIQ5zosC-5iip1g0Tg6llgsNK4PYE",
  authDomain: "clip-2cdfe.firebaseapp.com",
  projectId: "clip-2cdfe",
  storageBucket: "clip-2cdfe.firebasestorage.app",
  messagingSenderId: "311785717980",
  appId: "1:311785717980:web:f68888bb5f5e0349f07419",
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Auth with AsyncStorage persistence
const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage)
});

// Initialize Firestore with better error handling for React Native
let db;
try {
  // Use regular getFirestore() instead of initializeFirestore for Expo
  db = getFirestore(app);
} catch (error) {
  console.log('Error initializing Firestore:', error);
  db = getFirestore(app);
}

// Additional configuration for better React Native compatibility
if (__DEV__) {
  // More aggressive suppression of Firebase transport warnings
  const originalConsoleWarn = console.warn;
  console.warn = (...args) => {
    const message = args[0];
    if (
      message &&
      typeof message === 'string' &&
      (message.includes('WebChannelConnection RPC') ||
       message.includes('transport errored') ||
       message.includes('@firebase/firestore') ||
       message.includes('Firestore (12.0.0)'))
    ) {
      return; // Completely suppress these warnings
    }
    originalConsoleWarn(...args);
  };
}

// Initialize Firebase Storage
const storage = getStorage(app);

export { auth, db, storage };