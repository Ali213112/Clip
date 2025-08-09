import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  FlatList, 
  TouchableOpacity, 
  Image, 
  Alert 
} from 'react-native';
import { collection, addDoc, query, where, onSnapshot, updateDoc, doc, getDocs, getDoc } from 'firebase/firestore';
import { db } from '../firebaseConfig'; // adjust path as needed
import { useAuth } from '../AuthContext';
import GlassBackground from '../components/glassbackground';
import { RFValue } from 'react-native-responsive-fontsize';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Get user profile data from your existing system
const getUserProfileData = async (userId, username) => {
  try {
    // Try to get from AsyncStorage first (like your ProfileScreen does)
    const [cachedDisplayName, cachedImageUrl] = await Promise.all([
      AsyncStorage.getItem(`displayName_${userId}`),
      AsyncStorage.getItem(`profileImage_${userId}`)
    ]);

    // If we have cached data, use it
    if (cachedDisplayName || cachedImageUrl) {
      return {
        displayName: cachedDisplayName || username,
        avatar: cachedImageUrl || null
      };
    }

    // If no cached data, try Firestore
    const userDoc = await getDoc(doc(db, 'users', userId));
    if (userDoc.exists()) {
      const userData = userDoc.data();
      return {
        displayName: userData.displayName || username,
        avatar: userData.profileImageURL || null
      };
    }

    return {
      displayName: username,
      avatar: null
    };
  } catch (error) {
    console.log('Error getting user profile:', error);
    return {
      displayName: username,
      avatar: null
    };
  }
};

const WELCOME_SENDER_ID = 'alidanish079199';

const WELCOME_MESSAGE = `**The Future of Video — Built on Freedom, Not Control**

This is not TikTok. This is not Instagram.

This is **Clip** — a decentralized short video platform where **you own your content**, **your data stays private**, and **your voice stays free**.

🎥 **Your videos** are stored on Web3 (IPFS via Lighthouse), not centralized servers.
🔐 **Your privacy** is protected — no tracking, no shadow profiles, no facial data theft.
🤝 **Your community** votes on what matters — not algorithms controlled by corporations.
🎭 Want to go private? You decide who sees your content — not us.
⏳ Spend time, earn rewards — **your attention is valued**, not exploited.
🧠 Filters, effects, and even moderation are powered by open, decentralized tools — **not hidden AI** spying on you.

We're building a world where **creators have control**, **users have freedom**, and **everyone is respected**.

Welcome to the future of video. Welcome to **Clip**.`;

