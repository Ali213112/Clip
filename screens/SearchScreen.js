import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ActivityIndicator, FlatList, Dimensions, Image } from 'react-native';
import { Video } from 'expo-av';
import GlassBackground from '../components/glassbackground';
import { RFValue } from 'react-native-responsive-fontsize';

// Firestore imports
import { getFirestore, collection, query, where, getDocs, or } from 'firebase/firestore';
import { app as firebaseApp } from '../firebaseConfig';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

export default function SearchScreen() {
  const [searchTag, setSearchTag] = useState('');
  const [searching, setSearching] = useState(false);
  const [videos, setVideos] = useState([]);
  const [error, setError] = useState('');
  const [searched, setSearched] = useState(false);
  const [playingVideo, setPlayingVideo] = useState(null);

  const handleSearch = async () => {
    setError('');
    setVideos([]);
    setSearched(false);
    setPlayingVideo(null);

    let tag = searchTag.trim();
    if (!tag) {
      setError('Please enter a tag to search.');
      return;
    }

    // Remove leading "#" if present
    const tagWithoutHash = tag.startsWith('#') ? tag.slice(1) : tag;
    const tagWithHash = `#${tagWithoutHash}`;

    setSearching(true);

    try {
      const db = getFirestore(firebaseApp);
      const videosRef = collection(db, 'videos');
      
      // Get all videos first, then filter on client side for multiple tags support
      const querySnapshot = await getDocs(videosRef);
      const foundVideos = [];
      
      querySnapshot.forEach((doc) => {
        const data = doc.data();
        const videoTag = data.tag || '';
        
        // Check if the tag contains our search term (supports multiple tags)
        if (videoTag.toLowerCase().includes(tagWithoutHash.toLowerCase()) || 
            videoTag.toLowerCase().includes(tagWithHash.toLowerCase())) {
          foundVideos.push({ id: doc.id, ...data });
        }
      });

      setVideos(foundVideos);
      setSearched(true);
    } catch (err) {
      setError('Something went wrong. Please try again.');
      console.log('Search error:', err);
    } finally {
      setSearching(false);
    }
  };

  const handleVideoPress = (videoId) => {
    setPlayingVideo(playingVideo === videoId ? null : videoId);
  };

  const renderVideoClip = ({ item, index }) => {
    const isPlaying = playingVideo === item.id;
    const clipWidth = (screenWidth - 48) / 2; // 2 columns with padding
    const clipHeight = clipWidth * 1.4; // Aspect ratio similar to profile page

    return (
      <TouchableOpacity 
        style={[styles.clipContainer, { width: clipWidth, height: clipHeight }]}
        onPress={() => handleVideoPress(item.id)}
        activeOpacity={0.8}
      >
        {isPlaying ? (
          <Video
            source={{ uri: `https://gateway.lighthouse.storage/ipfs/${item.cid}` }}
            style={styles.videoPlayer}
            useNativeControls={false}
            resizeMode="cover"
            shouldPlay={true}
            isLooping={true}
          />
        ) : (
          <View style={styles.thumbnailContainer}>
            <Video
              source={{ uri: `https://gateway.lighthouse.storage/ipfs/${item.cid}` }}
              style={styles.videoPlayer}
              useNativeControls={false}
              resizeMode="cover"
              shouldPlay={false}
            />
            <View style={styles.playOverlay}>
              <View style={styles.playButton}>
                <Text style={styles.playIcon}>▶</Text>
              </View>
            </View>
          </View>
        )}
        
        <View style={styles.clipInfo}>
          <Text style={styles.clipTag} numberOfLines={1}>
            {item.tag ? (item.tag.startsWith('#') ? item.tag : `#${item.tag}`) : '#notag'}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  const renderContent = () => {
    if (searching) {
      return <ActivityIndicator size="large" color="#fff" style={styles.loader} />;
    }

    if (searched && videos.length === 0) {
      return <Text style={styles.notFound}>No videos found for this tag</Text>;
    }

    if (videos.length > 0) {
      return (
        <FlatList
          data={videos}
          keyExtractor={(item) => item.id}
          renderItem={renderVideoClip}
          numColumns={2}
          contentContainerStyle={styles.videoGrid}
          columnWrapperStyle={styles.row}
          showsVerticalScrollIndicator={false}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
        />
      );
    }

    return null;
  };

  return (
    <GlassBackground>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Search</Text>
          <Text style={styles.subtitle}>Find trending clips and creators here!</Text>
        </View>

        <View style={styles.searchSection}>
          <TextInput
            style={styles.input}
            placeholder="Enter tag (e.g. football or #football)"
            placeholderTextColor="#aaa"
            value={searchTag}
            onChangeText={setSearchTag}
            editable={!searching}
            maxLength={30}
            autoCapitalize="none"
          />
          
          <TouchableOpacity
            style={styles.button}
            onPress={handleSearch}
            disabled={searching}
          >
            <Text style={styles.buttonText}>
              {searching ? 'Searching...' : 'Search'}
            </Text>
          </TouchableOpacity>
          
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>

        <View style={styles.resultsSection}>
          {renderContent()}
        </View>
      </View>
    </GlassBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16,
  },
  header: {
    alignItems: 'center',
    paddingTop: 20,
    paddingBottom: 20,
  },
  title: {
    fontSize: RFValue(28),
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: RFValue(16),
    color: '#CCCCCC',
    textAlign: 'center',
  },
  searchSection: {
    alignItems: 'center',
    paddingBottom: 20,
  },
  input: {
    width: '90%',
    maxWidth: 320,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 12,
    color: '#fff',
    fontSize: RFValue(14),
    marginBottom: 12,
    borderColor: '#90caf9',
    borderWidth: 1,
  },
  button: {
    backgroundColor: '#1A73E8',
    borderRadius: 24,
    paddingVertical: 14,
    paddingHorizontal: 40,
    alignItems: 'center',
    width: '90%',
    maxWidth: 320,
  },
  buttonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: RFValue(16),
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  error: {
    color: '#ff6666',
    marginTop: 10,
    textAlign: 'center',
    fontSize: RFValue(14),
  },
  resultsSection: {
    flex: 1,
    width: '100%',
  },
  loader: {
    marginTop: 40,
  },
  notFound: {
    color: '#ffa726',
    marginTop: 40,
    fontSize: RFValue(16),
    textAlign: 'center',
  },
  videoGrid: {
    paddingBottom: 100,
  },
  row: {
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  separator: {
    height: 16,
  },
  clipContainer: {
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  thumbnailContainer: {
    flex: 1,
    position: 'relative',
  },
  videoPlayer: {
    width: '100%',
    height: '85%',
    backgroundColor: '#000',
  },
  playOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: '15%',
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  playButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(255,255,255,0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  playIcon: {
    color: '#000',
    fontSize: RFValue(20),
    marginLeft: 3,
  },
  clipInfo: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '15%',
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  clipTag: {
    color: '#90caf9',
    fontSize: RFValue(12),
    fontWeight: '600',
    textAlign: 'center',
  },
});