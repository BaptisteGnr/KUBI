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
  CampusRestaurant,
} from '../services/crousService';
import { RADIUS, SPACING, useThemeColors, DARK_COLORS } from '../theme/colors';
import { COURSE_TYPE_COLORS, COURSE_TYPE_LABELS } from '../constants/courseStyles';
import ZimbraUnreadButton from '../components/ZimbraUnreadButton';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';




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
            <Text style={styles.greeting} numberOfLines={1}>
              Bonjour{userName ? `, ${userName}` : ''}
            </Text>
            <Text style={styles.subtitle}>
              {now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, }}>
            <ZimbraUnreadButton />
          <TouchableOpacity
            style={styles.settingsBtn}
            onPress={onOpenOnboarding}
            accessibilityRole="button"
            accessibilityLabel="Ouvrir les réglages"
          >
            <Ionicons name="settings-outline" size={22} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>
        </View>

        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} />
        ) : (
          <>
            <View style={styles.sectionHeading}>
              <Text style={styles.sectionTitle}>Cours Suivant </Text>
              <TouchableOpacity
                onPress={() => navigation.navigate('Planning')}
                accessibilityRole="button"
                accessibilityLabel="Voir le planning"
              >
                <Text style={styles.sectionAction}>Planning</Text>
              </TouchableOpacity>
            </View>
            {nextCourse ? (
              <View style={styles.heroCard}>
                <Text style={styles.heroStartSmall}>Début du cours à</Text>
                <View style={styles.courseTopRow}>
                  <Text style={styles.heroStartTimeBig}>{formatTime(nextCourse.startAt)}</Text>
                  <View style={[styles.typePill, { backgroundColor: COURSE_TYPE_COLORS[nextCourse.type] }]}>
                    <Text style={styles.typePillText}>
                      {COURSE_TYPE_LABELS[nextCourse.type] || nextCourse.type}
                    </Text>
                  </View>
                </View>
                <Text style={styles.heroDateSmall}>{formatDateShort(nextCourse.startAt)}</Text>
                <Text style={styles.heroSubjectBig} numberOfLines={2}>{nextCourse.subject}</Text>

                <View style={styles.locationRow}>
                  <MaterialIcons
                    name="meeting-room"
                    size={24}
                    color={colors.text}
                    style={styles.locationIcon}
                  />
                  <Text style={styles.heroMetaLine}>
                    {nextCourse.location || 'Salle non précisée'} · jusqu’à {formatTime(nextCourse.endAt)}
                  </Text>
                </View>
                {nextCourse.adminNote ? (
                  <Text style={styles.noteText} numberOfLines={2}>{nextCourse.adminNote}</Text>
                ) : null}
                {nextCourseTasks.length > 0 && (
                  <View style={styles.todoCard}>
                    <Text style={styles.todoCardTitle}>
                      {nextCourseTasks.length === 1 ? 'À préparer' : `${nextCourseTasks.length} tâches liées`}
                    </Text>
                    <Text style={styles.todoItemText} numberOfLines={1}>
                      {nextCourseTasks[0].title}
                    </Text>
                    {nextCourseTasks.length > 1 ? (
                      <Text style={styles.todoMoreText}>et {nextCourseTasks.length - 1} autre(s)</Text>
                    ) : null}
                  </View>
                )}
              </View>
            ) : (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>Aucun cours à venir.</Text>
              </View>
            )}

            {favRu ? (
              <>
                <View style={styles.sectionHeading}>
                  <Text style={styles.sectionTitle}>Restaurant</Text>
                  <TouchableOpacity
                    onPress={() => navigation.navigate('Midi')}
                    accessibilityRole="button"
                    accessibilityLabel="Voir les menus du restaurant"
                  >
                    <Text style={styles.sectionAction}>Menu</Text>
                  </TouchableOpacity>
                </View>
                <TouchableOpacity
                  style={styles.restaurantRow}
                  onPress={() => navigation.navigate('Midi')}
                  activeOpacity={0.75}
                  accessibilityRole="button"
                  accessibilityLabel={`Voir le menu de ${favRu.name}`}
                >
                  <View style={styles.restaurantText}>
                    <Text style={styles.restaurantName} numberOfLines={1}>{favRu.name}</Text>
                    <Text style={styles.restaurantHours} numberOfLines={1}>{favRu.hoursLabel}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                </TouchableOpacity>
              </>
            ) : null}

            <View style={styles.sectionHeading}>
              <Text style={styles.sectionTitle}>Contrôles</Text>
              <TouchableOpacity
                onPress={() => navigation.navigate('Devoirs')}
                accessibilityRole="button"
                accessibilityLabel="Voir tous les devoirs et contrôles"
              >
                <Text style={styles.sectionAction}>Tout voir</Text>
              </TouchableOpacity>
            </View>
            {upcomingExams.length > 0 ? (
              upcomingExams.slice(0, 2).map((exam) => {
                const urgency = getExamUrgency(exam.startAt, colors);
                return (
                  <View
                    key={exam.uid}
                    style={[
                      styles.examCard,
                      { backgroundColor: urgency.bg, borderColor: urgency.border },
                    ]}
                  >
                    <View style={styles.examHeader}>
                      <Text style={[styles.examSubject, { color: urgency.title }]} numberOfLines={1}>
                        {exam.subject}
                      </Text>
                      <View style={[styles.urgencyBadge, { backgroundColor: urgency.badge }]}>
                        <Text style={styles.urgencyText}>{urgency.label}</Text>
                      </View>
                    </View>
                    <Text style={[styles.examDate, { color: urgency.sub }]}>
                      {new Date(exam.startAt).toLocaleDateString('fr-FR', {
                        weekday: 'short',
                        day: 'numeric',
                        month: 'short',
                      })} · {formatTime(exam.startAt)}
                    </Text>
                  </View>
                );
              })
            ) : (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>Aucun contrôle prévu prochainement.</Text>
              </View>
            )}
          </>
        )}
      </ScrollView>

    </SafeAreaView>
  );
}

