import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Dimensions,
  ActivityIndicator,
  FlatList,
  SafeAreaView,
  StatusBar,
  Alert,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  AppState,
} from 'react-native';
import { Video } from 'expo-av';
import {
  collection,
  query,
  orderBy,
  getDocs,
  doc,
  getDoc,
  updateDoc,
  arrayUnion,
  arrayRemove,
  addDoc,
  setDoc,
  serverTimestamp,
  getCountFromServer,
} from 'firebase/firestore';
import { db } from '../firebaseConfig';
import GlassBackground from '../components/glassbackground';
import { useNavigation, useFocusEffect } from '@react-navigation/native'; // <-- ADDED useFocusEffect
import * as Clipboard from 'expo-clipboard';
import { getAuth } from 'firebase/auth';
import CommentsModal from '../components/CommentsModal';

// Add structuredClone polyfill for React Native
if (typeof global.structuredClone === 'undefined') {
  global.structuredClone = (obj) => {
    if (obj === null || typeof obj !== 'object') return obj;
    if (obj instanceof Date) return new Date(obj.getTime());
    if (obj instanceof Array) return obj.map(item => global.structuredClone(item));
    if (typeof obj === 'object') {
      const cloned = {};
      for (let key in obj) {
        if (obj.hasOwnProperty(key)) {
          cloned[key] = global.structuredClone(obj[key]);
        }
      }
      return cloned;
    }
    return obj;
  };
}

const { width, height } = Dimensions.get('window');
let SCREEN_WIDTH = width;
let SCREEN_HEIGHT = height;
const isTablet = width > 768;
const scale = width / 375;
const responsiveFontSize = (size) => Math.round(size * Math.max(0.8, Math.min(1.3, scale)));
const responsiveSize = (size) => Math.round(size * Math.max(0.8, Math.min(1.2, scale)));

const likeIconOutline = 'https://img.icons8.com/fluency-systems-regular/48/ffffff/like.png';
const likeIconFilled = 'https://img.icons8.com/fluency-systems-filled/48/ff0000/like.png';
const commentIcon = 'https://img.icons8.com/fluency-systems-regular/48/ffffff/comments.png';
const shareIcon = 'https://img.icons8.com/fluency-systems-regular/48/ffffff/share.png';
const reportIcon = 'https://img.icons8.com/fluency-systems-regular/48/ffffff/flag.png';
const tipIcon = 'https://img.icons8.com/fluency-systems-filled/48/ffffff/solana.png';

