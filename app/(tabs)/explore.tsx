import { View, Text, FlatList, TouchableOpacity, StyleSheet, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useState, useEffect } from 'react';
import { router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { Zone } from '@/types/database';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { LinearGradient } from 'expo-linear-gradient';

const { width } = Dimensions.get('window');
const CARD_WIDTH = (width - 48) / 2; // 2 columns with padding

export default function ZonesScreen() {
  const [zones, setZones] = useState<Zone[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchZones();
  }, []);

  async function fetchZones() {
    try {
      const { data: { user } } = await supabase.auth.getUser();

      // Fetch all default zones and user's custom zones
      const { data, error } = await supabase
        .from('zones')
        .select('*')
        .or(`is_default.eq.true,created_by.eq.${user?.id}`)
        .order('name');

      if (error) throw error;
      setZones(data || []);
    } catch (error) {
      console.error('Error fetching zones:', error);
    } finally {
      setLoading(false);
    }
  }

  function handleZonePress(zone: Zone) {
    // Navigate to zone feed screen (we'll create this next)
    router.push({
      pathname: '/zone/[id]',
      params: { id: zone.id, name: zone.name },
    });
  }

  const renderZoneCard = ({ item }: { item: Zone }) => (
    <TouchableOpacity
      style={styles.zoneCard}
      onPress={() => handleZonePress(item)}
      activeOpacity={0.8}
    >
      <LinearGradient
        colors={item.color ? [item.color, `${item.color}cc`] : ['#667eea', '#764ba2']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.gradient}
      >
        <View style={styles.zoneContent}>
          <IconSymbol
            name={item.icon as any || 'sparkles'}
            size={48}
            color="#fff"
          />
          <Text style={styles.zoneName}>{item.name}</Text>
          {item.description && (
            <Text style={styles.zoneDescription} numberOfLines={2}>
              {item.description}
            </Text>
          )}
        </View>
      </LinearGradient>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Zones</Text>
        <TouchableOpacity style={styles.iconButton}>
          <IconSymbol name="plus.circle.fill" size={28} color="#667eea" />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading zones...</Text>
        </View>
      ) : (
        <FlatList
          data={zones}
          keyExtractor={(item) => item.id}
          renderItem={renderZoneCard}
          numColumns={2}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}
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
    borderBottomColor: '#1a1a1a',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
  },
  iconButton: {
    padding: 4,
  },
  listContent: {
    padding: 16,
  },
  row: {
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  zoneCard: {
    width: CARD_WIDTH,
    height: CARD_WIDTH * 1.2,
    borderRadius: 16,
    overflow: 'hidden',
  },
  gradient: {
    flex: 1,
    padding: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  zoneContent: {
    alignItems: 'center',
    gap: 8,
  },
  zoneName: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    textAlign: 'center',
  },
  zoneDescription: {
    fontSize: 12,
    color: '#ffffffcc',
    textAlign: 'center',
    marginTop: 4,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#888',
    fontSize: 16,
  },
});
