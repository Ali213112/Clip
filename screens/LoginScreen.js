import { BlurView } from 'expo-blur';
import React, { useState, useContext } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  useWindowDimensions,
  SafeAreaView,
  Alert,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const navigation = useNavigation();
  const { width, height } = useWindowDimensions(); // Dynamic dimensions
  
  // Import useAuth inside the component to avoid circular import
  const { useAuth } = require('../AuthContext');
  const { login } = useAuth();

  const handleLogin = async () => {
    try {
      await login(email, password);
      // Optional: navigate to Home screen after login
      // navigation.navigate('Home');
    } catch (error) {
      Alert.alert('Login Failed', error.message);
    }
  };

  // Smart card width calculation
  const getCardWidth = () => {
    if (Platform.OS === 'web') {
      if (width > 1200) return 400; // Large desktop - fixed width
      if (width > 768) return 450;  // Desktop - fixed width
      if (width > 480) return width * 0.7; // Tablet - percentage
      return width * 0.85; // Mobile web - original
    }
    return width * 0.85; // Mobile app - keep original
  };

  const dynamicStyles = StyleSheet.create({
    cardBox: {
      width: getCardWidth(),
      padding: 30,
      borderRadius: 24,
      backgroundColor: 'rgba(255, 255, 255, 0.95)',
      elevation: 20,
      shadowColor: '#000',
      shadowOffset: {
        width: 0,
        height: 10,
      },
      shadowOpacity: 0.15,
      shadowRadius: 20,
    },
  });

  return (
    <LinearGradient
      colors={['#9945FF', '#14F195']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.gradient}
    >
      <SafeAreaView style={styles.container}>
        <View style={dynamicStyles.cardBox}>
          <Text style={styles.title}>Log in</Text>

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

          <TouchableOpacity style={styles.loginButton} onPress={handleLogin}>
            <LinearGradient
              colors={['#9945FF', '#14F195']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.loginGradient}
            >
              <Text style={styles.loginText}>Log in</Text>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => navigation.navigate('Register')}>
            <Text style={styles.linkText}>
              New to Clip? <Text style={styles.link}>Sign up</Text>
            </Text>
          </TouchableOpacity>
        </View>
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
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
    color: '#333',
    marginBottom: 30,
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  input: {
    backgroundColor: 'rgba(0, 0, 0, 0.05)',
    color: '#333',
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 16,
    marginBottom: 20,
    fontSize: 16,
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.1)',
  },
  loginButton: {
    marginBottom: 20,
    borderRadius: 16,
    overflow: 'hidden',
    elevation: 8,
    shadowColor: '#9945FF',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  loginGradient: {
    paddingVertical: 16,
    alignItems: 'center',
    borderRadius: 16,
  },
  loginText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 18,
    letterSpacing: 0.5,
  },
  linkText: {
    color: 'rgba(0, 0, 0, 0.7)',
    textAlign: 'center',
    marginTop: 10,
    fontSize: 16,
  },
  link: {
    color: '#14F195',
    fontWeight: '700',
  },
});