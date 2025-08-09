import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Alert, ScrollView, TextInput } from 'react-native';
import GlassBackground from '../components/glassbackground';
import { RFValue } from 'react-native-responsive-fontsize';
import * as DocumentPicker from 'expo-document-picker';
import { LIGHTHOUSE_API_KEY } from '../lighthouseConfig';

// Firestore and Auth imports
import { getFirestore, collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';
import { app as firebaseApp } from '../firebaseConfig'; // Correct import path as per your structure

export default function UploadScreen() {
  const [uploading, setUploading] = useState(false);
  const [cid, setCid] = useState(null);
  const [tag, setTag] = useState('');

  const pickAndUploadVideo = async () => {
    setCid(null);
    try {
      // Tag must not be empty
      if (!tag.trim()) {
        Alert.alert('Missing Tag', 'Please enter a tag before uploading!');
        return;
      }

      // 1. Pick a video file
      const result = await DocumentPicker.getDocumentAsync({
        type: 'video/*',
        copyToCacheDirectory: true,
      });

      // Check if selection was cancelled or no assets returned
      if (result.canceled || !result.assets || result.assets.length === 0) {
        return; // User cancelled, no error needed
      }

      // Get the first selected file from the assets array
      const selectedFile = result.assets[0];
      
      // Check if URI exists
      if (!selectedFile.uri) {
        Alert.alert('Error', 'File selection failed or no file URI returned.');
        return;
      }

      setUploading(true);
      console.log('Selected file:', selectedFile);

      // 2. Create FormData for Lighthouse
      const formData = new FormData();
      formData.append('file', {
        uri: selectedFile.uri,
        type: selectedFile.mimeType || 'video/mp4',
        name: selectedFile.name || 'video.mp4',
      });

      console.log('Uploading to Lighthouse...');

      // 3. Upload to Lighthouse.storage
      const uploadRes = await fetch('https://node.lighthouse.storage/api/v0/add', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${LIGHTHOUSE_API_KEY}`,
        },
        body: formData,
      });

      console.log('Upload response status:', uploadRes.status);

      // 4. Parse the response
      const responseText = await uploadRes.text();
      console.log('Upload response body:', responseText);
      
      const uploadData = JSON.parse(responseText);
      console.log('Parsed upload data:', uploadData);

      // 5. Check if upload was successful
      if (uploadData && uploadData.Hash) {
        const ipfsHash = uploadData.Hash;
        setCid(ipfsHash);
        Alert.alert(
          'Upload Successful', 
          `Your video IPFS Hash: ${ipfsHash}`,
          [{ text: 'OK', onPress: () => setUploading(false) }]
        );

        // 6. Save video metadata to Firestore
        try {
          const db = getFirestore(firebaseApp);
          const auth = getAuth(firebaseApp);
          const user = auth.currentUser;

          // FIXED: Clean the tag before storing - remove # if present
          let cleanTag = tag.trim();
          if (cleanTag.startsWith('#')) {
            cleanTag = cleanTag.slice(1);
          }

          await addDoc(collection(db, 'videos'), {
            cid: ipfsHash,
            tag: cleanTag, // Store without #
            uploadedAt: serverTimestamp(),
            uploaderId: user ? user.uid : null,
            videoName: selectedFile.name || '',
            // Add more fields as needed
          });

          Alert.alert('Success', 'Video metadata saved to Firestore!');
        } catch (firestoreErr) {
          console.log('Firestore save error:', firestoreErr);
          Alert.alert('Warning', 'Video uploaded but failed to save metadata to Firestore.');
        }
      } else if (uploadData && uploadData.error) {
        throw new Error(`Upload failed: ${uploadData.error}`);
      } else {
        throw new Error('Upload failed: Unknown error');
      }
    } catch (err) {
      console.log('Full error details:', err);
      if (err.message && err.message.includes('Network request failed')) {
        Alert.alert('Error', 'Network error. Please check your internet connection and try again.');
      } else {
        Alert.alert('Error', err.message || 'Unknown error');
      }
    } finally {
      // Only set to false if there was an error (cid will be null on error)
      if (!cid) {
        setUploading(false);
      }
    }
  };

  return (
    <GlassBackground>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.content}>
          <Text style={styles.title}>Upload</Text>
          <Text style={styles.subtitle}>Post your amazing videos here!</Text>

          {/* Tag input */}
          <TextInput
            style={styles.tagInput}
            placeholder="Enter a tag (e.g. football or #football)"
            placeholderTextColor="#aaa"
            value={tag}
            onChangeText={setTag}
            editable={!uploading}
            maxLength={30}
          />

          <TouchableOpacity 
            style={styles.button} 
            onPress={pickAndUploadVideo}
            disabled={uploading}
            activeOpacity={0.7}
          >
            <Text style={styles.buttonText}>
              {uploading ? 'Uploading...' : 'Pick & Upload Video'}
            </Text>
          </TouchableOpacity>

          {uploading && <ActivityIndicator size="large" color="#fff" style={{ marginTop: 16 }} />}
          {cid && (
            <View style={styles.cidBox}>
              <Text style={styles.cidLabel}>IPFS Hash:</Text>
              <Text selectable style={styles.cidValue}>{cid}</Text>
              <Text style={styles.urlLabel}>Access URL:</Text>
              <Text selectable style={styles.urlValue}>
                https://gateway.lighthouse.storage/ipfs/{cid}
              </Text>
            </View>
          )}
        </View>
      </ScrollView>
    </GlassBackground>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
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
    marginBottom: 32,
  },
  tagInput: {
    width: '80%',
    maxWidth: 320,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 12,
    color: '#fff',
    fontSize: RFValue(14),
    marginBottom: 8,
    borderColor: '#90caf9',
    borderWidth: 1,
  },
  button: {
    backgroundColor: '#1A73E8',
    borderRadius: 24,
    paddingVertical: 14,
    paddingHorizontal: 40,
    marginTop: 16,
    marginBottom: 8,
    alignItems: 'center',
    width: '80%',
    maxWidth: 320,
  },
  buttonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: RFValue(16),
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  cidBox: {
    backgroundColor: 'rgba(30,30,30,0.7)',
    borderRadius: 12,
    padding: 12,
    marginTop: 24,
    alignItems: 'center',
    width: '100%',
  },
  cidLabel: {
    color: '#90caf9',
    fontSize: RFValue(14),
    fontWeight: '600',
    marginBottom: 6,
  },
  cidValue: {
    color: '#fff',
    fontSize: RFValue(12),
    textAlign: 'center',
    marginBottom: 8,
  },
  urlLabel: {
    color: '#90caf9',
    fontSize: RFValue(12),
    fontWeight: '600',
    marginBottom: 4,
  },
  urlValue: {
    color: '#4fc3f7',
    fontSize: RFValue(10),
    textAlign: 'center',
  },
});