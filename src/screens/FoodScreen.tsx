import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import {
  CampusRestaurant,
  getCachedRestaurants,
  syncRestaurantsMenus,
  getCrowdForRestaurant,
  getFavoriteRuId,
  setFavoriteRuId,
} from '../services/crousService';
import { RADIUS, SPACING, useThemeColors } from '../theme/colors';

export default function FoodScreen() {
  const colors = useThemeColors();
  const [restaurants, setRestaurants] = useState<CampusRestaurant[]>([]);
  const [favoriteId, setFavoriteId] = useState<string>('ru-773');
  const [expandedId, setExpandedId] = useState<string>('ru-773');
  const [dayMode, setDayMode] = useState<'TODAY' | 'TOMORROW'>('TODAY');
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  const loadData = useCallback(async () => {
    const fav = await getFavoriteRuId();
    setFavoriteId(fav);
    setExpandedId((prev) => prev || fav);

    const cached = await getCachedRestaurants();
    setRestaurants(cached);

    try {
      const fresh = await syncRestaurantsMenus();
      setRestaurants(fresh);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const handleToggleFavorite = async (id: string) => {
    await setFavoriteRuId(id);
    setFavoriteId(id);
    setExpandedId(id);
  };

  const sortedRestaurants = [...restaurants].sort((a, b) => {
    if (a.id === favoriteId) return -1;
    if (b.id === favoriteId) return 1;
    return 0;
  });

  return (
    <SafeAreaView edges={['top']} style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.headerRow}>
        <View>
          <Text style={[styles.title, { color: colors.text }]}>Midi & RU</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Menus Crous Tours • Horaires & affluence
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.refreshBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
          onPress={() => {
            setRefreshing(true);
            loadData();
          }}
          accessibilityRole="button"
          accessibilityLabel="Actualiser les menus"
        >
          <Ionicons name="refresh" size={18} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {/* SÉLECTEUR AUJOURD'HUI / DEMAIN */}
      <View style={styles.daySwitchContainer}>
        <View style={[styles.daySwitchBox, { backgroundColor: colors.cardSecondary }]}>
          <TouchableOpacity
            style={[
              styles.daySwitchBtn,
              dayMode === 'TODAY' && { backgroundColor: colors.card },
            ]}
            onPress={() => setDayMode('TODAY')}
            accessibilityRole="button"
            accessibilityState={{ selected: dayMode === 'TODAY' }}
          >
            <Text
              style={[
                styles.daySwitchText,
                { color: dayMode === 'TODAY' ? colors.primary : colors.textSecondary },
              ]}
            >
              Aujourd'hui
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.daySwitchBtn,
              dayMode === 'TOMORROW' && { backgroundColor: colors.card },
            ]}
            onPress={() => setDayMode('TOMORROW')}
            accessibilityRole="button"
            accessibilityState={{ selected: dayMode === 'TOMORROW' }}
          >
            <Text
              style={[
                styles.daySwitchText,
                { color: dayMode === 'TOMORROW' ? colors.primary : colors.textSecondary },
              ]}
            >
              Demain
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadData();
            }}
          />
        }
      >
        {loading && restaurants.length === 0 ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} />
        ) : (
          sortedRestaurants.map((ru) => {
            const isFav = ru.id === favoriteId;
            const isExpanded = ru.id === expandedId;
            const crowd = getCrowdForRestaurant(ru);
            const activeStands = dayMode === 'TODAY' ? ru.standsToday : ru.standsTomorrow;
            const hasMenu = Array.isArray(activeStands) && activeStands.length > 0;

            return (
              <View
                key={ru.id}
                style={[
                  styles.card,
                  { backgroundColor: colors.card, borderColor: isFav ? colors.primary : colors.border },
                  isFav && { borderWidth: 1.5 },
                ]}
              >
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => setExpandedId(isExpanded ? '' : ru.id)}
                  style={styles.cardHeader}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: isExpanded }}
                  accessibilityLabel={`${isExpanded ? 'Masquer' : 'Afficher'} les détails de ${ru.name}`}
                >
                  <View style={{ flex: 1 }}>
                    <View style={styles.nameRow}>
                      <TouchableOpacity
                        onPress={() => handleToggleFavorite(ru.id)}
                        style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}
                        accessibilityRole="button"
                        accessibilityLabel={isFav ? 'Retirer des restaurants favoris' : 'Ajouter aux restaurants favoris'}
                        accessibilityState={{ selected: isFav }}
                      >
                        <Ionicons
                          name={isFav ? 'star' : 'star-outline'}
                          size={20}
                          color={isFav ? '#F59E0B' : colors.textMuted}
                        />
                      </TouchableOpacity>
                      <Text style={[styles.ruName, { color: colors.text }]}>{ru.name}</Text>
                    </View>
                    <Text style={[styles.ruCampus, { color: colors.textSecondary }]}>
                      {ru.campus} • 🕒 {ru.hoursLabel}
                    </Text>
                  </View>

                  <View style={[styles.crowdBadge, { backgroundColor: crowd.bg }]}>
                    <View style={[styles.crowdDot, { backgroundColor: crowd.color }]} />
                    <View>
                      <Text style={[styles.crowdLabel, { color: crowd.color }]}>{crowd.label}</Text>
                      <Text style={[styles.crowdTime, { color: crowd.color }]}>{crowd.waitMinutes}</Text>
                    </View>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => setExpandedId(isExpanded ? '' : ru.id)}
                  style={[styles.menuToggleBar, { borderTopColor: colors.border }]}
                >
                  <Text style={[styles.menuToggleText, { color: colors.primary }]}>
                    {isExpanded
                      ? 'Masquer le menu'
                      : dayMode === 'TODAY'
                      ? '🍽️ Voir le menu du jour'
                      : '🍽️ Voir le menu de demain'}
                  </Text>
                  <Ionicons
                    name={isExpanded ? 'chevron-up' : 'chevron-down'}
                    size={18}
                    color={colors.primary}
                  />
                </TouchableOpacity>

                {isExpanded && (
                  <View style={styles.detailsBody}>
                    {hasMenu ? (
                      <>
                        {activeStands.map((stand, idx) => (
                          <View
                            key={idx}
                            style={[styles.standBox, { backgroundColor: colors.cardSecondary }]}
                          >
                            <Text style={[styles.standTitle, { color: colors.text }]}>{stand.name}</Text>
                            {stand.dishes.map((dish, dIdx) => (
                              <Text key={dIdx} style={[styles.dishText, { color: colors.textSecondary }]}>
                                • {dish}
                              </Text>
                            ))}
                          </View>
                        ))}
                        <Text style={[styles.disclaimerText, { color: colors.textMuted }]}>
                          Menu prévisionnel Crous (susceptible d'évoluer en cuisine)
                        </Text>
                      </>
                    ) : (
                      <View style={[styles.standBox, { backgroundColor: colors.cardSecondary }]}>
                        <Text style={[styles.dishText, { color: colors.textSecondary }]}>
                          Aucun menu publié par le Crous pour ce service.
                        </Text>
                      </View>
                    )}
                  </View>
                )}
              </View>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.screen,
    paddingTop: 10,
    paddingBottom: 10,
  },
  title: { fontSize: 24, fontWeight: '700' },
  subtitle: { fontSize: 13, marginTop: 2 },
  refreshBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS.control,
    borderWidth: 1,
  },
  daySwitchContainer: {
    paddingHorizontal: SPACING.screen,
    paddingBottom: 8,
  },
  daySwitchBox: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 12,
  },
  daySwitchBtn: {
    flex: 1,
    minHeight: 40,
    paddingVertical: 8,
    borderRadius: RADIUS.control,
    alignItems: 'center',
  },
  daySwitchText: {
    fontSize: 13,
    fontWeight: '700',
  },
  content: { padding: SPACING.screen, paddingTop: 10, paddingBottom: 40 },
  card: {
    borderRadius: RADIUS.card,
    padding: SPACING.card,
    marginBottom: 12,
    borderWidth: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  nameRow: { flexDirection: 'row', alignItems: 'center' },
  ruName: { fontSize: 16, fontWeight: '800', flexShrink: 1 },
  ruCampus: { fontSize: 12, marginTop: 4, marginLeft: 28 },
  crowdBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.control,
    gap: 6,
  },
  crowdDot: { width: 10, height: 10, borderRadius: 5 },
  crowdLabel: { fontSize: 12, fontWeight: '800' },
  crowdTime: { fontSize: 10, fontWeight: '600' },
  menuToggleBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  menuToggleText: {
    fontSize: 13,
    fontWeight: '700',
  },
  detailsBody: {
    marginTop: 10,
  },
  standBox: {
    padding: 12,
    borderRadius: RADIUS.control,
    marginBottom: 8,
  },
  standTitle: { fontSize: 13, fontWeight: '800', marginBottom: 4 },
  dishText: { fontSize: 13, lineHeight: 19 },
  disclaimerText: {
    fontSize: 11,
    fontStyle: 'italic',
    marginTop: 2,
    textAlign: 'center',
  },
});