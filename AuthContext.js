import React, { createContext, useState, useContext, useEffect } from 'react';
import { authStateListener, getUserData, loginUser } from './authService';
import { auth } from './firebaseConfig';
import { reload } from 'firebase/auth';

// Create Auth Context
const AuthContext = createContext({});

// Auth Provider Component
export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [userData, setUserData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    const unsubscribe = authStateListener(async (firebaseUser) => {
      if (firebaseUser) {
        // 🔥 CRITICAL FIX: Reload user to get latest verification status
        try {
          await reload(firebaseUser);
        } catch (error) {
          console.error('Error reloading user in AuthContext:', error);
        }
        
        // User is signed in
        setUser(firebaseUser);
        setIsAuthenticated(true);

        // Get additional user data from Firestore
        const result = await getUserData(firebaseUser.uid);
        if (result.success) {
          setUserData(result.userData);
        }
      } else {
        // User is signed out
        setUser(null);
        setUserData(null);
        setIsAuthenticated(false);
      }
      setIsLoading(false);
    });

    // Cleanup subscription
    return unsubscribe;
  }, []);

  // New login function added here
  const login = async (email, password) => {
    const result = await loginUser(email, password);
    if (result.success) {
      setUser(result.user);
      setIsAuthenticated(true);
      const dataResult = await getUserData(result.user.uid);
      if (dataResult.success) setUserData(dataResult.userData);
    } else {
      throw new Error(result.error);
    }
  };

  // Enhanced refreshUser function
  const refreshUser = async () => {
    try {
      if (auth.currentUser) {
        await reload(auth.currentUser);
        // Update the user state with the refreshed user object
        setUser({ ...auth.currentUser });
        console.log('✅ User refreshed, emailVerified:', auth.currentUser.emailVerified);
      }
    } catch (error) {
      console.error('Error refreshing user:', error);
    }
  };

  const value = {
    user,
    userData,
    isLoading,
    isAuthenticated,
    setUserData,
    login,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// Custom hook to use Auth Context
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};