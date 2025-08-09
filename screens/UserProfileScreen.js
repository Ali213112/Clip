import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  Image, 
  ScrollView,
  TouchableOpacity,
  Dimensions,
  RefreshControl,
  FlatList,
  Modal
} from 'react-native';
import { Video } from 'expo-av';
import GlassBackground from '../components/glassbackground';
import { RFValue } from 'react-native-responsive-fontsize';
import { db } from '../firebaseConfig';
import { doc, getDoc, collection, query, where, orderBy, getDocs, onSnapshot } from 'firebase/firestore';
import { useRoute, useNavigation } from '@react-navigation/native';

const { width } = Dimensions.get('window');

export default function UserProfileScreen() {
  const [userProfile, setUserProfile] = useState({
    displayName: 'User',
    profilePhoto: '',
    bio: 'No bio available',
    videoCount: 0,
    clipCount: 0,
    videos: []
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isVideoModalVisible, setIsVideoModalVisible] = useState(false);
  const [selectedVideo, setSelectedVideo] = useState(null);
  
  const route = useRoute();
  const navigation = useNavigation();
  const { uid } = route.params;

  // Real-time token listener
  useEffect(() => {
    if (!uid) return;
    const unsub = onSnapshot(doc(db, 'userTokens', uid), (docSnap) => {
      if (docSnap.exists()) {
        setUserProfile((prev) => ({
          ...prev,
          clipCount: docSnap.data().clipTokens || 0
        }));
      }
    });
    return unsub;
  }, [uid]);

  useEffect(() => {
    loadUserProfile();
  }, [uid]);

  // Get video URL from CID stored in Firestore
  const getVideoUrl = (video) => {
    if (video.cid) {
      return `https://gateway.lighthouse.storage/ipfs/${video.cid}`;
    }
    return null;
  };

  const handleVideoPress = (item) => {
    setSelectedVideo(item);
    setIsVideoModalVisible(true);
  };

  const handleCloseVideoModal = () => {
    setIsVideoModalVisible(false);
    setSelectedVideo(null);
  };

  const loadUserProfile = async () => {
    setLoading(!refreshing); // Don't show loading if refreshing
    
    try {
      // Fetch user's profile data
      const userDocRef = doc(db, 'users', uid);
      const userDoc = await getDoc(userDocRef);
      
      // Fetch user's videos from Firestore
      const videosQuery = query(
        collection(db, 'videos'), 
        where('uploaderId', '==', uid),
        orderBy('uploadedAt', 'desc')
      );
      
      const videosSnapshot = await getDocs(videosQuery);
      const userVideos = [];
      
      videosSnapshot.forEach((doc) => {
        userVideos.push({
          id: doc.id,
          ...doc.data()
        });
      });

      // Fetch the up-to-date clip token count from userTokens
      let clipTokens = 0;
      const userTokensDoc = await getDoc(doc(db, 'userTokens', uid));
      if (userTokensDoc.exists()) {
        clipTokens = userTokensDoc.data().clipTokens || 0;
      }
      
      if (userDoc.exists()) {
        const userData = userDoc.data();
        setUserProfile({
          displayName: userData.displayName || userData.username || userData.email?.split('@')[0] || 'User',
          profilePhoto: userData.profileImageURL || '',
          bio: userData.bio || 'No bio available',
          videoCount: userVideos.length,
          clipCount: clipTokens,
          videos: userVideos
        });
      } else {
        setUserProfile({
          displayName: 'User Not Found',
          profilePhoto: '',
          bio: 'This user does not exist',
          videoCount: userVideos.length,
          clipCount: clipTokens,
          videos: userVideos
        });
      }
    } catch (error) {
      console.error('Error loading user profile:', error);
      setUserProfile({
        displayName: 'Error',
        profilePhoto: '',
        bio: 'Unable to load profile',
        videoCount: 0,
        clipCount: 0,
        videos: []
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadUserProfile();
  };

  if (loading) {
    return (
      <GlassBackground>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      </GlassBackground>
    );
  }

  return (
    <GlassBackground>
      <ScrollView 
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#8B5CF6"
            colors={["#8B5CF6"]}
          />
        }
      >
        {/* Back Button */}
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          activeOpacity={0.8}
        >
          <Text style={styles.backButtonText}>← Back</Text>
        </TouchableOpacity>

        <View style={styles.content}>
          {/* Profile Photo */}
          <View style={styles.profilePhotoContainer}>
            {userProfile.profilePhoto ? (
              <Image 
                source={{ uri: userProfile.profilePhoto }} 
                style={styles.profilePhoto}
                resizeMode="cover"
              />
            ) : (
              <View style={styles.defaultProfilePhoto}>
                <Text style={styles.defaultPhotoText}>
                  {userProfile.displayName.charAt(0).toUpperCase()}
                </Text>
              </View>
            )}
          </View>

          {/* Username with @ symbol */}
          <Text style={styles.atSymbol}>@</Text>
          <Text style={styles.username}>{userProfile.displayName}</Text>

          {/* Stats Container */}
          <View style={styles.statsContainer}>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{userProfile.videoCount}</Text>
              <Text style={styles.statLabel}>Videos</Text>
            </View>
            
            <View style={styles.statDivider} />
            
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{userProfile.clipCount}</Text>
              <Text style={styles.statLabel}>CLIP</Text>
            </View>
          </View>

          {/* Bio Text */}
          <Text style={styles.bioText}>{userProfile.bio}</Text>

          {/* Videos Grid */}
          <View style={styles.videosContainer}>
            {userProfile.videos && userProfile.videos.length > 0 ? (
              <FlatList
                data={userProfile.videos}
                numColumns={3}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => (
                  <TouchableOpacity 
                    style={styles.videoGridItem}
                    onPress={() => handleVideoPress(item)}
                    activeOpacity={0.8}
                  >
                    <View style={styles.videoThumbnailContainer}>
                      {/* Use Video component as thumbnail with poster */}
                      <Video
                        source={{ uri: getVideoUrl(item) }}
                        style={styles.videoThumbnail}
                        resizeMode="cover"
                        shouldPlay={false}
                        isLooping={false}
                        isMuted={true}
                        useNativeControls={false}
                        posterStyle={styles.videoThumbnail}
                      />
                      {/* Play icon overlay */}
                      <View style={styles.playIconOverlay}>
                        <Text style={styles.playIcon}>▶️</Text>
                      </View>
                      {/* Video info overlay */}
                      <View style={styles.videoInfoOverlay}>
                        <Text style={styles.videoTag} numberOfLines={1}>
                          {item.tag || item.caption || '📹'}
                        </Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                )}
                contentContainerStyle={styles.videosGrid}
                showsVerticalScrollIndicator={false}
                scrollEnabled={false}
              />
            ) : (
              <View style={styles.noVideosContainer}>
                <Text style={styles.noVideosText}>No videos yet.</Text>
              </View>
            )}
          </View>
        </View>
      </ScrollView>

      {/* Video Player Modal */}
      <Modal
        visible={isVideoModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={handleCloseVideoModal}
      >
        <View style={styles.videoModalOverlay}>
          <TouchableOpacity
            style={styles.videoModalCloseButton}
            onPress={handleCloseVideoModal}
          >
            <Text style={styles.videoModalCloseText}>✕</Text>
          </TouchableOpacity>
          {selectedVideo && (
            <Video
              source={{ uri: getVideoUrl(selectedVideo) }}
              rate={1.0}
              volume={1.0}
              isMuted={false}
              resizeMode="contain"
              shouldPlay
              useNativeControls
              style={styles.fullScreenVideo}
            />
          )}
        </View>
      </Modal>
    </GlassBackground>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: RFValue(16),
    color: '#FFFFFF',
  },
  backButton: {
    position: 'absolute',
    top: 50,
    left: 20,
    zIndex: 10,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  backButtonText: {
    color: '#FFFFFF',
    fontSize: RFValue(16),
    fontWeight: '600',
  },
  scrollContainer: {
    flexGrow: 1,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 100,
  },
  profilePhotoContainer: {
    marginBottom: 20,
    alignItems: 'center',
  },
  profilePhoto: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 3,
    borderColor: '#8B5CF6',
  },
  defaultProfilePhoto: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#8B5CF6',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#8B5CF6',
  },
  defaultPhotoText: {
    fontSize: RFValue(32),
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  atSymbol: {
    fontSize: RFValue(14),
    color: '#FFFFFF',
    marginBottom: 5,
  },
  username: {
    fontSize: RFValue(22),
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 20,
  },
  statsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 30,
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: RFValue(24),
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: RFValue(14),
    color: '#CCCCCC',
    fontWeight: '500',
  },
  statDivider: {
    width: 1,
    height: 40,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    marginHorizontal: 30,
  },
  bioText: {
    fontSize: RFValue(16),
    color: '#CCCCCC',
    textAlign: 'center',
    lineHeight: 22,
    paddingHorizontal: 20,
    marginBottom: 30,
  },
  videosContainer: {
    flex: 1,
    width: '100%',
    marginTop: 20,
  },
  videosGrid: {
    paddingHorizontal: 10,
  },
  videoGridItem: {
    flex: 1,
    margin: 1,
    aspectRatio: 9/16, // Instagram reel aspect ratio
    maxWidth: (width - 58) / 3, // 3 columns with margins
  },
  videoThumbnailContainer: {
    flex: 1,
    backgroundColor: '#000',
    borderRadius: 8,
    overflow: 'hidden',
    position: 'relative',
  },
  videoThumbnail: {
    width: '100%',
    height: '100%',
    backgroundColor: '#111',
  },
  playIconOverlay: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: [{ translateX: -12 }, { translateY: -12 }],
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    borderRadius: 12,
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  playIcon: {
    fontSize: 12,
    color: '#fff',
  },
  videoInfoOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  videoTag: {
    color: '#FFFFFF',
    fontSize: RFValue(10),
    fontWeight: '600',
    textAlign: 'center',
  },
  noVideosContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  noVideosText: {
    fontSize: RFValue(16),
    color: '#999999',
    fontWeight: '500',
  },
  // Video Modal Styles
  videoModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.95)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoModalCloseButton: {
    position: 'absolute',
    top: 50,
    right: 20,
    zIndex: 10,
    backgroundColor: 'rgba(0,0,0,0.7)',
    borderRadius: 20,
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoModalCloseText: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
  },
  fullScreenVideo: {
    width: width * 0.9,
    height: width * 1.4,
    backgroundColor: '#000',
    borderRadius: 12,
  },
});