const createStyles = (colors: typeof DARK_COLORS) => {
  return StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scrollContent: { padding: SPACING.screen, paddingBottom: 40 },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.section,
  },
  greeting: { fontSize: 24, fontWeight: '700', color: colors.text },
  subtitle: { fontSize: 14, color: colors.textSecondary, textTransform: 'capitalize', marginTop: 4 },
  settingsBtn: {
    backgroundColor: colors.card,
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: RADIUS.control,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: SPACING.section,
    marginBottom: SPACING.small,
  },
  sectionAction: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '600',
  },
  heroCard: {
    backgroundColor: colors.card,
    borderRadius: RADIUS.card,
    padding: SPACING.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  courseTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  heroStartSmall: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  heroDateSmall: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.textSecondary,
    textTransform: 'capitalize',
  },
  heroStartTimeBig: { fontSize: 36, fontWeight: '700', color: colors.text, lineHeight: 42 },
  typePill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: RADIUS.control },
  typePillText: { color: '#FFFFFF', fontWeight: '700', fontSize: 12 },
  heroSubjectBig: {
    fontSize: 19,
    fontWeight: '700',
    color: colors.text,
    marginTop: 8,
    marginBottom: 8,
    lineHeight: 24,
  },
  locationRow: { flexDirection: 'row', alignItems: 'center' },
  locationIcon: { marginRight: 8 },
  heroMetaLine: { flex: 1, fontSize: 14, fontWeight: '500', color: colors.textSecondary },
  noteText: {
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: '500',
    marginTop: 8,
  },
  todoCard: {
    backgroundColor: colors.primarySoft,
    borderRadius: RADIUS.control,
    padding: 10,
    marginTop: 12,
  },
  todoCardTitle: { fontSize: 12, fontWeight: '700', color: colors.primaryText, marginBottom: 3 },
  todoItemText: { fontSize: 13, fontWeight: '500', color: colors.text },
  todoMoreText: { fontSize: 11, color: colors.textSecondary, marginTop: 2 },
  restaurantRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 68,
    backgroundColor: colors.card,
    paddingHorizontal: SPACING.card,
    paddingVertical: 12,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  restaurantText: { flex: 1, paddingRight: 10 },
  restaurantName: { fontSize: 15, fontWeight: '600', color: colors.text },
  restaurantHours: { fontSize: 12, color: colors.textSecondary, marginTop: 3 },
  examHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  examCard: {
    borderWidth: 1,
    padding: 12,
    borderRadius: RADIUS.control,
    marginBottom: SPACING.small,
  },
  examSubject: { flex: 1, fontSize: 14, fontWeight: '600' },
  urgencyBadge: { paddingHorizontal: 7, paddingVertical: 4, borderRadius: 6 },
  urgencyText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' },
  examDate: { fontSize: 12, fontWeight: '500', marginTop: 4 },
  emptyCard: {
    backgroundColor: colors.card,
    padding: SPACING.card,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyText: { color: colors.textSecondary, fontSize: 14 },
});}
