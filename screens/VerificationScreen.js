import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  Alert,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';

import { auth } from '../firebaseConfig';
import { reload, sendEmailVerification, onAuthStateChanged } from 'firebase/auth';
import { useAuth } from '../AuthContext'; // Import useAuth

import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { RFValue } from 'react-native-responsive-fontsize';

export default function VerificationScreen() {
  const [loading, setLoading] = useState(false);
  const navigation = useNavigation();
  const { refreshUser } = useAuth(); // Get refreshUser from AuthContext

  const checkVerificationStatus = async () => {
    try {
      if (auth.currentUser) {
        await reload(auth.currentUser);
        if (auth.currentUser.emailVerified) {
          // Call refreshUser to update the AuthContext
          await refreshUser();
          Alert.alert('Success', 'Email verified! You will be redirected to the home screen.');
          // MainNavigator will handle navigation automatically
        }
      }
    } catch (error) {
      console.error('Auto-check error:', error);
    }
  };

  useEffect(() => {
    // Set up auth state listener for real-time updates
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        try {
          await reload(user);
          if (user.emailVerified) {
            // Call refreshUser to update the AuthContext
            await refreshUser();
            Alert.alert('Success', 'Email verified! You will be redirected to the home screen.');
            // MainNavigator will handle navigation automatically
          }
        } catch (error) {
          console.error('Auth state change error:', error);
        }
      }
    });

    // Also keep the interval check as backup
    const interval = setInterval(checkVerificationStatus, 3000); // Check every 3 seconds
    
    return () => {
      unsubscribe();
      clearInterval(interval);
    };
  }, [refreshUser]); // Add refreshUser to dependencies

  const handleVerify = async () => {
    try {
      setLoading(true);
      if (auth.currentUser) {
        await reload(auth.currentUser);
        if (auth.currentUser.emailVerified) {
          // Call refreshUser to update the AuthContext
          await refreshUser();
          Alert.alert('Success', 'Email verified! You will be redirected to the home screen.');
          // MainNavigator will handle navigation automatically
        } else {
          Alert.alert(
            'Not Verified',
            'Your email is not verified yet. Please check your inbox and click the verification link.'
          );
        }
      }
    } catch (error) {
      console.error('Manual verification error:', error);
      Alert.alert('Error', 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendEmail = async () => {
    try {
      setLoading(true);
      if (auth.currentUser) {
        await sendEmailVerification(auth.currentUser);
        Alert.alert('Email Sent', 'Verification email has been resent.');
      }
    } catch (error) {
      console.error('Resend error:', error);
      Alert.alert('Error', 'Could not resend email. Try again later.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <LinearGradient
      colors={['#A18CD1', '#5ED7C6']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.gradient}
    >
      <SafeAreaView style={styles.container}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContainer}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.glassBox}>
              <Text style={styles.title}>Verify Email</Text>
              <Text style={styles.subtitle}>
                Please check your inbox and click the link we sent to verify your email address.
              </Text>

              <TouchableOpacity
                style={styles.verifyButton}
                onPress={handleVerify}
                disabled={loading}
              >
                <LinearGradient
                  colors={['#C471F5', '#49D49D']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.verifyGradient}
                >
                  <Text style={styles.verifyText}>
                    {loading ? 'Checking...' : 'I Verified My Email'}
                  </Text>
                </LinearGradient>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.resendButton}
                onPress={handleResendEmail}
                disabled={loading}
              >
                <Text style={styles.resendText}>Resend Verification Email</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradient: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: hp('2%'),
  },
  glassBox: {
    width: wp('85%'),
    padding: hp('3%'),
    borderRadius: wp('5%'),
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderColor: 'rgba(255,255,255,0.2)',
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 10,
  },
  title: {
    fontSize: RFValue(26),
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: hp('2%'),
    textAlign: 'center',
  },
  subtitle: {
    color: '#fff',
    textAlign: 'center',
    marginBottom: hp('3%'),
    fontSize: RFValue(14),
    opacity: 0.9,
  },
  verifyButton: {
    borderRadius: wp('3%'),
    overflow: 'hidden',
  },
  verifyGradient: {
    paddingVertical: hp('2%'),
    alignItems: 'center',
    borderRadius: wp('3%'),
  },
  verifyText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: RFValue(16),
  },
  resendButton: {
    marginTop: hp('2%'),
    backgroundColor: '#8e44ad',
    borderRadius: wp('3%'),
    paddingVertical: hp('1.6%'),
    alignItems: 'center',
  },
  resendText: {
    color: '#fff',
    fontSize: RFValue(14),
    fontWeight: 'bold',
  },
});