export default function MessagesScreen() {
  const { user } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [hasWelcomeMessage, setHasWelcomeMessage] = useState(false);

  useEffect(() => {
    if (!user?.uid) return;

    checkAndSendWelcomeMessage();
    loadConversations();
    // eslint-disable-next-line
  }, [user?.uid]);

  const checkAndSendWelcomeMessage = async () => {
    try {
      // Check if user already has welcome message
      const welcomeQuery = query(
        collection(db, 'messages'),
        where('recipientId', '==', user.uid),
        where('senderId', '==', WELCOME_SENDER_ID)
      );
      
      const welcomeSnapshot = await getDocs(welcomeQuery);
      
      if (welcomeSnapshot.empty) {
        // Get the current user's profile data for avatar
        const [cachedDisplayName, cachedImageUrl] = await Promise.all([
          AsyncStorage.getItem(`displayName_${user.uid}`),
          AsyncStorage.getItem(`profileImage_${user.uid}`)
        ]);
        
        // Send welcome message with proper avatar handling
        await addDoc(collection(db, 'messages'), {
          senderId: WELCOME_SENDER_ID,
          senderUsername: 'alidanish079199',
          senderAvatar: cachedImageUrl, // Use current user's avatar or null
          recipientId: user.uid,
          recipientUsername: user.displayName || user.email,
          message: WELCOME_MESSAGE,
          timestamp: new Date(),
          isRead: false,
          isWelcomeMessage: true
        });
        
        console.log('✅ Welcome message sent to new user');
      }
      
      setHasWelcomeMessage(!welcomeSnapshot.empty);
    } catch (error) {
      console.error('❌ Error checking/sending welcome message:', error);
    }
  };

  // Helper to fetch latest avatar for all conversations
  const fetchAvatarsForConversations = async (messagesByUser) => {
    const messages = Object.values(messagesByUser);
    const updates = await Promise.all(
      messages.map(async (msg) => {
        // For welcome messages, use current user's profile data
        if (msg.senderId === WELCOME_SENDER_ID) {
          const [cachedImageUrl] = await Promise.all([
            AsyncStorage.getItem(`profileImage_${user.uid}`)
          ]);
          return {
            ...msg,
            senderUsername: 'alidanish079199',
            senderAvatar: cachedImageUrl
          };
        }
        
        // For other messages, get their profile data
        const profile = await getUserProfileData(msg.senderId, msg.senderUsername);
        return {
          ...msg,
          senderUsername: profile.displayName,
          senderAvatar: profile.avatar
        };
      })
    );
    // Sort by timestamp, most recent first
    return updates.sort((a, b) => {
      const timeA = a.timestamp || new Date(0);
      const timeB = b.timestamp || new Date(0);
      return timeB - timeA;
    });
  };

  const loadConversations = () => {
    // Simple query without orderBy to avoid index requirement
    const messagesQuery = query(
      collection(db, 'messages'),
      where('recipientId', '==', user.uid)
    );

    const unsubscribe = onSnapshot(messagesQuery, async (snapshot) => {
      const messagesByUser = {};
      
      // Process each message
      for (const docSnapshot of snapshot.docs) {
        const message = { id: docSnapshot.id, ...docSnapshot.data() };
        const senderId = message.senderId;
        
        // Convert timestamp if it exists
        if (message.timestamp) {
          message.timestamp = message.timestamp.toDate ? message.timestamp.toDate() : new Date(message.timestamp);
        }
        
        // Just collect, avatar will be fetched in batch below
        if (!messagesByUser[senderId] || 
            (messagesByUser[senderId].timestamp && message.timestamp && 
             messagesByUser[senderId].timestamp < message.timestamp)) {
          messagesByUser[senderId] = message;
        }
      }

      const conversationList = await fetchAvatarsForConversations(messagesByUser);
      setConversations(conversationList);
    }, (error) => {
      console.error('❌ Error loading conversations:', error);
      // Fallback: try without real-time listener
      loadConversationsOneTime();
    });

    return unsubscribe;
  };

  const loadConversationsOneTime = async () => {
    try {
      const messagesQuery = query(
        collection(db, 'messages'),
        where('recipientId', '==', user.uid)
      );
      
      const snapshot = await getDocs(messagesQuery);
      const messagesByUser = {};
      
      for (const docSnapshot of snapshot.docs) {
        const message = { id: docSnapshot.id, ...docSnapshot.data() };
        const senderId = message.senderId;
        
        if (message.timestamp) {
          message.timestamp = message.timestamp.toDate ? message.timestamp.toDate() : new Date(message.timestamp);
        }
        
        if (!messagesByUser[senderId] || 
            (messagesByUser[senderId].timestamp && message.timestamp && 
             messagesByUser[senderId].timestamp < message.timestamp)) {
          messagesByUser[senderId] = message;
        }
      }

      const conversationList = await fetchAvatarsForConversations(messagesByUser);
      setConversations(conversationList);
    } catch (error) {
      console.error('❌ Error loading conversations one-time:', error);
    }
  };

  const markAsRead = async (messageId) => {
    try {
      await updateDoc(doc(db, 'messages', messageId), {
        isRead: true
      });
    } catch (error) {
      console.error('❌ Error marking message as read:', error);
    }
  };

  const handleConversationPress = (conversation) => {
    if (!conversation.isRead) {
      markAsRead(conversation.id);
    }
    
    // Show the full message
    Alert.alert(
      `Message from @${conversation.senderUsername}`,
      conversation.message,
      [{ text: 'Close', style: 'cancel' }],
      { cancelable: true }
    );
  };

  const formatMessage = (message) => {
    if (message.length > 50) {
      return message.substring(0, 50) + '...';
    }
    return message;
  };

  const formatTime = (timestamp) => {
    if (!timestamp) return 'now';
    
    try {
      const messageDate = timestamp instanceof Date ? timestamp : new Date(timestamp);
      const now = new Date();
      const diffInHours = (now - messageDate) / (1000 * 60 * 60);
      
      if (diffInHours < 1) {
        return 'now';
      } else if (diffInHours < 24) {
        return messageDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      } else if (diffInHours < 168) { // 7 days
        return messageDate.toLocaleDateString([], { weekday: 'short' });
      } else {
        return messageDate.toLocaleDateString([], { month: 'short', day: 'numeric' });
      }
    } catch (error) {
      return 'now';
    }
  };

  // Create initials fallback (like your ProfileScreen does)
  const getInitials = (name) => {
    return name ? name.charAt(0).toUpperCase() : 'U';
  };

  // Now renderConversation with proper avatar handling
  const renderConversation = ({ item }) => (
    <TouchableOpacity 
      style={styles.conversationItem}
      onPress={() => handleConversationPress(item)}
      activeOpacity={0.7}
    >
      <View style={styles.avatarContainer}>
        {item.senderAvatar ? (
          <Image 
            source={{ uri: item.senderAvatar }}
            style={styles.avatar}
            onError={() => {
              // If image fails to load, update the conversation to show initials
              const updatedConversations = conversations.map(conv => 
                conv.id === item.id 
                  ? { ...conv, senderAvatar: null }
                  : conv
              );
              setConversations(updatedConversations);
            }}
          />
        ) : (
          <View style={styles.defaultAvatar}>
            <Text style={styles.defaultAvatarText}>
              {getInitials(item.senderUsername)}
            </Text>
          </View>
        )}
        {!item.isRead && <View style={styles.notificationBadge} />}
      </View>
      
      <View style={styles.conversationContent}>
        <View style={styles.conversationHeader}>
          <Text style={styles.username}>@{item.senderUsername}</Text>
          <Text style={styles.timestamp}>{formatTime(item.timestamp)}</Text>
        </View>
        
        <Text style={[
          styles.messagePreview,
          !item.isRead && styles.unreadMessage
        ]}>
          {formatMessage(item.message)}
        </Text>
        
        {item.isWelcomeMessage && (
          <Text style={styles.welcomeTag}>Welcome Message</Text>
        )}
      </View>
    </TouchableOpacity>
  );

  const getUnreadCount = () => {
    return conversations.filter(conv => !conv.isRead).length;
  };

  return (
    <GlassBackground>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Messages</Text>
          {getUnreadCount() > 0 && (
            <View style={styles.headerBadge}>
              <Text style={styles.headerBadgeText}>{getUnreadCount()}</Text>
            </View>
          )}
        </View>

        {conversations.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>No messages yet</Text>
            <Text style={styles.emptySubtitle}>
              Your messages and notifications will appear here
            </Text>
          </View>
        ) : (
          <FlatList
            data={conversations}
            renderItem={renderConversation}
            keyExtractor={(item) => item.id}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.conversationsList}
          />
        )}
      </View>
    </GlassBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 50,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  title: {
    fontSize: RFValue(28),
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  headerBadge: {
    backgroundColor: '#FF3B30',
    borderRadius: 12,
    minWidth: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  headerBadgeText: {
    color: '#FFFFFF',
    fontSize: RFValue(12),
    fontWeight: 'bold',
  },
  conversationsList: {
    paddingHorizontal: 20,
    paddingBottom: 100,
  },
  conversationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  avatarContainer: {
    position: 'relative',
    marginRight: 16,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  defaultAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#8B5CF6', // Same purple as your ProfileScreen
    justifyContent: 'center',
    alignItems: 'center',
  },
  defaultAvatarText: {
    fontSize: RFValue(18),
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  notificationBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#FF3B30',
    borderWidth: 2,
    borderColor: '#1a1a1a',
  },
  conversationContent: {
    flex: 1,
  },
  conversationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  username: {
    fontSize: RFValue(16),
    fontWeight: '600',
    color: '#FFFFFF',
  },
  timestamp: {
    fontSize: RFValue(12),
    color: '#888888',
  },
  messagePreview: {
    fontSize: RFValue(14),
    color: '#CCCCCC',
    lineHeight: 20,
  },
  unreadMessage: {
    color: '#FFFFFF',
    fontWeight: '500',
  },
  welcomeTag: {
    fontSize: RFValue(11),
    color: '#a855f7',
    fontWeight: '600',
    marginTop: 4,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: RFValue(20),
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: RFValue(16),
    color: '#CCCCCC',
    textAlign: 'center',
    lineHeight: 24,
  },
});