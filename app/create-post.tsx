import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ScrollView, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useState, useEffect } from 'react';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from '@/lib/supabase';
import { Zone } from '@/types/database';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { useAuth } from '@/contexts/auth-context';
import { uploadMedia, compressImage, validateMedia, getFileSize } from '@/utils/upload';
import { screenWidth } from '@/utils/responsive';

export default function CreatePostScreen() {
  const { user } = useAuth();
  const [mediaUri, setMediaUri] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  const [selectedZone, setSelectedZone] = useState<Zone | null>(null);
  const [zones, setZones] = useState<Zone[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    fetchZones();
    requestPermissions();
  }, []);

  async function requestPermissions() {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Please allow access to your photos to create posts.');
    }
  }

  async function fetchZones() {
    try {
      const { data, error } = await supabase
        .from('zones')
        .select('*')
        .eq('is_default', true)
        .order('name');

      if (error) throw error;
      setZones(data || []);
    } catch (error) {
      console.error('Error fetching zones:', error);
    }
  }

  async function pickImage() {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.All,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        const uri = result.assets[0].uri;
        const type = result.assets[0].type || 'image';

        // Validate
        const validation = validateMedia(uri, type);
        if (!validation.valid) {
          Alert.alert('Invalid File', validation.error);
          return;
        }

        // Check file size (max 50MB)
        const fileSize = await getFileSize(uri);
        if (fileSize > 50) {
          Alert.alert('File Too Large', 'Please select a file smaller than 50MB.');
          return;
        }

        setMediaUri(uri);
      }
    } catch (error: any) {
      Alert.alert('Error', error.message);
    }
  }

  async function handlePost() {
    if (!mediaUri) {
      Alert.alert('No Media', 'Please select a photo or video.');
      return;
    }

    if (!selectedZone) {
      Alert.alert('No Zone', 'Please select a zone for your post.');
      return;
    }

    if (!user) {
      Alert.alert('Error', 'You must be logged in to post.');
      return;
    }

    setUploading(true);
    try {
      // Compress image if it's an image
      let finalUri = mediaUri;
      if (mediaUri.toLowerCase().match(/\.(jpg|jpeg|png|webp)$/)) {
        finalUri = await compressImage(mediaUri);
      }

      // Upload to Supabase Storage
      const { url } = await uploadMedia(finalUri, 'image', user.id);

      // Create post in database
      const { error: postError } = await supabase
        .from('posts')
        .insert({
          user_id: user.id,
          zone_id: selectedZone.id,
          caption: caption.trim() || null,
          image_url: url,
        });

      if (postError) throw postError;

      Alert.alert('Success!', 'Your post has been created.', [
        {
          text: 'OK',
          onPress: () => router.back(),
        },
      ]);
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to create post');
    } finally {
      setUploading(false);
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.cancelButton}>
          <Text style={styles.cancelText}>Cancel</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>New Post</Text>
        <TouchableOpacity
          onPress={handlePost}
          disabled={uploading || !mediaUri || !selectedZone}
          style={styles.postButton}
        >
          <Text style={[styles.postText, (!mediaUri || !selectedZone || uploading) && styles.postTextDisabled]}>
            Post
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Media Preview */}
        {mediaUri ? (
          <TouchableOpacity onPress={pickImage} activeOpacity={0.8}>
            <Image
              source={{ uri: mediaUri }}
              style={styles.mediaPreview}
              contentFit="cover"
            />
            <View style={styles.changeMediaButton}>
              <IconSymbol name="photo.on.rectangle" size={20} color="#fff" />
              <Text style={styles.changeMediaText}>Change</Text>
            </View>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.addMediaButton} onPress={pickImage}>
            <IconSymbol name="photo.on.rectangle" size={64} color="#666" />
            <Text style={styles.addMediaText}>Tap to add photo or video</Text>
          </TouchableOpacity>
        )}

        {/* Caption */}
        <View style={styles.section}>
          <TextInput
            style={styles.captionInput}
            placeholder="Write a caption..."
            placeholderTextColor="#666"
            value={caption}
            onChangeText={setCaption}
            multiline
            maxLength={2200}
          />
          <Text style={styles.characterCount}>{caption.length}/2200</Text>
        </View>

        {/* Zone Selection */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Select Zone</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.zonesScroll}>
            {zones.map((zone) => (
              <TouchableOpacity
                key={zone.id}
                style={[
                  styles.zoneChip,
                  selectedZone?.id === zone.id && styles.zoneChipActive,
                ]}
                onPress={() => setSelectedZone(zone)}
              >
                <IconSymbol
                  name={zone.icon as any || 'sparkles'}
                  size={20}
                  color={selectedZone?.id === zone.id ? '#fff' : '#888'}
                />
                <Text style={[
                  styles.zoneChipText,
                  selectedZone?.id === zone.id && styles.zoneChipTextActive,
                ]}>
                  {zone.name}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {uploading && (
          <View style={styles.uploadingContainer}>
            <ActivityIndicator size="large" color="#667eea" />
            <Text style={styles.uploadingText}>Uploading your post...</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#2a2a2a',
  },
  cancelButton: {
    padding: 4,
  },
  cancelText: {
    color: '#fff',
    fontSize: 16,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
  },
  postButton: {
    padding: 4,
  },
  postText: {
    color: '#667eea',
    fontSize: 16,
    fontWeight: '600',
  },
  postTextDisabled: {
    color: '#333',
  },
  addMediaButton: {
    width: screenWidth,
    height: screenWidth,
    backgroundColor: '#1F1F24',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  addMediaText: {
    color: '#888',
    fontSize: 16,
  },
  mediaPreview: {
    width: screenWidth,
    height: screenWidth,
    backgroundColor: '#1F1F24',
  },
  changeMediaButton: {
    position: 'absolute',
    bottom: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 30,
  },
  changeMediaText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  section: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#2a2a2a',
  },
  captionInput: {
    fontSize: 16,
    color: '#fff',
    minHeight: 80,
    textAlignVertical: 'top',
  },
  characterCount: {
    color: '#666',
    fontSize: 12,
    textAlign: 'right',
    marginTop: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 12,
  },
  zonesScroll: {
    gap: 8,
  },
  zoneChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#1a1a1a',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 30,
    borderWidth: 1,
    borderColor: '#333',
  },
  zoneChipActive: {
    backgroundColor: '#667eea',
    borderColor: '#667eea',
  },
  zoneChipText: {
    color: '#888',
    fontSize: 14,
    fontWeight: '500',
  },
  zoneChipTextActive: {
    color: '#fff',
  },
  uploadingContainer: {
    padding: 40,
    alignItems: 'center',
    gap: 16,
  },
  uploadingText: {
    color: '#888',
    fontSize: 16,
  },
});