export default function HomeScreen() {
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [userInfoCache, setUserInfoCache] = useState({});
  const [pausedMap, setPausedMap] = useState({});
  const [likeMap, setLikeMap] = useState({});
  const [commentsModalVisible, setCommentsModalVisible] = useState(false);
  const [selectedVideoId, setSelectedVideoId] = useState(null);
  
  // Add screen dimensions state
  const [screenDimensions, setScreenDimensions] = useState({
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT
  });

  // Clip token system state
  const [watchedVideos, setWatchedVideos] = useState(new Set());
  const [clipTokens, setClipTokens] = useState(0);

  // --- Report modal state
  const [reportModalVisible, setReportModalVisible] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportVideoId, setReportVideoId] = useState(null);

  // --- Poll modal state
  const [pollModalVisible, setPollModalVisible] = useState(false);
  const [pollVideoId, setPollVideoId] = useState(null);
  const [polling, setPolling] = useState(false);
  const [pollStats, setPollStats] = useState(null);
  const [hasVotedPoll, setHasVotedPoll] = useState(false);

  const flatListRef = useRef(null);
  const videoRefs = useRef([]);
  const navigation = useNavigation();

  const user = getAuth().currentUser;
  const userId = user?.uid;

  // --------- THE FIX: useFocusEffect to refresh videos when tab is focused -----------
  useFocusEffect(
    React.useCallback(() => {
      fetchVideos();
      loadUserTokenData();
    }, [])
  );
  
  // Handle app state changes and dimension updates
  useEffect(() => {
    const handleAppStateChange = (nextAppState) => {
      if (nextAppState === 'active') {
        // App came back to foreground - refresh dimensions and force re-render
        const dims = Dimensions.get('window');
        SCREEN_WIDTH = dims.width;
        SCREEN_HEIGHT = dims.height;
        setScreenDimensions({
          width: dims.width,
          height: dims.height
        });
        // Force FlatList to re-render
        if (flatListRef.current) {
          flatListRef.current.scrollToIndex({ index: currentIndex, animated: false });
        }
      }
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);

    // Also listen for dimension changes
    const dimensionsSubscription = Dimensions.addEventListener('change', ({ window }) => {
      SCREEN_WIDTH = window.width;
      SCREEN_HEIGHT = window.height;
      setScreenDimensions({
        width: window.width,
        height: window.height
      });
    });

    return () => {
      subscription?.remove();
      dimensionsSubscription?.remove();
    };
  }, [currentIndex]);
  // -----------------------------------------------------------------------------------------------

  // Load user's watched videos and tokens from Firestore
  const loadUserTokenData = async () => {
    if (!userId) return;
    try {
      const userTokenDoc = await getDoc(doc(db, 'userTokens', userId));
      if (userTokenDoc.exists()) {
        const data = userTokenDoc.data();
        setWatchedVideos(new Set(data.watchedVideos || []));
        setClipTokens(data.clipTokens || 0);
      }
    } catch (error) {
      console.log("Error loading user token data:", error);
    }
  };

  // Save user's watched videos and tokens to Firestore
  const saveUserTokenData = async (newWatchedVideos, newClipTokens) => {
    if (!userId) return;
    try {
      await setDoc(doc(db, 'userTokens', userId), {
        watchedVideos: Array.from(newWatchedVideos),
        clipTokens: newClipTokens,
        lastUpdated: serverTimestamp()
      });
    } catch (error) {
      console.log("Error saving user token data:", error);
    }
  };

  // Fetch uploader info from users collection
  const fetchUploader = async (uid) => {
    if (!uid) return null;
    if (userInfoCache[uid]) return userInfoCache[uid];
    try {
      const userDocRef = doc(db, 'users', uid);
      const userDoc = await getDoc(userDocRef);
      if (userDoc.exists()) {
        const data = userDoc.data();
        setUserInfoCache((prev) => ({
          ...prev,
          [uid]: data,
        }));
        return data;
      }
    } catch (e) {}
    return null;
  };

  // Fetch videos and uploader info (includes poll flag)
  const fetchVideos = async () => {
    setLoading(true);
    try {
      const q = query(collection(db, 'videos'), orderBy('uploadedAt', 'desc'));
      const snap = await getDocs(q);
      const videoList = [];
      const likeTemp = {};
      for (const docSnap of snap.docs) {
        const data = docSnap.data();
        let uploaderInfo = null;
        if (data.uploaderId) {
          uploaderInfo = await fetchUploader(data.uploaderId);
        }
        likeTemp[docSnap.id] = (data.likes || []).includes(userId);
        videoList.push({
          id: docSnap.id,
          ...data,
          uploaderInfo,
        });
      }
      setVideos(videoList);
      setLikeMap(likeTemp);
    } catch (e) {}
    setLoading(false);
  };

  const goToProfile = (uploaderId) => {
    if (uploaderId) {
      navigation.navigate('UserProfile', { uid: uploaderId });
    }
  };

  const onViewableItemsChanged = useRef(({ viewableItems }) => {
    if (viewableItems.length > 0) {
      setCurrentIndex(viewableItems[0].index);
      // When video changes, check if there is a poll to show after video ends
      const videoItem = videos[viewableItems[0].index];
      if (videoItem && videoItem.hasPoll && !polling) {
        // Don't show poll if user already voted
        checkIfUserVotedPoll(videoItem.id).then((voted) => {
          setHasVotedPoll(voted);
        });
      }
    }
  }).current;

  const viewabilityConfig = {
    itemVisiblePercentThreshold: 50,
    minimumViewTime: 300,
  };

  const onVideoPress = (index) => {
    setPausedMap((prev) => ({
      ...prev,
      [index]: !prev[index],
    }));
  };

  const handleLike = async (videoId, liked) => {
    if (!userId) {
      Alert.alert("Login Required", "Please login to like videos.");
      return;
    }
    try {
      const videoDocRef = doc(db, "videos", videoId);
      setLikeMap((prev) => ({
        ...prev,
        [videoId]: !liked,
      }));
      await updateDoc(
        videoDocRef,
        liked
          ? { likes: arrayRemove(userId) }
          : { likes: arrayUnion(userId) }
      );
    } catch (err) {
      Alert.alert("Error", "Unable to update like. Try again.");
    }
  };

  const handleShare = async (videoUrl) => {
    try {
      await Clipboard.setStringAsync(videoUrl);
      Alert.alert("Link Copied!", "Video link copied to clipboard.");
    } catch (e) {
      Alert.alert("Error", "Failed to copy link.");
    }
  };

  // --- Simple Clip Token Reward Function ---
  const handleVideoComplete = async (videoId) => {
    if (!user || !videoId) return;
    try {
      // Check if user has already watched this video
      if (watchedVideos.has(videoId)) {
        console.log("User already watched this video - no reward");
        return;
      }
      // Add video to watched list and give 1 token
      const newWatchedVideos = new Set([...watchedVideos, videoId]);
      const newClipTokens = clipTokens + 1;
      setWatchedVideos(newWatchedVideos);
      setClipTokens(newClipTokens);
      await saveUserTokenData(newWatchedVideos, newClipTokens);
      // Show success message
      Alert.alert("🎉 Congratulations!", `You have earned 1 clip token!\nTotal tokens: ${newClipTokens}`);
    } catch (error) {
      console.log("Token reward error:", error);
      Alert.alert("Error", "Failed to give reward. Please try again.");
    }
  };

  // --- Report Modal Logic ---
  const openReportModal = (videoId) => {
    setReportReason('');
    setReportVideoId(videoId);
    setReportModalVisible(true);
  };

  const handleReportCancel = () => {
    setReportModalVisible(false);
    setReportReason('');
    setReportVideoId(null);
  };

  const handleReportSubmit = async () => {
    if (!reportReason.trim()) {
      Alert.alert('Please enter a reason for reporting.');
      return;
    }
    // Save report to Firestore
    await addDoc(collection(db, 'videos', reportVideoId, 'reports'), {
      userId,
      reason: reportReason.trim(),
      createdAt: serverTimestamp(),
    });
    // Mark video as having a poll
    await updateDoc(doc(db, 'videos', reportVideoId), { hasPoll: true });
    setReportModalVisible(false);
    setReportReason('');
    setReportVideoId(null);
    Alert.alert('Report submitted! Now you can create a poll for this video.');
    // Optionally open Poll modal immediately after report
    openPollModal(reportVideoId);
  };

  // --- Poll Modal Logic ---
  const openPollModal = (videoId) => {
    setPollVideoId(videoId);
    setPollStats(null);
    setPolling(true);
    setPollModalVisible(true);
    loadPollStats(videoId);
  };

  const closePollModal = () => {
    setPollModalVisible(false);
    setPolling(false);
    setPollStats(null);
    setHasVotedPoll(false);
  };

  // Check if user already voted for this poll
  const checkIfUserVotedPoll = async (videoId) => {
    if (!userId || !videoId) return false;
    const pollSnap = await getDocs(collection(db, 'videos', videoId, 'poll'));
    return pollSnap.docs.some((doc) => doc.data().userId === userId);
  };

  // Load poll stats (counts and percentages)
  const loadPollStats = async (videoId) => {
    if (!videoId) return;
    const pollSnap = await getDocs(collection(db, 'videos', videoId, 'poll'));
    let yesCount = 0, noCount = 0;
    pollSnap.docs.forEach(doc => {
      const vote = doc.data().vote;
      if (vote === 'yes') yesCount++;
      if (vote === 'no') noCount++;
    });
    const total = yesCount + noCount;
    setPollStats({
      yes: yesCount,
      no: noCount,
      total,
      yesP: total ? Math.round((yesCount / total) * 100) : 0,
      noP: total ? Math.round((noCount / total) * 100) : 0,
    });
    // Hide video if >50% said yes
    if (total > 0 && yesCount / total > 0.5) {
      await updateDoc(doc(db, 'videos', videoId), { hidden: true });
      fetchVideos();
      closePollModal();
    }
  };

  // Poll vote action
  const handleVote = async (vote) => {
    if (!userId || !pollVideoId) return;
    // Only allow one vote per user
    const pollColl = collection(db, 'videos', pollVideoId, 'poll');
    const pollSnap = await getDocs(pollColl);
    const alreadyVoted = pollSnap.docs.some((doc) => doc.data().userId === userId);
    if (alreadyVoted) {
      Alert.alert('You already voted for this poll.');
      return;
    }
    await addDoc(pollColl, {
      userId,
      vote,
      createdAt: serverTimestamp(),
    });
    setHasVotedPoll(true);
    loadPollStats(pollVideoId);
  };

  // When video ends, show poll if needed AND give clip token reward
  const handlePlaybackStatusUpdate = (status, videoId) => {
    if (status.didJustFinish) {
      // Give clip token reward when video finishes
      handleVideoComplete(videoId);

      // show poll ONLY if video hasPoll, not hidden, user hasn't already voted
      const vid = videos.find(v => v.id === videoId);
      if (vid && vid.hasPoll && !vid.hidden && !hasVotedPoll) {
        openPollModal(videoId);
      }
    }
  };

  // Hide videos with hidden: true
  const filteredVideos = videos.filter(v => !v.hidden);

  const renderItem = ({ item, index }) => {
    const videoUrl = item.cid
      ? `https://gateway.lighthouse.storage/ipfs/${item.cid}`
      : null;
    const username = item.uploaderInfo?.username || item.uploaderInfo?.email?.split('@')[0] || "User";
    const avatar = item.uploaderInfo?.profileImageURL;
    const isPaused = pausedMap[index] ?? true;
    const liked = likeMap[item.id] || false;
    const likeCount = item.likes ? item.likes.length : 0;

    return (
      <View style={[styles.reelContainer, { 
        width: screenDimensions.width, 
        height: screenDimensions.height 
      }]}>
        {videoUrl ? (
          <TouchableOpacity
            activeOpacity={1}
            style={styles.touchableVideo}
            onPress={() => onVideoPress(index)}
          >
            <Video
              ref={ref => (videoRefs.current[index] = ref)}
              source={{ uri: videoUrl }}
              rate={1.0}
              volume={1.0}
              isMuted={false}
              resizeMode="cover"
              shouldPlay={index === currentIndex && !isPaused}
              isLooping
              style={[styles.video, {
                width: screenDimensions.width,
                height: screenDimensions.height
              }]}
              paused={isPaused}
              onPlaybackStatusUpdate={status =>
                handlePlaybackStatusUpdate(status, item.id)
              }
            />
            {isPaused && (
              <View style={styles.centeredPlayIcon}>
                <Image
                  source={{ uri: 'https://img.icons8.com/ios-filled/100/ffffff/play--v1.png' }}
                  style={{ width: responsiveSize(60), height: responsiveSize(60), opacity: 0.7 }}
                />
              </View>
            )}
          </TouchableOpacity>
        ) : (
          <View style={[styles.video, { 
            justifyContent: 'center', 
            alignItems: 'center',
            width: screenDimensions.width,
            height: screenDimensions.height
          }]}>
            <Text style={{ color: '#fff', fontSize: responsiveFontSize(16) }}>No video found.</Text>
          </View>
        )}

        {/* Removed token display here */}

        <View style={styles.overlayContainer}>
          <View style={styles.bottomLeft}>
            <TouchableOpacity
              style={styles.profileRow}
              onPress={() => goToProfile(item.uploaderId)}
              activeOpacity={0.8}
            >
              {avatar ? (
                <Image source={{ uri: avatar }} style={styles.avatar} />
              ) : (
                <View style={styles.avatarPlaceholder}>
                  <Text style={{ color: '#fff', fontSize: responsiveFontSize(20) }}>👤</Text>
                </View>
              )}
              <Text style={styles.username}>@{username}</Text>
            </TouchableOpacity>
            <Text style={styles.tag}>{item.tag ? `#${item.tag.replace(/^#/, '')}` : ''}</Text>
            {item.caption ? (
              <Text style={styles.caption}>{item.caption}</Text>
            ) : null}
          </View>

          <View style={styles.actionBar}>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => handleLike(item.id, liked)}
            >
              <Image
                source={{ uri: liked ? likeIconFilled : likeIconOutline }}
                style={styles.actionIcon}
              />
              <Text style={styles.actionLabel}>Like</Text>
              <Text style={[styles.actionLabel, { fontSize: 10, color: '#ffdddd' }]}>{likeCount}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => {
                setSelectedVideoId(item.id);
                setCommentsModalVisible(true);
              }}>
              <Image source={{ uri: commentIcon }} style={styles.actionIcon} />
              <Text style={styles.actionLabel}>Comment</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => videoUrl && handleShare(videoUrl)}
            >
              <Image source={{ uri: shareIcon }} style={styles.actionIcon} />
              <Text style={styles.actionLabel}>Share</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => openReportModal(item.id)}
            >
              <Image source={{ uri: reportIcon }} style={styles.actionIcon} />
              <Text style={styles.actionLabel}>Report</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionBtn}>
              <Image source={{ uri: tipIcon }} style={styles.actionIcon} />
              <Text style={styles.actionLabel}>Tip</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  // --- Report Modal UI ---
  const ReportModal = () => (
    <Modal visible={reportModalVisible} animationType="slide" transparent onRequestClose={handleReportCancel}>
      <View style={styles.modalOverlay}>
        <KeyboardAvoidingView
          style={styles.modalContainer}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <Text style={styles.modalTitle}>Report Video</Text>
          <TextInput
            style={styles.modalInput}
            placeholder="Enter reason for reporting..."
            placeholderTextColor="#ccc"
            value={reportReason}
            onChangeText={setReportReason}
          />
          <View style={styles.modalBtnRow}>
            <TouchableOpacity style={styles.modalBtn} onPress={handleReportSubmit}>
              <Text style={styles.modalBtnText}>Create Poll</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.modalBtn, { backgroundColor: '#444' }]} onPress={handleReportCancel}>
              <Text style={styles.modalBtnText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );

  // --- Poll Modal UI ---
  const PollModal = () => (
    <Modal visible={pollModalVisible} animationType="fade" transparent onRequestClose={closePollModal}>
      <View style={styles.modalOverlay}>
        <KeyboardAvoidingView
          style={styles.modalContainer}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <Text style={styles.modalTitle}>Is this video offensive?</Text>
          {hasVotedPoll ? (
            <>
              <Text style={{ color: '#fff', fontSize: 16, marginVertical: 8 }}>Poll Results:</Text>
              <Text style={{ color: '#ff5555', fontSize: 16, marginBottom: 4 }}>
                Yes: {pollStats?.yesP || 0}% ({pollStats?.yes || 0})
              </Text>
              <Text style={{ color: '#80d8ff', fontSize: 16, marginBottom: 12 }}>
                No: {pollStats?.noP || 0}% ({pollStats?.no || 0})
              </Text>
              <TouchableOpacity style={styles.modalBtn} onPress={closePollModal}>
                <Text style={styles.modalBtnText}>Close</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <View style={styles.modalBtnRow}>
                <TouchableOpacity style={styles.modalBtn} onPress={() => handleVote('yes')}>
                  <Text style={styles.modalBtnText}>Yes</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.modalBtn} onPress={() => handleVote('no')}>
                  <Text style={styles.modalBtnText}>No</Text>
                </TouchableOpacity>
              </View>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: '#444', marginTop: 8 }]} onPress={closePollModal}>
                <Text style={styles.modalBtnText}>Skip</Text>
              </TouchableOpacity>
            </>
          )}
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );

  return (
    <GlassBackground>
      <SafeAreaView style={{ flex: 1, backgroundColor: 'transparent' }}>
        <StatusBar barStyle="light-content" />
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#fff" />
          </View>
        ) : filteredVideos.length === 0 ? (
          <View style={styles.loadingContainer}>
            <Text style={{ color: '#fff', fontSize: responsiveFontSize(20) }}>No videos yet.</Text>
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={filteredVideos}
            renderItem={renderItem}
            keyExtractor={(item) => item.id}
            pagingEnabled
            showsVerticalScrollIndicator={false}
            snapToAlignment="start"
            snapToInterval={screenDimensions.height}
            decelerationRate="fast"
            bounces={false}
            windowSize={3}
            onViewableItemsChanged={onViewableItemsChanged}
            viewabilityConfig={viewabilityConfig}
            initialNumToRender={1}
            maxToRenderPerBatch={2}
            removeClippedSubviews={true}
            getItemLayout={(data, index) => ({
              length: screenDimensions.height,
              offset: screenDimensions.height * index,
              index,
            })}
          />
        )}
        <CommentsModal
          visible={commentsModalVisible}
          onClose={() => setCommentsModalVisible(false)}
          videoId={selectedVideoId}
        />
        <ReportModal />
        <PollModal />
      </SafeAreaView>
    </GlassBackground>
  );
}

