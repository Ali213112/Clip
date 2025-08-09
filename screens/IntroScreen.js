// screens/IntroScreen.js
import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function IntroScreen({ onFinish }) {
  const clipFade = useRef(new Animated.Value(0)).current;
  const quoteFade = useRef(new Animated.Value(0)).current;

  const { width, height } = useWindowDimensions(); // ✅ More responsive than static Dimensions

  // Better responsive font sizing for web and mobile
  const getTitleSize = () => {
    if (Platform.OS === 'web') {
      if (width > 1200) return 120; // Large desktop
      if (width > 768) return 100;  // Desktop/tablet
      if (width > 480) return 80;   // Small tablet
      return 60; // Mobile web
    }
    return width * 0.16; // Mobile app - keep original scaling
  };

  const getSubtitleSize = () => {
    if (Platform.OS === 'web') {
      if (width > 1200) return 24; // Large desktop
      if (width > 768) return 20;  // Desktop/tablet
      if (width > 480) return 18;  // Small tablet
      return 16; // Mobile web
    }
    return width * 0.045; // Mobile app - keep original scaling
  };

  useEffect(() => {
    Animated.sequence([
      Animated.timing(clipFade, {
        toValue: 1,
        duration: 1000,
        useNativeDriver: true,
      }),
      Animated.timing(quoteFade, {
        toValue: 1,
        duration: 1000,
        delay: 200,
        useNativeDriver: true,
      }),
    ]).start();

    const timer = setTimeout(() => {
      onFinish();
    }, 3500);

    return () => clearTimeout(timer);
  }, []);

  // Use regular View on web, SafeAreaView on mobile
  const SafeContainer = Platform.OS === 'web' ? View : SafeAreaView;

  return (
    <LinearGradient
      colors={['#a18cd1', '#6499e9', '#84fab0']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.gradient}
    >
      <SafeContainer style={styles.safeArea}>
        <View style={styles.center}>
          <Animated.Text
            style={[
              styles.title,
              { opacity: clipFade, fontSize: getTitleSize() },
            ]}
          >
            CLIP
          </Animated.Text>
          <Animated.Text
            style={[
              styles.subtitle,
              { opacity: quoteFade, fontSize: getSubtitleSize() },
            ]}
          >
            Freedom meets ownership
          </Animated.Text>
        </View>
      </SafeContainer>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradient: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontWeight: 'bold',
    color: '#fff',
    letterSpacing: 4,
    textShadowColor: 'rgba(0,0,0,0.3)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 4,
  },
  subtitle: {
    marginTop: 10,
    color: '#fff',
    opacity: 0.9,
    textAlign: 'center',
  },
});