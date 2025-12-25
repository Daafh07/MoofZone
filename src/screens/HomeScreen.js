import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Image, RefreshControl, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { fetchPosts } from '../api/posts';
import { fetchStories } from '../api/stories';
import BottomNav from '../components/BottomNav';
import PostCard from '../components/PostCard';
import colors from '../theme/colors';

export default function HomeScreen() {
  const [posts, setPosts] = useState([]);
  const [stories, setStories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(0);
  const PAGE_SIZE = 6;

  const loadStories = useCallback(async () => {
    try {
      const s = await fetchStories();
      setStories(s);
    } catch (e) {
      console.warn('fetch stories error', e.message || e);
    }
  }, []);

  const load = useCallback(async (reset = false) => {
    try {
      if (reset) {
        setRefreshing(true);
        setPage(0);
      } else {
        setLoading(true);
      }
      const offset = reset ? 0 : page * PAGE_SIZE;
      const data = await fetchPosts({ limit: PAGE_SIZE, offset });
      if (reset) setPosts(data);
      else setPosts(prev => [...prev, ...data]);
    } catch (e) {
      console.warn('fetch posts error', e.message || e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [page]);

  useEffect(() => { load(true); loadStories(); }, [load, loadStories]);

  const handleRefresh = () => { load(true); loadStories(); };

  const handleEndReached = () => {
    if (loading) return;
    setPage(p => p + 1);
  };

  useEffect(() => { if (page > 0) load(false); }, [page, load]);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>MoofZone</Text>
      </View>

      {/* Stories */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.stories} contentContainerStyle={{paddingHorizontal:16}}>
        {stories.map((s, idx) => (
          <View key={s.id} style={{marginRight:12, alignItems:'center'}}>
            <View style={{
              width:70,
              height:70,
              borderRadius:35,
              padding:3,
              backgroundColor: idx === 0 ? colors.accentPurple : 'transparent'
            }}>
              <Image source={{uri: s.profiles?.avatar_url}} style={{width:'100%', height:'100%', borderRadius:35, borderWidth:3, borderColor: '#fff'}} />
            </View>
          </View>
        ))}
      </ScrollView>

      <FlatList
        data={posts}
        keyExtractor={item => item.id}
        renderItem={({item}) => <PostCard post={item} />}
        contentContainerStyle={{paddingBottom:180, paddingTop:8}}
        ListEmptyComponent={() => loading ? <ActivityIndicator color={colors.accentBlue} /> : <Text style={{color:colors.mutedGray, textAlign:'center', marginTop:30}}>No posts</Text>}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.accentBlue} />}
        onEndReached={handleEndReached}
        onEndReachedThreshold={0.5}
      />

      <BottomNav />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    height: 84,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: colors.white,
    fontSize: 28,
    fontWeight: '700',
  },
  stories: {
    height: 92,
    marginTop: 8,
  },
});