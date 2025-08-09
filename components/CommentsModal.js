import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Image,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { collection, addDoc, query, orderBy, onSnapshot, serverTimestamp, doc, getDoc } from 'firebase/firestore';
import { db } from '../firebaseConfig';
import { getAuth } from 'firebase/auth';

export default function CommentsModal({ visible, onClose, videoId }) {
  const [comments, setComments] = useState([]);
  const [comment, setComment] = useState('');
  const user = getAuth().currentUser;

  useEffect(() => {
    if (!videoId || !visible) return;
    const q = query(
      collection(db, 'videos', videoId, 'comments'),
      orderBy('createdAt', 'asc')
    );
    const unsubscribe = onSnapshot(q, (snap) => {
      setComments(snap.docs.map((doc) => ({ id: doc.id, ...doc.data() })));
    });
    return unsubscribe;
  }, [videoId, visible]);

  const handleSend = async () => {
    if (!comment.trim()) return;
    let username = 'User';
    let avatarUrl = '';
    if (user?.uid) {
      try {
        // Fetch user profile from Firestore
        const userDoc = await getDoc(doc(db, "users", user.uid));
        if (userDoc.exists()) {
          const userData = userDoc.data();
          username = userData.username || userData.name || 'User';
          avatarUrl = userData.profileImageURL || '';
        }
      } catch (e) {
        // fallback: User, avatarUrl empty
      }
    }
    await addDoc(collection(db, 'videos', videoId, 'comments'), {
      userId: user?.uid,
      username,
      avatarUrl,
      text: comment,
      createdAt: serverTimestamp(),
    });
    setComment('');
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} transparent>
      <View style={styles.overlay}>
        <KeyboardAvoidingView
          style={styles.container}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={styles.header}>
            <Text style={styles.headerText}>Comments</Text>
            <TouchableOpacity onPress={onClose}>
              <Text style={styles.close}>✕</Text>
            </TouchableOpacity>
          </View>
          <FlatList
            data={comments}
            keyExtractor={item => item.id}
            renderItem={({ item }) => (
              <View style={styles.commentRow}>
                {item.avatarUrl ? (
                  <Image source={{ uri: item.avatarUrl }} style={styles.avatar} />
                ) : (
                  <View style={styles.avatarPlaceholder}><Text>👤</Text></View>
                )}
                <View style={styles.commentBubble}>
                  <Text style={styles.username}>{item.username || 'User'}</Text>
                  <Text style={styles.text}>{item.text}</Text>
                </View>
              </View>
            )}
            contentContainerStyle={{ paddingBottom: 70 }}
          />
          <View style={styles.inputRow}>
            <TextInput
              value={comment}
              onChangeText={setComment}
              placeholder="Add a comment..."
              style={styles.input}
              placeholderTextColor="#ccc"
            />
            <TouchableOpacity style={styles.sendBtn} onPress={handleSend}>
              <Text style={{ color: '#fff', fontWeight: 'bold' }}>Send</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: '#000a',
    justifyContent: 'flex-end',
  },
  container: {
    height: '70%',
    backgroundColor: '#181818',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 0,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 0.3,
    borderBottomColor: '#444',
  },
  headerText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  close: {
    color: '#fff',
    fontSize: 22,
    padding: 2,
  },
  commentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 10,
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    marginRight: 8,
    backgroundColor: '#222',
  },
  avatarPlaceholder: {
    width: 34,
    height: 34,
    borderRadius: 17,
    marginRight: 8,
    backgroundColor: '#333',
    justifyContent: 'center',
    alignItems: 'center',
  },
  commentBubble: {
    backgroundColor: '#222',
    borderRadius: 10,
    padding: 8,
    flex: 1,
  },
  username: {
    color: '#80d8ff',
    fontWeight: 'bold',
    marginBottom: 2,
  },
  text: {
    color: '#fff',
    fontSize: 15,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 0.2,
    borderTopColor: '#333',
    padding: 10,
    backgroundColor: '#181818',
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  input: {
    flex: 1,
    backgroundColor: '#222',
    borderRadius: 20,
    paddingHorizontal: 15,
    color: '#fff',
    fontSize: 15,
    height: 38,
  },
  sendBtn: {
    marginLeft: 8,
    backgroundColor: '#80d8ff',
    borderRadius: 18,
    paddingHorizontal: 17,
    paddingVertical: 7,
  },
});