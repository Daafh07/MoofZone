import { View, Text, TouchableOpacity, StyleSheet, Dimensions } from 'react-native';
import { Image } from 'expo-image';
import { VideoView, useVideoPlayer } from 'expo-video';
import { Post } from '@/types/database';
import { Feather } from '@expo/vector-icons';
import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { router } from 'expo-router';
import * as Localization from 'expo-localization';
import { UserAvatar } from '@/components/user-avatar';

interface PostCardProps {
  post: Post;
  onLike?: (postId: string, isLiked: boolean) => void;
  onComment?: (postId: string) => void;
  onBookmark?: (postId: string, isBookmarked: boolean) => void;
}

const { width } = Dimensions.get('window');

export function PostCard({ post, onLike, onComment, onBookmark }: PostCardProps) {
  const [isLiked, setIsLiked] = useState(post.is_liked || false);
  const [isBookmarked, setIsBookmarked] = useState(post.is_bookmarked || false);
  const [likesCount, setLikesCount] = useState(post.likes_count);
  const [bookmarksCount, setBookmarksCount] = useState(post.bookmarks_count || 0);
  const [showFullCaption, setShowFullCaption] = useState(false);
  const [isTranslated, setIsTranslated] = useState(false);
  const [translatedCaption, setTranslatedCaption] = useState<string | null>(null);
  const [isTranslating, setIsTranslating] = useState(false);

  const isVideo = !!post.video_url;

  // Update state when post prop changes (for real-time updates)
  useEffect(() => {
    setIsLiked(post.is_liked || false);
    setIsBookmarked(post.is_bookmarked || false);
    setLikesCount(post.likes_count);
    setBookmarksCount(post.bookmarks_count || 0);
  }, [post.is_liked, post.is_bookmarked, post.likes_count, post.bookmarks_count]);

  const player = useVideoPlayer(post.video_url || '', player => {
    player.loop = true;
    player.muted = true;
    player.play();
  });

  async function handleLike() {
    const newLikedState = !isLiked;
    setIsLiked(newLikedState);
    setLikesCount(prev => newLikedState ? prev + 1 : prev - 1);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      if (newLikedState) {
        await supabase
          .from('likes')
          .insert({ user_id: user.id, post_id: post.id });
      } else {
        await supabase
          .from('likes')
          .delete()
          .eq('user_id', user.id)
          .eq('post_id', post.id);
      }

      onLike?.(post.id, newLikedState);
    } catch (error) {
      console.error('Error toggling like:', error);
      setIsLiked(!newLikedState);
      setLikesCount(prev => newLikedState ? prev - 1 : prev + 1);
    }
  }

  async function handleBookmark() {
    const newBookmarkedState = !isBookmarked;
    setIsBookmarked(newBookmarkedState);
    setBookmarksCount(prev => newBookmarkedState ? prev + 1 : prev - 1);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      if (newBookmarkedState) {
        await supabase
          .from('bookmarks')
          .insert({ user_id: user.id, post_id: post.id });
      } else {
        await supabase
          .from('bookmarks')
          .delete()
          .eq('user_id', user.id)
          .eq('post_id', post.id);
      }

      onBookmark?.(post.id, newBookmarkedState);
    } catch (error) {
      console.error('Error toggling bookmark:', error);
      setIsBookmarked(!newBookmarkedState);
      setBookmarksCount(prev => newBookmarkedState ? prev - 1 : prev + 1);
    }
  }

  function formatCount(count: number): string {
    if (count < 1000) {
      // 0-999: show as is
      return count.toString();
    } else if (count < 1000000) {
      // 1,000-999,999: show as xxx.xxxK
      const value = count / 1000;
      const rounded = Math.round(value * 1000) / 1000; // Round to 3 decimals
      // Only show decimals if they're >= 0.001
      return rounded % 1 === 0 ? `${Math.floor(rounded)}K` : `${rounded.toFixed(3)}K`;
    } else if (count < 1000000000) {
      // 1M-999M: show as x.xxxM
      const value = count / 1000000;
      const rounded = Math.round(value * 1000) / 1000; // Round to 3 decimals
      // Only show decimals if they're >= 0.001
      return rounded % 1 === 0 ? `${Math.floor(rounded)}M` : `${rounded.toFixed(3)}M`;
    } else {
      // 1B+: show as x.xxxB
      const value = count / 1000000000;
      const rounded = Math.round(value * 1000) / 1000; // Round to 3 decimals
      // Only show decimals if they're >= 0.001
      return rounded % 1 === 0 ? `${Math.floor(rounded)}B` : `${rounded.toFixed(3)}B`;
    }
  }

  function getTimeAgo(): string {
    if (!post.created_at) return '';

    const now = new Date();
    // Parse the timestamp - Supabase returns ISO 8601 format with timezone
    const postDate = new Date(post.created_at);

    // Calculate difference in milliseconds
    const diffMs = now.getTime() - postDate.getTime();

    // If difference is negative (future post), show 'just now'
    if (diffMs < 0) {
      return 'just now';
    }

    const diffSeconds = Math.floor(diffMs / 1000);
    const diffMinutes = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const diffWeeks = Math.floor(diffDays / 7);
    const diffMonths = Math.floor(diffDays / 30);
    const diffYears = Math.floor(diffDays / 365);

    // Show "just now" for first 2 minutes (120 seconds)
    if (diffSeconds < 120) {
      return 'just now';
    }
    if (diffMinutes < 60) {
      return `${diffMinutes}m ago`;
    }

    // Show in hours if less than 24 hours
    if (diffHours < 24) {
      return `${diffHours}h ago`;
    }

    // 24+ hours = show as days
    if (diffDays < 7) return `${diffDays}d ago`;
    if (diffWeeks < 4) return `${diffWeeks}w ago`;
    if (diffMonths < 12) return `${diffMonths}mo ago`;
    return `${diffYears}y ago`;
  }

  async function handleTranslate() {
    if (isTranslating || !post.caption) return;

    // Toggle back to original if already translated
    if (isTranslated) {
      setIsTranslated(false);
      return;
    }

    setIsTranslating(true);

    try {
      // Get device language (e.g., 'en-US', 'nl-NL')
      const deviceLocale = Localization.getLocales()[0];
      const targetLang = deviceLocale.languageCode || 'en'; // e.g., 'en', 'nl', 'es'

      console.log('Translating to:', targetLang);
      console.log('Original text:', post.caption);

      // Use 'auto' to let Google Translate detect the language automatically
      const sourceLang = 'auto';

      console.log('Using automatic language detection');

      // Use Google Translate API (unofficial, free)
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sourceLang}&tl=${targetLang}&dt=t&q=${encodeURIComponent(post.caption)}`;

      const response = await fetch(url);

      console.log('Response status:', response.status);
      const data = await response.json();
      console.log('Translation response:', data);

      // Google Translate returns an array structure: [[[translated_text, original_text, ...]]]
      if (data && data[0] && data[0][0] && data[0][0][0]) {
        const translatedText = data[0].map((item: any) => item[0]).join('');

        // Check if translation is actually different from original
        if (translatedText !== post.caption && translatedText.length > 0) {
          setTranslatedCaption(translatedText);
          setIsTranslated(true);
          console.log('Translation successful:', translatedText);
        } else {
          console.log('Translation same as original, skipping');
          setIsTranslating(false);
        }
      } else {
        console.error('No translation found in response:', data);
        setIsTranslating(false);
      }
    } catch (error) {
      console.error('Translation error:', error);
    } finally {
      setIsTranslating(false);
    }
  }

  function getTruncatedCaption(): string {
    const caption = isTranslated && translatedCaption ? translatedCaption : post.caption;
    if (!caption) return '';
    if (showFullCaption) return caption;

    const words = caption.split(' ');
    if (words.length <= 10) return caption;

    return words.slice(0, 10).join(' ');
  }

  const currentCaption = isTranslated && translatedCaption ? translatedCaption : post.caption;
  const shouldShowMore = currentCaption && currentCaption.split(' ').length > 10;

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        {/* Header */}
        <View style={styles.header}>
          <UserAvatar
            avatarUrl={post.profiles?.avatar_url}
            username={post.profiles?.username}
            userId={post.user_id}
            size={40}
          />
          <View style={styles.headerInfo}>
            <View style={styles.usernameRow}>
              <Text style={styles.username}>@{post.profiles?.username || 'Unknown'}</Text>
              {post.profiles?.verified && (
                <View style={styles.verifiedBadge}>
                  <Feather name="check" size={7} color="#fff" />
                </View>
              )}
            </View>
          </View>
          <TouchableOpacity style={styles.moreButton}>
            <Feather name="more-horizontal" size={24} color="#fff" />
          </TouchableOpacity>
        </View>

        {/* Image/Video */}
        <View style={styles.mediaContainer}>
          {isVideo ? (
            <VideoView
              player={player}
              style={styles.media}
              contentFit="cover"
              nativeControls={false}
            />
          ) : (
            <Image
              source={{ uri: post.image_url || 'https://via.placeholder.com/400' }}
              style={styles.media}
              contentFit="cover"
            />
          )}
        </View>

        {/* Footer Actions */}
        <View style={styles.footer}>
          {/* Zone - absolutely centered */}
          <View style={styles.zoneColumn}>
            <Text style={styles.zoneText}>{post.zones?.name || 'Friends Zone'}</Text>
          </View>

          <View style={styles.leftActions}>
            {/* Like */}
            <TouchableOpacity style={styles.iconButton} onPress={handleLike}>
              <Feather
                name="thumbs-up"
                size={22}
                color={isLiked ? "#667eea" : "#fff"}
              />
            </TouchableOpacity>

            {/* Comment */}
            <TouchableOpacity
              style={styles.iconButton}
              onPress={() => {
                onComment?.(post.id);
                router.push(`/comments/${post.id}`);
              }}
            >
              <Feather name="message-circle" size={22} color="#fff" />
            </TouchableOpacity>
          </View>

          {/* Bookmark */}
          <TouchableOpacity style={styles.iconButton} onPress={handleBookmark}>
            <Feather
              name="bookmark"
              size={22}
              color={isBookmarked ? "#667eea" : "#fff"}
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* Caption Bubble - separate from card */}
      <View style={styles.captionBubble}>
        {/* Likes count */}
        <Text style={styles.likesText}>{formatCount(likesCount)} likes</Text>

        {post.caption && (
          <>
            <Text style={styles.captionText}>
              {getTruncatedCaption()}
              {shouldShowMore && (
                <Text
                  style={styles.moreText}
                  onPress={() => setShowFullCaption(!showFullCaption)}
                >
                  {showFullCaption ? ' less' : '... more'}
                </Text>
              )}
            </Text>
          </>
        )}

        <View style={styles.captionMeta}>
          <Text style={styles.metaText}>{getTimeAgo()}</Text>
          {post.caption && (
            <>
              <Text style={styles.metaSeparator}>•</Text>
              <TouchableOpacity onPress={handleTranslate} disabled={isTranslating}>
                <Text style={[styles.metaText, styles.translateButton]}>
                  {isTranslating ? 'Translating...' : isTranslated ? 'Show original' : 'Translate'}
                </Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  card: {
    backgroundColor: '#1F1F24',
    borderRadius: 30,
    overflow: 'hidden',
    marginHorizontal: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  headerInfo: {
    flex: 1,
  },
  usernameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  username: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
  },
  verifiedBadge: {
    width: 14,
    height: 14,
    borderRadius: 30,
    backgroundColor: '#4A9EFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  moreButton: {
    padding: 4,
  },
  mediaContainer: {
    width: '100%',
    aspectRatio: 1,
  },
  media: {
    width: '100%',
    height: '100%',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 18,
    backgroundColor: '#1F1F24',
    position: 'relative',
  },
  leftActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    zIndex: 1,
  },
  iconButton: {
    padding: 4,
    zIndex: 1,
  },
  actionColumn: {
    alignItems: 'center',
    gap: 4,
    minWidth: 45,
    zIndex: 1,
  },
  actionCount: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
    minWidth: 45,
  },
  zoneColumn: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 0,
  },
  zoneText: {
    color: '#AEAEAE',
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
  },
  captionBubble: {
    backgroundColor: '#1F1F24',
    borderRadius: 30,
    marginHorizontal: 12,
    marginTop: 12,
    paddingHorizontal: 24,
    paddingVertical: 18,
    gap: 10,
  },
  likesText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  captionText: {
    color: '#fff',
    fontSize: 13,
    lineHeight: 18,
  },
  moreText: {
    color: '#888',
    fontWeight: '600',
  },
  captionMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    color: '#888',
    fontSize: 12,
  },
  metaSeparator: {
    color: '#888',
    fontSize: 12,
  },
  translateButton: {
    color: '#667eea',
    fontWeight: '600',
  },
});
