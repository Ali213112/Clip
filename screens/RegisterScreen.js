import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';

import { registerUser } from '../authService';
import { useAuth } from '../AuthContext';

import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { RFValue } from 'react-native-responsive-fontsize';

const { width } = Dimensions.get('window');

export default function RegisterScreen() {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const navigation = useNavigation();
  const { setUserData } = useAuth();

  const handleRegister = async () => {
    if (!username || !email || !password) {
      Alert.alert('Error', 'Please fill in all fields.');
      return;
    }

    try {
      const result = await registerUser(email, username, password);
      if (result.success) {
        Alert.alert(
          'Success',
          'Verification email sent. Please check your inbox.',
          [{ text: 'OK', onPress: () => navigation.navigate('Verification') }]
        );
        setUserData({ email, username });
      } else {
        Alert.alert('Registration Failed', result.error);
      }
    } catch (error) {
      console.error('Register error:', error);
      Alert.alert('Error', 'Something went wrong. Please try again.');
    }
  };

  return (
    <LinearGradient
      colors={['#9945FF', '#14F195', '#9945FF']}
      locations={[0, 0.5, 1]}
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
            <View style={styles.cardBox}>
              <Text style={styles.title}>Sign up</Text>

              <TextInput
                style={styles.input}
                placeholder="Username"
                placeholderTextColor="rgba(0,0,0,0.5)"
                value={username}
                onChangeText={setUsername}
              />
              <TextInput
                style={styles.input}
                placeholder="Email"
                placeholderTextColor="rgba(0,0,0,0.5)"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
              />
              <TextInput
                style={styles.input}
                placeholder="Password"
                placeholderTextColor="rgba(0,0,0,0.5)"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
              />

              <TouchableOpacity style={styles.registerButton} onPress={handleRegister}>
                <LinearGradient
                  colors={['#9945FF', '#14F195']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.registerGradient}
                >
                  <Text style={styles.registerText}>Register</Text>
                </LinearGradient>
              </TouchableOpacity>

              <TouchableOpacity onPress={() => navigation.navigate('Login')}>
                <Text style={styles.linkText}>
                  Already registered? <Text style={styles.link}>Log in</Text>
                </Text>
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
  cardBox: {
    width: width > 768 ? 400 : wp('90%'),
    maxWidth: 450,
    padding: width > 768 ? 40 : hp('3%'),
    borderRadius: width > 768 ? 28 : wp('6%'),
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    elevation: 20,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 10,
    },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    alignSelf: 'center',
  },
  title: {
    fontSize: width > 768 ? 36 : RFValue(28),
    fontWeight: '700',
    color: '#333',
    marginBottom: width > 768 ? 35 : hp('2.5%'),
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  input: {
    backgroundColor: 'rgba(0, 0, 0, 0.05)',
    color: '#333',
    borderRadius: width > 768 ? 18 : wp('4%'),
    paddingHorizontal: width > 768 ? 24 : wp('5%'),
    paddingVertical: width > 768 ? 18 : hp('2%'),
    marginBottom: width > 768 ? 24 : hp('2%'),
    fontSize: width > 768 ? 18 : RFValue(16),
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.1)',
    minHeight: width > 768 ? 56 : hp('6.5%'),
  },
  registerButton: {
    marginBottom: width > 768 ? 24 : hp('2%'),
    borderRadius: width > 768 ? 18 : wp('4%'),
    overflow: 'hidden',
    elevation: 8,
    shadowColor: '#9945FF',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    minHeight: width > 768 ? 56 : hp('6.5%'),
  },
  registerGradient: {
    paddingVertical: width > 768 ? 18 : hp('2%'),
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: width > 768 ? 18 : wp('4%'),
    minHeight: width > 768 ? 56 : hp('6.5%'),
  },
  registerText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: width > 768 ? 20 : RFValue(18),
    letterSpacing: 0.5,
  },
  linkText: {
    color: 'rgba(0, 0, 0, 0.7)',
    textAlign: 'center',
    marginTop: width > 768 ? 15 : hp('1.5%'),
    fontSize: width > 768 ? 18 : RFValue(16),
  },
  link: {
    color: '#14F195',
    fontWeight: '700',
  },
});