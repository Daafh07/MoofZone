import { AntDesign, Feather, Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { isLiked, toggleLike } from '../api/posts';
import colors from '../theme/colors';

export default function PostCard({ post }) {
  const [liked, setLiked] = useState(false);

  useEffect(() => {
    let mounted = true;
    async function check() {
      try {
        const likedRes = await isLiked({ postId: post.id });
        if (mounted) setLiked(Boolean(likedRes));
      } catch (_e) {
        // ignore
      }
    }
    check();
    return () => { mounted = false; };
  }, [post]);

  const onLike = async () => {
    try {
      await toggleLike({ postId: post.id });
      setLiked(v => !v);
    } catch (_e) {
      console.warn('like failed');
    }
  };

  if (!post) return null;

  const avatar = post.profiles?.avatar_url;
  const name = post.profiles?.full_name || post.profiles?.username || 'User';

  return (
    <View style={styles.wrapper}>
      <View style={styles.card}>
        <View style={styles.header}>
          <View style={styles.avatarWrap}>
            <View style={styles.avatarRing} />
            <View style={styles.avatar}>
              {avatar ? <Image source={{uri: avatar}} style={styles.avatarImg} /> : null}
            </View>
          </View>
          <Text style={styles.name}>{name}</Text>
          <View style={{flex:1}} />
          <Feather name="more-horizontal" size={18} color={colors.white} />
        </View>

        {post.image_url ? (
          <Image source={{uri: post.image_url}} style={styles.image} />
        ) : (
          <View style={[styles.image, {backgroundColor:'#111'}]} />
        )}

        <View style={styles.actionRow}>
          <View style={styles.leftActions}>
            <TouchableOpacity style={styles.iconButton} onPress={onLike}>
              <AntDesign name={liked ? 'heart' : 'hearto'} size={20} color={liked ? colors.accentPurple : colors.white} />
              <Text style={styles.count}>5,2K</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.iconButton}>
              <Feather name="message-circle" size={20} color={colors.white} />
              <Text style={styles.count}>2K</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.zone}>{post.zones?.name || 'Zone'}</Text>

          <TouchableOpacity style={styles.bookmark}>
            <Ionicons name="bookmark-outline" size={20} color={colors.white} />
            <Text style={styles.count}>432</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.caption}>
          <Text style={styles.captionText} numberOfLines={1}>{post.caption || ''}</Text>
          <Text style={styles.meta}>5 hours ago · Translate</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    paddingHorizontal: 12,
  },
  card: {
    backgroundColor: '#1b1b1e',
    borderRadius: 22,
    overflow: 'hidden',
    marginBottom: 18,
    borderWidth: 1,
    borderColor: '#2a2a2e',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    paddingBottom: 6,
  },
  avatarWrap: {
    marginRight: 10,
    width: 54,
    height: 54,
  },
  avatarRing: {
    position: 'absolute',
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 3,
    borderColor: colors.accentPurple,
    top: 0,
    left: 0,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.accentBlue,
    overflow: 'hidden',
    position: 'absolute',
    top: 4,
    left: 4,
  },
  avatarImg: { width: '100%', height: '100%' },
  name: { color: colors.white, fontWeight: '600' },
  image: { width: '100%', height: 340, backgroundColor: '#111' },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
  },
  leftActions: { flexDirection: 'row' },
  iconButton: { flexDirection: 'row', alignItems: 'center', marginRight: 8 },
  count: { color: colors.mutedGray, fontSize: 12, marginLeft: 6 },
  zone: { flex: 1, textAlign: 'center', color: colors.white, fontWeight: '600' },
  bookmark: { flexDirection: 'row', alignItems: 'center' },
  caption: {
    marginTop: 12,
    marginBottom: 18,
    marginHorizontal: 12,
    backgroundColor: '#262628',
    padding: 12,
    borderRadius: 18,
  },
  captionText: { color: colors.white },
  meta: { color: colors.mutedGray, marginTop: 6, fontSize: 12 },
});
