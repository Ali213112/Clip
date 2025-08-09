import { initializeApp } from 'firebase/app';
import { getAuth, initializeAuth, getReactNativePersistence } from 'firebase/auth';
import { getFirestore, enableNetwork, disableNetwork } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey:  "AIzaSyD1w8UIQ5zosC-5iip1g0Tg6llgsNK4PYE",
  authDomain:  "clip-2cdfe.firebaseapp.com",
  projectId: "clip-2cdfe",
  storageBucket: "clip-2cdfe.firebasestorage.app",
  messagingSenderId: "311785717980",
  appId:"1:311785717980:web:f68888bb5f5e0349f07419",
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Auth with AsyncStorage persistence
let auth;
try {
  auth = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage)
  });
} catch (error) {
  // If already initialized, get the existing instance
  auth = getAuth(app);
}

// Initialize Firestore Database
const db = getFirestore(app);

// Initialize Firebase Storage
const storage = getStorage(app);

// Enable network for Firestore (helps with offline issues)
const initializeFirestore = async () => {
  try {
    await enableNetwork(db);
    console.log('Firestore network enabled');
  } catch (error) {
    console.log('Firestore network enable failed:', error);
  }
};

// Call this when app starts
initializeFirestore();

// Export named exports for easy importing
export { auth, db, storage, app };