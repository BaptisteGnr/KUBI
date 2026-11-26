import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { CourseEvent } from '../services/adeParser';
import {
  getCachedCourses,
  syncCoursesFromAde,
  getUserName,
  getTasks,
  StudentTask,
} from '../services/storage';
import {
  getCachedRestaurants,
  getFavoriteRuId,
  getCrowdForRestaurant,
  CampusRestaurant,
  CrowdInfo,
} from '../services/crousService';
import { useThemeColors, DARK_COLORS } from '../theme/colors';
import ZimbraUnreadButton from '../components/ZimbraUnreadButton';




const TYPE_COLORS: Record<string, string> = {
  CM: '#2563EB',
  TD: '#16A34A',
  TP: '#9333EA',
  EXAM: '#DC2626',
  OTHER: '#64748B',
};

const TYPE_LABELS: Record<string, string> = {
  CM: 'CM',
  TD: 'TD',
  TP: 'TP',
  EXAM: 'EXAM',
  OTHER: 'AUTRE',
};

function formatTime(isoString: string): string {
  return new Date(isoString).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

function formatDateShort(isoString: string): string {
  return new Date(isoString).toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

export function getUrgentColors(colors: typeof DARK_COLORS) {
  const isDark = colors.background === DARK_COLORS.background;
  return {
    bg: isDark ? '#3B0D0C' : '#FEF2F2',
    border: isDark ? '#7F1D1D' : '#FECACA',
    badge: '#DC2626',
    title: isDark ? '#FCA5A5' : '#7F1D1D',
    sub: isDark ? '#F87171' : '#991B1B',
  };
}

export function getExamUrgency(isoDate: string, colors = DARK_COLORS) {
  const isDark = colors.background === DARK_COLORS.background;
  const target = new Date(isoDate);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTarget = new Date(target.getFullYear(), target.getMonth(), target.getDate());
  const diffDays = Math.round((startOfTarget.getTime() - startOfToday.getTime()) / (1000 * 60 * 60 * 24));

  let label = '';
  if (diffDays <= 0) label = "Aujourd'hui";
  else if (diffDays === 1) label = 'Demain';
  else label = `J-${diffDays}`;

  if (diffDays <= 7) {
    return { label, ...getUrgentColors(colors) };
  }
  if (diffDays <= 21) {
    return {
      label,
      bg: isDark ? '#3B1806' : '#FFF7ED',
      border: isDark ? '#9A3412' : '#FED7AA',
      badge: '#EA580C',
      title: isDark ? '#FDBA74' : '#7C2D12',
      sub: isDark ? '#FB923C' : '#9A3412',
    };
  }
  return {
    label,
    bg: isDark ? '#072C16' : '#F0FDF4',
    border: isDark ? '#166534' : '#BBF7D0',
    badge: '#16A34A',
    title: isDark ? '#86EFAC' : '#14532D',
    sub: isDark ? '#4ADE80' : '#166534',
  };
}

interface TodayScreenProps {
  onOpenOnboarding: () => void;
}

export default function TodayScreen({ onOpenOnboarding }: TodayScreenProps) {
  const colors = useThemeColors();
  const styles = createStyles(colors);
  const navigation = useNavigation<any>();
  const [courses, setCourses] = useState<CourseEvent[]>([]);
  const [tasks, setTasks] = useState<StudentTask[]>([]);
  const [favRu, setFavRu] = useState<CampusRestaurant | null>(null);
  const [favRuCrowd, setFavRuCrowd] = useState<CrowdInfo | null>(null);

  const [userName, setUserName] = useState<string>('');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    const savedName = await getUserName();
    
    setUserName(savedName);

    // Chargement du RU favori & affluence
    const favId = await getFavoriteRuId();
    const restaurantsList = await getCachedRestaurants();
    const ruObj = restaurantsList.find((r) => r.id === favId) || restaurantsList[0];
    setFavRu(ruObj);
    setFavRuCrowd(getCrowdForRestaurant(ruObj));

    const storedTasks = await getTasks();
    setTasks(storedTasks.filter((t) => !t.isCompleted));

    const cached = await getCachedCourses();
    if (cached.length > 0) {
      setCourses(cached);
      setLoading(false);
    }

    try {
      const fresh = await syncCoursesFromAde();
      setCourses(fresh);
    } catch (e) {
      console.warn('Mode hors-ligne:', e);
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

  const now = new Date();
  const upcomingCourses = courses.filter((c) => new Date(c.endAt) > now && c.changeStatus !== 'CANCELLED');
  const nextCourse = upcomingCourses[0];
  const nextCourseTasks = nextCourse ? tasks.filter((t) => t.linkedCourseUid === nextCourse.uid) : [];

  const todayStr = now.toDateString();
  const restOfToday = upcomingCourses
    .slice(1)
    .filter((c) => new Date(c.startAt).toDateString() === todayStr);

  const upcomingExams = upcomingCourses.filter((c) => c.type === 'EXAM').slice(0, 3);

  return (
    <SafeAreaView edges={['top']} style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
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
        {/* EN-TÊTE + BOUTON RÉGLAGES */}
        <View style={styles.topHeader}>
          <View>
            <Text style={styles.greeting}>Bonjour</Text>
            <Text style={styles.greeting}>{userName ? `${userName}` : ''} 👋</Text>
            <Text style={styles.subtitle}>
              {now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, }}>
            <ZimbraUnreadButton />
          <TouchableOpacity style={styles.settingsBtn} onPress={onOpenOnboarding}>
            <Ionicons name="settings-outline" size={22} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>
        </View>

        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} />
        ) : (
          <>
            {/* CARTE PRINCIPALE : PROCHAIN COURS */}
            <Text style={styles.sectionTitle}>Prochain cours</Text>
            {nextCourse ? (
              <View>
                <View style={styles.heroCard}>
                  <View style={styles.heroHeader}>
                    <View>
                      <Text style={styles.heroDateSmall}>{formatDateShort(nextCourse.startAt)}</Text>
                      <Text style={styles.heroStartTimeBig}>{formatTime(nextCourse.startAt)}</Text>
                      <Text style={styles.heroEndTimeSmall}>Fin à {formatTime(nextCourse.endAt)}</Text>
                    </View>

                    <View style={[styles.typePill, { backgroundColor: TYPE_COLORS[nextCourse.type] }]}>
                      <Text style={styles.typePillText}>{TYPE_LABELS[nextCourse.type] || nextCourse.type}</Text>
                    </View>
                  </View>

                  <Text style={styles.heroSubjectBig}>{nextCourse.subject}</Text>

                  <View style={styles.metaGroup}>
                    <Text style={styles.heroMetaLine}>📍 {nextCourse.location || 'Salle non précisée'}</Text>
                    {nextCourse.teacher ? (
                      <Text style={styles.heroMetaLine}>👤 {nextCourse.teacher}</Text>
                    ) : null}
                  </View>

                  {nextCourse.adminNote ? (
                    <View style={styles.noteBox}>
                      <Text style={styles.noteText}>ℹ️ {nextCourse.adminNote}</Text>
                    </View>
                  ) : null}
                </View>

                {nextCourseTasks.length > 0 && (
                  <View style={styles.todoCard}>
                    <Text style={styles.todoCardTitle}>Travail à faire</Text>
                    {nextCourseTasks.map((t) => (
                      <View key={t.id} style={styles.todoRow}>
                        <View style={styles.todoBullet} />
                        <Text style={styles.todoItemText}>{t.title}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            ) : (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>Aucun cours à venir dans ton flux ADE.</Text>
              </View>
            )}

            {/* APERÇU DU RU FAVORI DU JOUR */}
            {/* APERÇU DU RU FAVORI (NOUVEAU DESIGN) */}
{favRu && (
  <>
    <Text style={[styles.sectionTitle, { color: colors.text }]}>Ce midi au RU</Text>
    <View
      style={[
        styles.ruCardContainer,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
    >
      {/* Colonne gauche : Étoile + Label, Nom du RU, Pilule horaires */}
                      <View style={styles.ruLeftCol}>
                        <View style={styles.ruFavTagRow}>
                          <Ionicons name="star" size={14} color="#F59E0B" />
                          <Text style={[styles.ruFavTagText, { color: colors.textSecondary }]}>
                            RU Favori
                          </Text>
                        </View>

                        <Text style={[styles.ruNameBig, { color: colors.text }]} numberOfLines={2}>
                          {favRu.name}
                        </Text>

                        <View
                          style={[
                            styles.ruHoursPill,
                            { backgroundColor: colors.cardSecondary, borderColor: colors.border },
                          ]}
                        >
                          <Text style={[styles.ruHoursText, { color: colors.textSecondary }]}>
                            🕒 {favRu.hoursLabel}
                          </Text>
                        </View>
                      </View>

                      {/* Bouton droit proéminent "Voir le menu" */}
                      <TouchableOpacity
                        activeOpacity={0.}
                        style={[
                          styles.ruMenuCircleBtn,
                          { backgroundColor: colors.primary },
                        ]}
                        onPress={() => navigation.navigate('Midi')}
                      >
                        <Text style={styles.ruMenuCircleText}>Voir{'\n'}le{'\n'}menu</Text>
                      </TouchableOpacity>
                    </View>
                  </>
                )}

            {/* PROCHAINS CONTRÔLES */}
            <Text style={styles.sectionTitle}>Contrôles à venir</Text>
            {upcomingExams.length > 0 ? (
              upcomingExams.map((exam) => {
                const urgency = getExamUrgency(exam.startAt, colors);
                return (
                  <View
                    key={exam.uid}
                    style={[
                      styles.examCard,
                      { backgroundColor: urgency.bg, borderColor: urgency.border },
                    ]}
                  >
                    <View style={styles.rowBetween}>
                      <View style={[styles.urgencyBadge, { backgroundColor: urgency.badge }]}>
                        <Text style={styles.urgencyText}>{urgency.label}</Text>
                      </View>
                      <Text style={[styles.examDate, { color: urgency.sub }]}>
                        {new Date(exam.startAt).toLocaleDateString('fr-FR', {
                          weekday: 'short',
                          day: 'numeric',
                          month: 'short',
                        })}{' '}
                        à {formatTime(exam.startAt)}
                      </Text>
                    </View>
                    <Text style={[styles.examSubject, { color: urgency.title }]}>{exam.subject}</Text>
                    <Text style={[styles.examLocation, { color: urgency.sub }]}>
                      📍 {exam.location || 'Salle à confirmer'}
                    </Text>
                  </View>
                );
              })
            ) : (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>Aucun contrôle prévu prochainement 🎉</Text>
              </View>
            )}
          </>
        )}
      </ScrollView>

    </SafeAreaView>
  );
}

const createStyles = (colors: typeof DARK_COLORS) => {
  const urgent = getUrgentColors(colors);
  return StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scrollContent: { padding: 20, paddingBottom: 40 },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  greeting: { fontSize: 28, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 15, color: colors.textSecondary, textTransform: 'capitalize' },
  settingsBtn: {
    backgroundColor: colors.card,
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: colors.text, marginTop: 16, marginBottom: 10 },
  heroCard: {
    backgroundColor: colors.card,
    borderRadius: 24,
    padding: 20,
    shadowColor: colors.text,
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
    borderWidth: 1,
    borderColor: colors.border,
  },
  heroHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  heroDateSmall: { fontSize: 17, fontWeight: '600', color: colors.textSecondary, textTransform: 'capitalize', marginBottom: 2 },
  heroStartTimeBig: { fontSize: 60, fontWeight: '800', color: colors.text, lineHeight: 70 },
  heroEndTimeSmall: { fontSize: 13, fontWeight: '500', color: colors.textMuted, marginTop: 2 },
  typePill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12 },
  typePillText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },
  heroSubjectBig: { fontSize: 22, fontWeight: '800', color: colors.text, marginBottom: 12, lineHeight: 28 },
  metaGroup: { gap: 5 },
  heroMetaLine: { fontSize: 15, fontWeight: '600', color: colors.textSecondary },
  noteBox: { marginTop: 12, backgroundColor: '#FEF3C7', padding: 10, borderRadius: 10 },
  noteText: { fontSize: 13, color: '#92400E', fontWeight: '500' },
  todoCard: {
    backgroundColor: urgent.bg,
    borderColor: urgent.border,
    borderWidth: 1,
    borderRadius: 22,
    padding: 18,
    marginTop: 10,
  },
  todoCardTitle: { fontSize: 15, fontWeight: '800', color: urgent.badge, marginBottom: 10 },
  todoRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  todoBullet: { width: 12, height: 2.5, backgroundColor: urgent.badge, borderRadius: 2, marginRight: 10 },
  todoItemText: { fontSize: 14, fontWeight: '600', color: urgent.title, flex: 1 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  miniCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    padding: 14,
    borderRadius: 14,
    marginBottom: 8,
  },
  dot: { width: 10, height: 10, borderRadius: 5, marginRight: 12 },
  miniSubject: { fontSize: 15, fontWeight: '600', color: colors.text },
  miniDetails: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
  examCard: { borderWidth: 1, padding: 14, borderRadius: 14, marginBottom: 10 },
  urgencyBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  urgencyText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  examDate: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },
  examSubject: { fontSize: 16, fontWeight: '700', marginVertical: 2 },
  examLocation: { fontSize: 13 },
  emptyCard: { backgroundColor: colors.card, padding: 16, borderRadius: 14 },
  emptyText: { color: colors.textSecondary, fontSize: 14 },
  // CARTE RU FAVORI (CROQUIS)
  ruCardContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    gap: 14,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  ruLeftCol: {
    flex: 1,
    alignItems: 'flex-start',
  },
  ruFavTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 4,
  },
  ruFavTagText: {
    fontSize: 12,
    fontWeight: '700',
  },
  ruNameBig: {
    fontSize: 19,
    fontWeight: '800',
    lineHeight: 24,
    marginBottom: 10,
  },
  ruHoursPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
  },
  ruHoursText: {
    fontSize: 12,
    fontWeight: '600',
  },
  ruMenuCircleBtn: {
    width: 84,
    height: 84,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#2959ad',
    shadowOpacity: 0.50,
    shadowOffset: { width: 2, height: 4 },
    shadowRadius: 8,
    elevation: 4,
  },
  ruMenuCircleText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 16,
  },
});}
