import { View, Text, TouchableOpacity, StyleSheet, Dimensions } from 'react-native';
import { Image } from 'expo-image';
import { Video } from 'expo-av';
import { Post } from '@/types/database';
import { IconSymbol } from './ui/icon-symbol';
import { useState, useRef } from 'react';
import { supabase } from '@/lib/supabase';

interface PostCardProps {
  post: Post;
  onLike?: (postId: string, isLiked: boolean) => void;
  onComment?: (postId: string) => void;
  onBookmark?: (postId: string, isBookmarked: boolean) => void;
}

const { width } = Dimensions.get('window');
const CARD_MARGIN = 16;
const CARD_WIDTH = width - (CARD_MARGIN * 2);

export function PostCard({ post, onLike, onComment, onBookmark }: PostCardProps) {
  const [isLiked, setIsLiked] = useState(post.is_liked || false);
  const [isBookmarked, setIsBookmarked] = useState(post.is_bookmarked || false);
  const [likesCount, setLikesCount] = useState(post.likes_count);
  const [isMuted, setIsMuted] = useState(true);
  const [showFullCaption, setShowFullCaption] = useState(false);
  const videoRef = useRef<Video>(null);

  const isVideo = !!post.video_url;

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
      // Revert on error
      setIsLiked(!newLikedState);
      setLikesCount(prev => newLikedState ? prev - 1 : prev + 1);
    }
  }

  async function handleBookmark() {
    const newBookmarkedState = !isBookmarked;
    setIsBookmarked(newBookmarkedState);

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
    }
  }

  function formatTimeAgo(dateString: string) {
    const now = new Date();
    const postDate = new Date(dateString);
    const diffInSeconds = Math.floor((now.getTime() - postDate.getTime()) / 1000);

    if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)} minutes ago`;
    if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)} hours ago`;
    return `${Math.floor(diffInSeconds / 86400)} days ago`;
  }

  function formatCount(count: number): string {
    if (count >= 1000000) return `${(count / 1000000).toFixed(1)}M`;
    if (count >= 1000) return `${(count / 1000).toFixed(1)}K`;
    return count.toString();
  }

  const truncatedCaption = post.caption && post.caption.length > 80 && !showFullCaption
    ? post.caption.substring(0, 80) + '...'
    : post.caption;

  return (
    <View style={styles.container}>
      {/* Rounded Card */}
      <View style={styles.card}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.userInfo}>
            <Image
              source={{ uri: post.profiles?.avatar_url || 'https://via.placeholder.com/40' }}
              style={styles.avatar}
              contentFit="cover"
            />
            <View>
              <View style={styles.nameRow}>
                <Text style={styles.username}>
                  {post.profiles?.full_name || post.profiles?.username || 'Unknown'}
                </Text>
                {post.profiles?.verified && (
                  <IconSymbol name="checkmark.seal.fill" size={16} color="#667eea" />
                )}
              </View>
            </View>
          </View>
          <TouchableOpacity>
            <IconSymbol name="ellipsis" size={20} color="#fff" />
          </TouchableOpacity>
        </View>

        {/* Media */}
        <View style={styles.mediaContainer}>
          {isVideo ? (
            <>
              <Video
                ref={videoRef}
                source={{ uri: post.video_url! }}
                style={styles.media}
                resizeMode="cover"
                isLooping
                shouldPlay
                isMuted={isMuted}
              />
              <TouchableOpacity
                style={styles.muteButton}
                onPress={() => setIsMuted(!isMuted)}
              >
                <IconSymbol
                  name={isMuted ? "speaker.slash.fill" : "speaker.wave.2.fill"}
                  size={20}
                  color="#fff"
                />
              </TouchableOpacity>
            </>
          ) : (
            <Image
              source={{ uri: post.image_url }}
              style={styles.media}
              contentFit="cover"
            />
          )}
        </View>

        {/* Bottom Section with Actions and Zone */}
        <View style={styles.bottomSection}>
          {/* Actions Row */}
          <View style={styles.actionsRow}>
            <TouchableOpacity onPress={handleLike} style={styles.actionItem}>
              <IconSymbol
                name={isLiked ? "hand.thumbsup.fill" : "hand.thumbsup"}
                size={22}
                color={isLiked ? "#667eea" : "#888"}
              />
              <Text style={styles.actionText}>{formatCount(likesCount)}</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => onComment?.(post.id)} style={styles.actionItem}>
              <IconSymbol name="bubble.left" size={22} color="#888" />
              <Text style={styles.actionText}>{formatCount(post.comments_count || 0)}</Text>
            </TouchableOpacity>

            <Text style={styles.zoneBadge}>{post.zones?.name || 'Mixed'} Zone</Text>

            <TouchableOpacity onPress={handleBookmark} style={styles.bookmarkButton}>
              <IconSymbol
                name={isBookmarked ? "bookmark.fill" : "bookmark"}
                size={22}
                color={isBookmarked ? "#667eea" : "#888"}
              />
              <Text style={styles.actionText}>{formatCount(post.bookmarks_count || 0)}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Caption below card */}
      {post.caption && (
        <View style={styles.captionSection}>
          <Text style={styles.caption}>
            {truncatedCaption}
            {post.caption.length > 80 && (
              <TouchableOpacity onPress={() => setShowFullCaption(!showFullCaption)}>
                <Text style={styles.moreButton}> {showFullCaption ? 'less' : 'more'}</Text>
              </TouchableOpacity>
            )}
          </Text>
          <View style={styles.captionMeta}>
            <Text style={styles.timeAgo}>{formatTimeAgo(post.created_at)}</Text>
            <Text style={styles.translateButton}>Translate</Text>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#AEAEAE',
    marginBottom: 20,
    paddingHorizontal: CARD_MARGIN,
  },
  card: {
    backgroundColor: '#1F1F24',
    borderRadius: 20,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    paddingBottom: 12,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#667eea',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  username: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  mediaContainer: {
    position: 'relative',
  },
  media: {
    width: CARD_WIDTH,
    height: CARD_WIDTH,
    backgroundColor: '#0a0a0a',
  },
  muteButton: {
    position: 'absolute',
    top: 16,
    left: 16,
    backgroundColor: 'rgba(0,0,0,0.6)',
    padding: 8,
    borderRadius: 20,
  },
  bottomSection: {
    backgroundColor: '#1a1a1a',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  actionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionText: {
    color: '#888',
    fontSize: 13,
    fontWeight: '500',
  },
  zoneBadge: {
    flex: 1,
    textAlign: 'center',
    color: '#888',
    fontSize: 13,
    fontWeight: '500',
  },
  bookmarkButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  captionSection: {
    backgroundColor: '#1F1F24',
    marginHorizontal: CARD_MARGIN,
    marginTop: -12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  caption: {
    color: '#fff',
    fontSize: 14,
    lineHeight: 20,
  },
  moreButton: {
    color: '#888',
    fontSize: 14,
  },
  captionMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  timeAgo: {
    color: '#666',
    fontSize: 12,
  },
  translateButton: {
    color: '#888',
    fontSize: 12,
  },
});