const styles = StyleSheet.create({
  reelContainer: {
    backgroundColor: '#000',
    justifyContent: 'flex-end',
  },
  video: {
    position: 'absolute',
    top: 0,
    left: 0,
    backgroundColor: '#000',
  },
  touchableVideo: {
    ...StyleSheet.absoluteFillObject,
  },
  centeredPlayIcon: {
    position: 'absolute',
    top: '45%',
    left: '45%',
    zIndex: 2,
  },
  // tokenDisplay and tokenText styles can be safely removed if desired
  overlayContainer: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: Math.max(60, height * 0.08),
    paddingHorizontal: Math.max(18, width * 0.048),
  },
  bottomLeft: {
    flex: 1,
    alignItems: 'flex-start',
    justifyContent: 'flex-end',
    marginBottom: responsiveSize(16),
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: responsiveSize(10),
  },
  avatar: {
    width: responsiveSize(44),
    height: responsiveSize(44),
    borderRadius: responsiveSize(22),
    marginRight: responsiveSize(12),
    borderWidth: 2,
    borderColor: '#fff',
    backgroundColor: '#222'
  },
  avatarPlaceholder: {
    width: responsiveSize(44),
    height: responsiveSize(44),
    borderRadius: responsiveSize(22),
    marginRight: responsiveSize(12),
    backgroundColor: '#222',
    justifyContent: 'center',
    alignItems: 'center',
  },
  username: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: responsiveFontSize(18),
    textShadowColor: '#000',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  tag: {
    color: '#80d8ff',
    fontSize: responsiveFontSize(16),
    marginBottom: responsiveSize(6),
    fontWeight: '600'
  },
  caption: {
    color: '#fff',
    fontSize: responsiveFontSize(15),
    marginBottom: responsiveSize(5),
    fontWeight: '400',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent'
  },
  actionBar: {
    width: isTablet ? responsiveSize(90) : responsiveSize(70),
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginBottom: responsiveSize(16),
  },
  actionBtn: {
    marginVertical: responsiveSize(8),
    alignItems: 'center',
  },
  actionIcon: {
    width: isTablet ? responsiveSize(48) : responsiveSize(38),
    height: isTablet ? responsiveSize(48) : responsiveSize(38),
    marginBottom: responsiveSize(2),
  },
  actionLabel: {
    color: '#fff',
    fontSize: responsiveFontSize(12),
    textAlign: 'center',
    fontWeight: '500',
  },
  // MODALS
  modalOverlay: {
    flex: 1,
    backgroundColor: '#000a',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContainer: {
    width: '88%',
    backgroundColor: '#181818',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
  },
  modalTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  modalInput: {
    width: '100%',
    backgroundColor: '#232323',
    borderRadius: 8,
    color: '#fff',
    fontSize: 15,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 14,
    borderWidth: 0.5,
    borderColor: '#444'
  },
  modalBtnRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
  },
  modalBtn: {
    flex: 1,
    backgroundColor: '#80d8ff',
    borderRadius: 10,
    marginHorizontal: 4,
    paddingVertical: 10,
    alignItems: 'center',
  },
  modalBtnText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
});