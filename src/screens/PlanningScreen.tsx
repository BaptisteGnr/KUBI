import React, { useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  FlatList,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  PanResponder,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { CourseEvent } from '../services/adeParser';
import { getCachedCourses, getTasks, addTask, StudentTask } from '../services/storage';
import { RADIUS, SPACING, useThemeColors, DARK_COLORS } from '../theme/colors';
import { COURSE_TYPE_COLORS, COURSE_TYPE_LABELS } from '../constants/courseStyles';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

function generateDays(count = 35): Date[] {
  const days: Date[] = [];
  const start = new Date();
  for (let i = 0; i < count; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    if (d.getDay() !== 0) days.push(d);
  }
  return days;
}

export default function PlanningScreen() {
  const colors = useThemeColors();
  const styles = createStyles(colors);
  const [courses, setCourses] = useState<CourseEvent[]>([]);
  const [tasks, setTasks] = useState<StudentTask[]>([]);
  const [days] = useState<Date[]>(() => generateDays(35));
  const [selectedIndex, setSelectedIndex] = useState<number>(0);

  const flatListRef = useRef<FlatList<Date>>(null);

  // États pour la modale d'ajout de devoir lié à un cours
  const [selectedCourse, setSelectedCourse] = useState<CourseEvent | null>(null);
  const [taskTitle, setTaskTitle] = useState('');

  useFocusEffect(
    useCallback(() => {
      getCachedCourses().then(setCourses);
      getTasks().then(setTasks);
    }, [])
  );

  // Sélectionne un jour par son index et fait défiler le ruban du haut automatiquement
  const selectDayByIndex = useCallback(
    (newIndex: number) => {
      if (newIndex < 0 || newIndex >= days.length) return;
      setSelectedIndex(newIndex);
      flatListRef.current?.scrollToIndex({
        index: newIndex,
        animated: true,
        viewPosition: 0.3,
      });
    },
    [days.length]
  );

  // Détecteur de swipe horizontal sur la zone des cours
  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gestureState) => {
        // Active uniquement si le mouvement est nettement horizontal (et pas un scroll vertical)
        return Math.abs(gestureState.dx) > 25 && Math.abs(gestureState.dy) < 20;
      },
      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dx < -45) {
          // Swipe vers la gauche -> Jour suivant
          setSelectedIndex((prev) => {
            const next = Math.min(prev + 1, days.length - 1);
            flatListRef.current?.scrollToIndex({ index: next, animated: true, viewPosition: 0.3 });
            return next;
          });
        } else if (gestureState.dx > 45) {
          // Swipe vers la droite -> Jour précédent
          setSelectedIndex((prev) => {
            const next = Math.max(prev - 1, 0);
            flatListRef.current?.scrollToIndex({ index: next, animated: true, viewPosition: 0.3 });
            return next;
          });
        }
      },
    })
  ).current;

  const handleSaveTask = async () => {
    if (!selectedCourse || !taskTitle.trim()) return;
    const updated = await addTask({
      title: taskTitle.trim(),
      subject: selectedCourse.subject,
      dueDate: selectedCourse.startAt,
      linkedCourseUid: selectedCourse.uid,
    });
    setTasks(updated);
    setTaskTitle('');
    setSelectedCourse(null);
  };

  const selectedDate = days[selectedIndex] || new Date();
  const selectedDateStr = selectedDate.toDateString();

  const dayCourses = courses.filter(
    (c) => new Date(c.startAt).toDateString() === selectedDateStr
  );

  return (
    <SafeAreaView edges={['top']} style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Planning</Text>
        <TouchableOpacity style={styles.todayBtn} onPress={() => selectDayByIndex(0)}>
          <Text style={styles.todayBtnText}>Aujourd'hui</Text>
        </TouchableOpacity>
      </View>

      {/* RUBAN DES JOURS */}
      <View style={styles.daysWrapper}>
        <FlatList
          ref={flatListRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          data={days}
          keyExtractor={(item) => item.toDateString()}
          getItemLayout={(_, index) => ({ length: 60, offset: 60 * index, index })}
          contentContainerStyle={{ paddingHorizontal: 16 }}
          renderItem={({ item, index }) => {
            const isSelected = index === selectedIndex;
            const hasCourses = courses.some(
              (c) => new Date(c.startAt).toDateString() === item.toDateString()
            );

            return (
              <TouchableOpacity
                style={[styles.dayPill, isSelected && styles.dayPillSelected]}
                onPress={() => selectDayByIndex(index)}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`${item.toLocaleDateString('fr-FR', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                })}${hasCourses ? ', avec des cours' : ''}`}
              >
                <Text style={[styles.dayName, isSelected && styles.dayTextSelected]}>
                  {item.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '')}
                </Text>
                <Text style={[styles.dayNumber, isSelected && styles.dayTextSelected]}>
                  {item.getDate()}
                </Text>
                <View
                  style={[
                    styles.courseDot,
                    { backgroundColor: hasCourses ? (isSelected ? colors.primary : '#ffffff') : 'transparent' },
                  ]}
                />
              </TouchableOpacity>
            );
          }}
        />
      </View>

      {/* LISTE DES COURS (SWIPABLE GAUCHE/DROITE) */}
      <View style={{ flex: 1 }} {...panResponder.panHandlers}>
        <ScrollView contentContainerStyle={styles.listContent}>
          <View style={styles.dateHeaderRow}>
            <Text style={styles.selectedDateTitle}>
              {selectedDate.toLocaleDateString('fr-FR', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              })}
            </Text>
            <Text style={styles.swipeHint}>← Glisser →</Text>
          </View>

          {dayCourses.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>Aucun cours prévu ce jour-là ☕️</Text>
            </View>
          ) : (
            dayCourses.map((course) => {
              const isCancelled = course.changeStatus === 'CANCELLED';
              const isModified = course.changeStatus === 'MODIFIED';
              const color = isCancelled ? colors.textMuted : COURSE_TYPE_COLORS[course.type];
              const courseTasks = tasks.filter((t) => t.linkedCourseUid === course.uid);

              return (
                <TouchableOpacity
                  key={course.uid}
                  activeOpacity={0.75}
                  disabled={isCancelled}
                  onPress={() => setSelectedCourse(course)}
                  style={[
                    styles.courseCard,
                    { borderLeftColor: color },
                    isCancelled && styles.cancelledCard,
                  ]}
                >
                  <View style={styles.cardTopRow}>
                    <Text style={[styles.timeText, isCancelled && styles.strikeText]}>
                      {formatTime(course.startAt)} - {formatTime(course.endAt)}
                    </Text>

                    <View style={styles.badgesRow}>
                      {isCancelled && (
                        <View style={[styles.statusBadge, { backgroundColor: '#FEE2E2' }]}>
                          <Text style={[styles.statusText, { color: '#DC2626' }]}>ANNULÉ</Text>
                        </View>
                      )}
                      {isModified && (
                        <View style={[styles.statusBadge, { backgroundColor: '#FEF3C7' }]}>
                          <Text style={[styles.statusText, { color: '#D97706' }]}>MODIFIÉ</Text>
                        </View>
                      )}
                      <View style={[styles.typeBadge, { backgroundColor: color }]}>
                        <Text style={styles.typeText}>
                          {COURSE_TYPE_LABELS[course.type] || course.type}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <Text style={[styles.subjectText, isCancelled && styles.strikeText]}>
                    {course.subject}
                  </Text>
                  <View style={styles.locationRow}>
                    <MaterialIcons
                      name="meeting-room"
                      size={18}
                      color={colors.textSecondary}
                      style={styles.locationIcon}
                    />
                    <Text style={styles.detailText}>
                      {course.location || 'Salle non précisée'}
                    </Text>
                  </View>
                  <View style={styles.locationRow}>
                    <MaterialIcons
                      name="man"
                      size={18}
                      color={colors.textSecondary}
                      style={styles.locationIcon}
                    />
                    {course.teacher ? <Text style={styles.detailText}>{course.teacher}</Text> : null}
                  </View>
                  {isModified && course.previousInfo ? (
                  <View style={styles.locationRow}>
                    <MaterialIcons
                      name="warning"
                      size={18}
                      color="orange"
                      style={styles.locationIcon}
                    />
                    <Text style={styles.prevInfoText}>{course.previousInfo}</Text>
                  </View>) : null}
                  
                  
                  
                  {course.adminNote ? (
                    <View style={styles.locationRow}>
                    <MaterialIcons
                        name="info"
                        size={18}
                        color={colors.textSecondary}
                        style={styles.locationIcon}
                      />
                      <Text style={styles.adminNoteText}>{course.adminNote}</Text>
                    </View>
                  ) : null}

                  {courseTasks.length > 0 && (
                    <View style={styles.linkedTasksBox}>
                      {courseTasks.map((t) => (
                        <View key={t.id} style={styles.linkedTaskRow}>
                          <MaterialIcons
                            name={t.isCompleted ? 'check-box' : 'collections-bookmark'}
                            size={18}
                            color={t.isCompleted ? colors.primary : colors.textSecondary}
                            style={styles.linkedTaskIcon}
                          />
                          <Text style={styles.linkedTaskText}>{t.title}</Text>
                        </View>
                      ))}
                    </View>
                  )}

                  {!isCancelled && (
                    <View style={styles.locationRowAddTask}>
                    <MaterialIcons
                        name="add"
                        size={18}
                        color={colors.textSecondary}
                        style={styles.locationIcon}
                      />
                      <Text style={styles.adminNoteText}>Appuyer pour noter un devoir</Text>
                    </View>
                    
                  )}
                </TouchableOpacity>
              );
            })
          )}
        </ScrollView>
      </View>

      {/* MODALE D'AJOUT DE DEVOIR LIÉ AU COURS */}
      <Modal visible={!!selectedCourse} transparent animationType="slide">
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Ajouter un devoir</Text>
            {selectedCourse && (
              <Text style={styles.modalSubtitle}>
                Pour : {selectedCourse.subject} ({selectedCourse.type}) —{' '}
                {new Date(selectedCourse.startAt).toLocaleDateString('fr-FR', {
                  weekday: 'short',
                  day: 'numeric',
                  month: 'short',
                })}{' '}
                à {formatTime(selectedCourse.startAt)}
              </Text>
            )}

            <TextInput
              style={styles.input}
              placeholder="Ex: Finir le TP, préparer l'exposé..."
              placeholderTextColor={colors.textMuted}
              value={taskTitle}
              onChangeText={setTaskTitle}
              autoFocus
            />

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => {
                  setSelectedCourse(null);
                  setTaskTitle('');
                }}
              >
                <Text style={styles.cancelBtnText}>Annuler</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.saveBtn} onPress={handleSaveTask}>
                <Text style={styles.saveBtnText}>Enregistrer</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const createStyles = (colors: typeof DARK_COLORS) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.screen,
    paddingTop: 10,
    paddingBottom: 12,
  },
  title: { fontSize: 24, fontWeight: '700', color: colors.text },
  todayBtn: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 14,
    minHeight: 40,
    justifyContent: 'center',
    borderRadius: RADIUS.pill,
  },
  todayBtnText: { color: colors.primary, fontWeight: '700', fontSize: 13 },
  daysWrapper: { paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  dayPill: {
    width: 52,
    height: 68,
    borderRadius: RADIUS.control,
    backgroundColor: colors.card,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  dayPillSelected: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  dayName: { fontSize: 12, color: colors.textSecondary, textTransform: 'capitalize', fontWeight: '600' },
  dayNumber: { fontSize: 18, fontWeight: '800', color: colors.text, marginTop: 2 },
  dayTextSelected: { color: colors.primary },
  courseDot: { width: 5, height: 5, borderRadius: 3, marginTop: 4 },
  listContent: { padding: SPACING.screen, paddingBottom: 40 },
  dateHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  selectedDateTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textSecondary,
    textTransform: 'capitalize',
  },
  swipeHint: { fontSize: 12, color: colors.textMuted, fontWeight: '500' },
  courseCard: {
    backgroundColor: colors.card,
    borderRadius: RADIUS.card,
    padding: SPACING.card,
    marginBottom: 12,
    borderLeftWidth: 5,
    shadowColor: colors.text,
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  cancelledCard: { opacity: 0.7, backgroundColor: colors.cardSecondary },
  cardTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  timeText: { fontSize: 14, fontWeight: '700', color: colors.textSecondary },
  badgesRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  typeBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  typeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  statusText: { fontSize: 10, fontWeight: '800' },
  subjectText: { fontSize: 17, fontWeight: '700', color: colors.text, marginBottom: 6 },
  strikeText: { textDecorationLine: 'line-through', color: colors.textSecondary },
  locationRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  locationRowAddTask: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  locationIcon: { marginRight: 8 },
  detailText: { flex: 1, fontSize: 13, color: colors.textSecondary, marginTop: 2 },
  prevInfoText: { flex: 1,fontSize: 12, color: '#D97706', fontWeight: '600', marginTop: 2 },
  adminNoteText: { fontSize: 12, color: '#2563EB', fontWeight: '500', marginTop: 4 },
  linkedTasksBox: {
    marginTop: 10,
    backgroundColor: colors.primarySoft,
    padding: 10,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  linkedTaskRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  linkedTaskIcon: { marginRight: 8 },
  linkedTaskText: { flex: 1, fontSize: 13, color: colors.primaryText, fontWeight: '600' },
  tapHint: { fontSize: 11, color: colors.textMuted, marginTop: 8, fontWeight: '500' },
  emptyBox: {
    backgroundColor: colors.card,
    padding: 24,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  emptyText: { color: colors.textSecondary, fontSize: 15 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: colors.card,
    borderTopLeftRadius: RADIUS.card,
    borderTopRightRadius: RADIUS.card,
    padding: SPACING.card,
    paddingBottom: 36,
  },
  modalTitle: { fontSize: 20, fontWeight: '800', color: colors.text, marginBottom: 4 },
  modalSubtitle: { fontSize: 14, color: colors.primary, fontWeight: '600', marginBottom: 16 },
  input: {
    backgroundColor: colors.cardSecondary,
    borderRadius: RADIUS.control,
    padding: 14,
    fontSize: 16,
    color: colors.text,
    marginBottom: 18,
  },
  modalButtons: { flexDirection: 'row', gap: 12 },
  cancelBtn: {
    flex: 1,
    padding: 14,
    borderRadius: RADIUS.control,
    backgroundColor: colors.cardSecondary,
    alignItems: 'center',
  },
  cancelBtnText: { fontWeight: '700', color: colors.textSecondary },
  saveBtn: {
    flex: 1,
    padding: 14,
    borderRadius: RADIUS.control,
    backgroundColor: colors.primary,
    alignItems: 'center',
  },
  saveBtnText: { fontWeight: '700', color: '#FFFFFF' },
});
