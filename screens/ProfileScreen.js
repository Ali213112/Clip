import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  Image, 
  TouchableOpacity, 
  ScrollView, 
  Modal, 
  TextInput, 
  Alert,
  Dimensions,
  FlatList,
  AppState
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import GlassBackground from '../components/glassbackground';
import { RFValue } from 'react-native-responsive-fontsize';
import { db } from '../firebaseConfig';
import { doc, setDoc, getDoc, collection, query, where, orderBy, getDocs, onSnapshot } from 'firebase/firestore';
import { useAuth } from '../AuthContext';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';
import { Video } from 'expo-av';

const { width } = Dimensions.get('window');
const CLOUDINARY_CLOUD_NAME = 'diisa9f8d';
const CLOUDINARY_UPLOAD_PRESET = 'react_native_uploads';

export default function ProfileScreen() {
  const [userProfile, setUserProfile] = useState({
    displayName: 'welcome',
    profilePhoto: '',
    bio: 'View and manage your content here!',
    videoCount: 0,
    clipCount: 0,
    videos: []
  });
  const [loading, setLoading] = useState(true);
  const [isEditModalVisible, setIsEditModalVisible] = useState(false);
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editBio, setEditBio] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [walletAddress, setWalletAddress] = useState(null);

  const [isVideoModalVisible, setIsVideoModalVisible] = useState(false);
  const [selectedVideo, setSelectedVideo] = useState(null);

  const { user, isAuthenticated } = useAuth();

  // Listen for Phantom wallet deep link
  useEffect(() => {
    const handleDeepLink = (event) => {
      const url = event.url || event;
      if (url && url.startsWith('web3video://')) {
        const parsed = Linking.parse(url);
        if (parsed.queryParams && parsed.queryParams.public_key) {
          setWalletAddress(parsed.queryParams.public_key);
          Alert.alert('Wallet Connected!', `Address: ${parsed.queryParams.public_key}`);
        }
      }
    };
    const subscription = Linking.addEventListener('url', handleDeepLink);
    Linking.getInitialURL().then((url) => {
      if (url) handleDeepLink(url);
    });
    return () => {
      subscription.remove();
    };
  }, []);

  // Realtime updates for clip tokens (instant update)
  useEffect(() => {
    if (!user?.uid) return;
    const unsub = onSnapshot(doc(db, 'userTokens', user.uid), (docSnap) => {
      if (docSnap.exists()) {
        setUserProfile((prev) => ({
          ...prev,
          clipCount: docSnap.data().clipTokens || 0
        }));
      }
    });
    return unsub;
  }, [user?.uid]);

  // ENHANCED: Real-time listener for user's videos
  useEffect(() => {
    if (!user?.uid) return;
    
    console.log('Setting up real-time video listener for user:', user.uid);
    
    const videosQuery = query(
      collection(db, 'videos'), 
      where('uploaderId', '==', user.uid),
      orderBy('uploadedAt', 'desc')
    );
    
    const unsubscribe = onSnapshot(videosQuery, (snapshot) => {
      console.log('Real-time video update received, docs:', snapshot.docs.length);
      
      const userVideos = [];
      snapshot.forEach((doc) => {
        userVideos.push({
          id: doc.id,
          ...doc.data()
        });
      });
      
      console.log('Updated videos:', userVideos.length);
      
      setUserProfile((prev) => ({
        ...prev,
        videos: userVideos,
        videoCount: userVideos.length
      }));
      
      // Set loading to false once we get first real-time update
      if (loading) {
        setLoading(false);
      }
    }, (error) => {
      console.log('Real-time video listener error:', error);
      // Fallback to manual loading if real-time fails
      if (loading) {
        loadProfile(user.uid, true);
      }
    });
    
    return unsubscribe;
  }, [user?.uid]);

  // Refresh profile data on focus (for profile info like name, bio, photo)
  useFocusEffect(
    React.useCallback(() => {
      if (user?.uid) {
        loadProfileInfo(user.uid);
      }
    }, [user?.uid])
  );

  // Load user profile info ONLY (not videos - handled by real-time listener)
  const loadProfileInfo = async (targetUserId) => {
    try {
      const [cachedDisplayName, cachedBio, cachedImageUrl] = await Promise.all([
        AsyncStorage.getItem(`displayName_${targetUserId}`),
        AsyncStorage.getItem(`bio_${targetUserId}`),
        AsyncStorage.getItem(`profileImage_${targetUserId}`)
      ]);

      // Get instant tokens (from state, or Firestore if not already set)
      let clipTokens = 0;
      const docSnap = await getDoc(doc(db, 'userTokens', targetUserId));
      if (docSnap.exists()) {
        clipTokens = docSnap.data().clipTokens || 0;
      }

      setUserProfile(prev => ({
        ...prev,
        displayName: cachedDisplayName || user?.email?.split('@')[0] || 'welcome',
        profilePhoto: cachedImageUrl || '',
        bio: cachedBio || 'View and manage your content here!',
        clipCount: clipTokens,
        // Keep existing videos and videoCount from real-time listener
      }));
    } catch (error) {
      console.log('Error loading profile info:', error);
    }
  };

  // FALLBACK: Load user profile info and videos (only used if real-time listener fails)
  const loadProfile = async (targetUserId, isOwn = true) => {
    setLoading(true);
    try {
      const [cachedDisplayName, cachedBio, cachedImageUrl] = await Promise.all([
        AsyncStorage.getItem(`displayName_${targetUserId}`),
        AsyncStorage.getItem(`bio_${targetUserId}`),
        AsyncStorage.getItem(`profileImage_${targetUserId}`)
      ]);
      const videosQuery = query(
        collection(db, 'videos'), 
        where('uploaderId', '==', targetUserId),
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

      // Get instant tokens (from state, or Firestore if not already set)
      let clipTokens = 0;
      const docSnap = await getDoc(doc(db, 'userTokens', targetUserId));
      if (docSnap.exists()) {
        clipTokens = docSnap.data().clipTokens || 0;
      }

      setUserProfile({
        displayName: cachedDisplayName || user?.email?.split('@')[0] || 'welcome',
        profilePhoto: cachedImageUrl || '',
        bio: cachedBio || 'View and manage your content here!',
        videoCount: userVideos.length,
        clipCount: clipTokens,
        videos: userVideos
      });
    } catch (error) {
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
    }
  };

  const uploadToCloudinary = async (uri) => {
    const formData = new FormData();
    formData.append('file', {
      uri: uri,
      type: 'image/jpeg',
      name: `profile_${user.uid}_${Date.now()}.jpg`,
    });
    formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
    formData.append('cloud_name', CLOUDINARY_CLOUD_NAME);

    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
      {
        method: 'POST',
        body: formData,
        headers: { 'Content-Type': 'multipart/form-data' },
      }
    );
    if (!response.ok) throw new Error(`Upload failed: ${response.status}`);
    const data = await response.json();
    return data.secure_url;
  };

  const handleChangeProfilePhoto = async () => {
    if (!user || !isAuthenticated) {
      Alert.alert('Error', 'You must be logged in to upload images');
      return;
    }
    Alert.alert(
      'Change Profile Photo',
      'Choose an option',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Take Photo', onPress: () => handleImagePicker('camera') },
        { text: 'Choose from Gallery', onPress: () => handleImagePicker('gallery') },
        ...(userProfile.profilePhoto ? [{ text: 'Remove Photo', onPress: handleRemovePhoto, style: 'destructive' }] : [])
      ]
    );
  };

  const handleImagePicker = async (source) => {
    try {
      let result;
      
      if (source === 'camera') {
        const permissionResult = await ImagePicker.requestCameraPermissionsAsync();
        if (!permissionResult.granted) {
          Alert.alert('Permission required', 'Please allow camera access');
          return;
        }
        result = await ImagePicker.launchCameraAsync({
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.8,
        });
      } else {
        const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permissionResult.granted) {
          Alert.alert('Permission required', 'Please allow access to your photo library');
          return;
        }
        result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.8,
        });
      }
      if (!result.canceled && result.assets && result.assets[0]) {
        const selectedUri = result.assets[0].uri;
        await handlePhotoUpload(selectedUri);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to select image');
    }
  };

  const handlePhotoUpload = async (uri) => {
    setUploadingPhoto(true);
    try {
      setUserProfile(prev => ({ ...prev, profilePhoto: uri }));
      const imageURL = await uploadToCloudinary(uri);
      const userDocRef = doc(db, 'users', user.uid);
      const userData = {
        profileImageURL: imageURL,
        profileImageUpdatedAt: new Date().toISOString(),
        uid: user.uid,
        email: user.email
      };
      await setDoc(userDocRef, userData, { merge: true });
      await AsyncStorage.setItem(`profileImage_${user.uid}`, imageURL);
      setUserProfile(prev => ({ ...prev, profilePhoto: imageURL }));
      Alert.alert('Success', 'Profile photo updated successfully!');
    } catch (error) {
      const cachedImageUrl = await AsyncStorage.getItem(`profileImage_${user.uid}`);
      setUserProfile(prev => ({ ...prev, profilePhoto: cachedImageUrl || '' }));
      Alert.alert('Upload Failed', error.message || 'Failed to upload image');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = async () => {
    try {
      setUploadingPhoto(true);
      const userDocRef = doc(db, 'users', user.uid);
      await setDoc(userDocRef, { 
        profileImageURL: null,
        profileImageUpdatedAt: new Date().toISOString()
      }, { merge: true });
      await AsyncStorage.removeItem(`profileImage_${user.uid}`);
      setUserProfile(prev => ({ ...prev, profilePhoto: '' }));
      Alert.alert('Success', 'Profile photo removed successfully!');
    } catch (error) {
      Alert.alert('Error', 'Failed to remove profile photo');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleEditProfile = () => {
    setEditDisplayName(userProfile.displayName);
    setEditBio(userProfile.bio);
    setIsEditModalVisible(true);
  };

  const handleSaveProfile = async () => {
    if (!editDisplayName.trim()) {
      Alert.alert('Error', 'Display name cannot be empty');
      return;
    }
    setSaving(true);
    try {
      const trimmedDisplayName = editDisplayName.trim();
      const trimmedBio = editBio.trim() || 'View and manage your content here!';
      setUserProfile(prev => ({
        ...prev,
        displayName: trimmedDisplayName,
        bio: trimmedBio
      }));
      await Promise.all([
        AsyncStorage.setItem(`displayName_${user.uid}`, trimmedDisplayName),
        AsyncStorage.setItem(`bio_${user.uid}`, trimmedBio)
      ]);
      setIsEditModalVisible(false);
      Alert.alert('Success', 'Profile updated successfully!');
      setTimeout(async () => {
        try {
          const userDocRef = doc(db, 'users', user.uid);
          const updateData = {
            displayName: trimmedDisplayName,
            bio: trimmedBio,
            profileUpdatedAt: new Date().toISOString(),
            uid: user.uid,
            email: user.email
          };
          await setDoc(userDocRef, updateData, { merge: true });
        } catch (firestoreError) {
          // Silent fail
        }
      }, 100);
    } catch (error) {
      Alert.alert('Error', `Failed to update profile: ${error.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleCloseModal = () => {
    setIsEditModalVisible(false);
    setEditDisplayName('');
    setEditBio('');
  };

  // FIXED: Get video URL from CID stored in Firestore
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

  // Phantom wallet connect handler
  const handleConnectWallet = async () => {
    const appUrlScheme = 'web3video://wallet-connect';
    const uri = `https://phantom.app/ul/wallet/connect?app_url=${encodeURIComponent(appUrlScheme)}&redirect_url=${encodeURIComponent(appUrlScheme)}`;
    Linking.openURL(uri);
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
      >
        <View style={styles.content}>
          {/* Profile Photo */}
          <View style={styles.profilePhotoContainer}>
            <TouchableOpacity 
              onPress={handleChangeProfilePhoto}
              disabled={uploadingPhoto}
              activeOpacity={0.8}
            >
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
              <View style={styles.cameraIconOverlay}>
                <Text style={styles.cameraIcon}>
                  {uploadingPhoto ? '⏳' : '📷'}
                </Text>
              </View>
            </TouchableOpacity>
            {uploadingPhoto && (
              <Text style={styles.uploadingText}>Uploading...</Text>
            )}
          </View>

          {/* Username */}
          <Text style={styles.atSymbol}>@</Text>
          <Text style={styles.username}>{userProfile.displayName}</Text>

          {/* Connect Wallet Button */}
          <TouchableOpacity 
            style={styles.walletButton}
            onPress={handleConnectWallet}
            activeOpacity={0.8}
          >
            <Text style={styles.walletButtonText}>
              {walletAddress ? 'Wallet Connected' : 'Connect Phantom Wallet'}
            </Text>
          </TouchableOpacity>
          {walletAddress && (
            <View style={{marginBottom: 10}}>
              <Text style={styles.walletAddressLabel}>Wallet Address:</Text>
              <Text style={styles.walletAddress}>{walletAddress}</Text>
            </View>
          )}

          {/* Edit Profile Button */}
          <TouchableOpacity 
            style={styles.editBioButton}
            onPress={handleEditProfile}
            activeOpacity={0.8}
          >
            <Text style={styles.editBioText}>Edit Profile</Text>
          </TouchableOpacity>

          {/* Stats */}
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
          <Text style={styles.bioText}>{userProfile.bio}</Text>
          
          {/* FIXED: Instagram-style Video Grid */}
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
                          {item.tag || '📹'}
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
                <Text style={styles.noVideosEmoji}>🎬</Text>
                <Text style={styles.noVideosText}>No videos yet</Text>
                <Text style={styles.noVideosSubtext}>Upload your first reel!</Text>
              </View>
            )}
          </View>
        </View>
      </ScrollView>

      {/* FIXED: Video Player Modal */}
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

      {/* Edit Profile Modal */}
      <Modal
        visible={isEditModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={handleCloseModal}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <TouchableOpacity 
              style={styles.closeButton} 
              onPress={handleCloseModal}
            >
              <Text style={styles.closeButtonText}>×</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Edit Profile</Text>
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Display Name</Text>
              <TextInput
                style={styles.textInput}
                value={editDisplayName}
                onChangeText={setEditDisplayName}
                placeholder="Enter your display name"
                placeholderTextColor="#999"
                maxLength={30}
              />
            </View>
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Bio</Text>
              <TextInput
                style={[styles.textInput, styles.bioInput]}
                value={editBio}
                onChangeText={setEditBio}
                placeholder="Tell people about yourself..."
                placeholderTextColor="#999"
                multiline={true}
                numberOfLines={4}
                maxLength={150}
                textAlignVertical="top"
              />
            </View>
            <View style={styles.modalButtons}>
              <TouchableOpacity 
                style={styles.cancelButton}
                onPress={handleCloseModal}
                disabled={saving}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.saveButton, saving && styles.saveButtonDisabled]}
                onPress={handleSaveProfile}
                disabled={saving}
              >
                <Text style={styles.saveButtonText}>
                  {saving ? 'Saving...' : 'Save'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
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
  scrollContainer: {
    flexGrow: 1,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 60,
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
  cameraIconOverlay: {
    position: 'absolute',
    right: 5,
    bottom: 5,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    borderRadius: 15,
    width: 30,
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cameraIcon: {
    fontSize: 16,
  },
  uploadingText: {
    marginTop: 8,
    fontSize: RFValue(12),
    color: '#8B5CF6',
    fontWeight: '500',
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
  walletButton: {
    backgroundColor: '#19A4DF',
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 20,
    marginBottom: 10,
  },
  walletButtonText: {
    color: '#FFFFFF',
    fontSize: RFValue(14),
    fontWeight: '600',
    textAlign: 'center'
  },
  walletAddressLabel: {
    color: '#CCCCCC',
    fontSize: RFValue(12),
    fontWeight: '600',
    marginBottom: 2
  },
  walletAddress: {
    color: '#8B5CF6',
    fontSize: RFValue(12),
    fontWeight: '600'
  },
  editBioButton: {
    backgroundColor: '#8B5CF6',
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 20,
    marginBottom: 30,
  },
  editBioText: {
    color: '#FFFFFF',
    fontSize: RFValue(14),
    fontWeight: '600',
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
  
  // FIXED: Instagram-style Video Grid Styles
  videosContainer: {
    flex: 1,
    width: '100%',
  },
  videosGrid: {
    paddingHorizontal: 5,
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
    paddingVertical: 60,
  },
  noVideosEmoji: {
    fontSize: 48,
    marginBottom: 16,
  },
  noVideosText: {
    fontSize: RFValue(18),
    color: '#FFFFFF',
    fontWeight: '600',
    marginBottom: 8,
  },
  noVideosSubtext: {
    fontSize: RFValue(14),
    color: '#999999',
    fontWeight: '400',
  },
  
  // FIXED: Video Modal Styles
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
  
  // Edit Profile Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  modalContainer: {
    backgroundColor: '#1a1a2e',
    borderRadius: 20,
    padding: 24,
    maxWidth: width * 0.9,
    alignSelf: 'center',
    width: '100%',
  },
  closeButton: {
    position: 'absolute',
    top: 12,
    right: 16,
    zIndex: 2,
    width: 30,
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeButtonText: {
    fontSize: RFValue(24),
    color: '#CCCCCC',
    fontWeight: 'bold',
  },
  modalTitle: {
    fontSize: RFValue(20),
    fontWeight: 'bold',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 24,
    marginTop: 8,
  },
  inputContainer: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: RFValue(14),
    color: '#CCCCCC',
    marginBottom: 8,
    fontWeight: '600',
  },
  textInput: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    padding: 12,
    fontSize: RFValue(16),
    color: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  bioInput: {
    height: 80,
    paddingTop: 12,
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 24,
  },
  cancelButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
    flex: 0.45,
    alignItems: 'center',
  },
  cancelButtonText: {
    color: '#CCCCCC',
    fontSize: RFValue(16),
    fontWeight: '600',
  },
  saveButton: {
    backgroundColor: '#8B5CF6',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
    flex: 0.45,
    alignItems: 'center',
  },
  saveButtonDisabled: {
    backgroundColor: 'rgba(139, 92, 246, 0.5)',
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: RFValue(16),
    fontWeight: '600',
  },
});