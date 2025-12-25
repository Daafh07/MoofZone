import { supabase } from '@/lib/supabase';
import * as FileSystem from 'expo-file-system';
import { decode } from 'base64-arraybuffer';

export type MediaType = 'image' | 'video';

interface UploadResult {
  url: string;
  path: string;
}

/**
 * Upload image or video to Supabase Storage
 */
export async function uploadMedia(
  uri: string,
  type: MediaType,
  userId: string
): Promise<UploadResult> {
  try {
    // Get file extension
    const ext = uri.split('.').pop()?.toLowerCase() || 'jpg';

    // Generate unique filename
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(7);
    const fileName = `${userId}/${timestamp}-${random}.${ext}`;

    // Determine bucket
    const bucket = type === 'image' ? 'post-images' : 'post-videos';

    // Read file as base64
    const base64 = await FileSystem.readAsStringAsync(uri, {
      encoding: FileSystem.EncodingType.Base64,
    });

    // Convert to array buffer
    const arrayBuffer = decode(base64);

    // Determine content type
    const contentType = getContentType(ext, type);

    // Upload to Supabase Storage
    const { data, error } = await supabase.storage
      .from(bucket)
      .upload(fileName, arrayBuffer, {
        contentType,
        upsert: false,
      });

    if (error) throw error;

    // Get public URL
    const { data: { publicUrl } } = supabase.storage
      .from(bucket)
      .getPublicUrl(fileName);

    return {
      url: publicUrl,
      path: fileName,
    };
  } catch (error) {
    console.error('Error uploading media:', error);
    throw error;
  }
}

/**
 * Get content type based on file extension
 */
function getContentType(ext: string, type: MediaType): string {
  if (type === 'video') {
    switch (ext) {
      case 'mp4':
        return 'video/mp4';
      case 'mov':
        return 'video/quicktime';
      case 'avi':
        return 'video/x-msvideo';
      default:
        return 'video/mp4';
    }
  }

  // Images
  switch (ext) {
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    case 'png':
      return 'image/png';
    case 'gif':
      return 'image/gif';
    case 'webp':
      return 'image/webp';
    case 'heic':
      return 'image/heic';
    default:
      return 'image/jpeg';
  }
}

/**
 * Delete media from Supabase Storage
 */
export async function deleteMedia(path: string, type: MediaType): Promise<void> {
  try {
    const bucket = type === 'image' ? 'post-images' : 'post-videos';

    const { error } = await supabase.storage
      .from(bucket)
      .remove([path]);

    if (error) throw error;
  } catch (error) {
    console.error('Error deleting media:', error);
    throw error;
  }
}

/**
 * Compress image before upload
 */
export async function compressImage(uri: string): Promise<string> {
  // Using expo-image-manipulator for compression
  const { manipulateAsync, SaveFormat } = await import('expo-image-manipulator');

  const manipResult = await manipulateAsync(
    uri,
    [{ resize: { width: 1080 } }], // Max width 1080px
    { compress: 0.7, format: SaveFormat.JPEG }
  );

  return manipResult.uri;
}

/**
 * Get video duration
 */
export async function getVideoDuration(uri: string): Promise<number> {
  const { Video } = await import('expo-av');

  const { sound } = await Video.createAsync({ uri });
  const status = await sound.getStatusAsync();

  if ('durationMillis' in status && status.durationMillis) {
    return status.durationMillis / 1000; // Convert to seconds
  }

  return 0;
}

/**
 * Validate media file
 */
export function validateMedia(uri: string, type: MediaType): { valid: boolean; error?: string } {
  const ext = uri.split('.').pop()?.toLowerCase();

  if (type === 'image') {
    const validImageExts = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'heic'];
    if (!ext || !validImageExts.includes(ext)) {
      return {
        valid: false,
        error: 'Invalid image format. Use JPG, PNG, GIF, or WEBP.',
      };
    }
  }

  if (type === 'video') {
    const validVideoExts = ['mp4', 'mov', 'avi'];
    if (!ext || !validVideoExts.includes(ext)) {
      return {
        valid: false,
        error: 'Invalid video format. Use MP4 or MOV.',
      };
    }
  }

  return { valid: true };
}

/**
 * Get file size in MB
 */
export async function getFileSize(uri: string): Promise<number> {
  try {
    const fileInfo = await FileSystem.getInfoAsync(uri);
    if (fileInfo.exists && 'size' in fileInfo && fileInfo.size) {
      return fileInfo.size / (1024 * 1024); // Convert to MB
    }
    return 0;
  } catch {
    return 0;
  }
}
