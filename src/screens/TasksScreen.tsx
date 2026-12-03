import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { CourseEvent } from '../services/adeParser';
import {
  getCachedCourses,
  getTasks,
  addTask,
  toggleTask,
  deleteTask,
  StudentTask,
} from '../services/storage';
import { getExamUrgency } from './TodayScreen';
import { RADIUS, SPACING, useThemeColors, DARK_COLORS } from '../theme/colors';

type BucketKey = 'WEEK' | 'SOON' | 'LATER';

function getDaysDiff(isoDate: string): number {
  const target = new Date(isoDate);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTarget = new Date(target.getFullYear(), target.getMonth(), target.getDate());
  return Math.round((startOfTarget.getTime() - startOfToday.getTime()) / (1000 * 60 * 60 * 24));
}

function getBucket(isoDate: string): BucketKey {
  const diff = getDaysDiff(isoDate);
  if (diff <= 7) return 'WEEK';
  if (diff <= 21) return 'SOON';
  return 'LATER';
}

function getDayBadge(isoDate: string): string {
  const diff = getDaysDiff(isoDate);
  if (diff < 0) return 'En retard';
  if (diff === 0) return "Aujourd'hui";
  if (diff === 1) return 'Demain';
  return `J-${diff}`;
}

export default function TasksScreen() {
  const colors = useThemeColors();
  const styles = createStyles(colors);
  const [tasks, setTasks] = useState<StudentTask[]>([]);
  const [exams, setExams] = useState<CourseEvent[]>([]);
  const [subjects, setSubjects] = useState<string[]>([]);

  // État d'ouverture des cases (LATER est fermé par défaut pour éviter les longues listes)
  const [openBuckets, setOpenBuckets] = useState<Record<string, boolean>>({
    TASK_WEEK: true,
    TASK_SOON: true,
    TASK_LATER: false,
    EXAM_WEEK: true,
    EXAM_SOON: true,
    EXAM_LATER: false,
  });

  const toggleBucket = (key: string) => {
    setOpenBuckets((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Modale d'ajout rapide
  const [modalVisible, setModalVisible] = useState(false);
  const [title, setTitle] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  const [selectedCourseUid, setSelectedCourseUid] = useState<string | undefined>(undefined);
  const [dueDate, setDueDate] = useState<string>(new Date().toISOString());

  useFocusEffect(
    useCallback(() => {
      getTasks().then(setTasks);
      getCachedCourses().then((courses) => {
        const now = new Date();
        const futureCourses = courses.filter((c) => new Date(c.endAt) > now && c.changeStatus !== 'CANCELLED');

        setExams(futureCourses.filter((c) => c.type === 'EXAM'));

        const uniqueSubjects = Array.from(new Set(courses.map((c) => c.subject))).sort();
        setSubjects(uniqueSubjects);
        if (uniqueSubjects.length > 0 && !selectedSubject) {
          setSelectedSubject(uniqueSubjects[0]);
        }
      });
    }, [selectedSubject])
  );

  const handleSelectSubject = async (subj: string) => {
    setSelectedSubject(subj);
    const courses = await getCachedCourses();
    const now = new Date();
    const nextSession = courses.find((c) => c.subject === subj && new Date(c.startAt) > now);
    if (nextSession) {
      setDueDate(nextSession.startAt);
      setSelectedCourseUid(nextSession.uid);
    } else {
      setSelectedCourseUid(undefined);
    }
  };

  const handleCreate = async () => {
    if (!title.trim()) return;
    const updated = await addTask({
      title: title.trim(),
      subject: selectedSubject || 'Général',
      dueDate,
      linkedCourseUid: selectedCourseUid,
    });
    setTasks(updated);
    setTitle('');
    setModalVisible(false);
  };

  const BUCKETS: { key: BucketKey; title: string; dotColor: string }[] = [
    { key: 'WEEK', title: 'Cette semaine (≤ 7j)', dotColor: colors.primary },
    { key: 'SOON', title: 'Prochainement (8 - 21j)', dotColor: colors.primaryText },
    { key: 'LATER', title: 'Plus tard (+21j)', dotColor: colors.textSecondary },
  ];

  return (
    <SafeAreaView edges={['top']} style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Devoirs & Contrôles</Text>
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => setModalVisible(true)}
          accessibilityRole="button"
          accessibilityLabel="Ajouter un devoir"
        >
          <Ionicons name="add" size={22} color={colors.card} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* SECTION 1 : DEVOIRS RANGÉS PAR ÉCHÉANCE */}
        <Text style={styles.sectionTitle}>Travail à faire ({tasks.filter((t) => !t.isCompleted).length})</Text>

        {tasks.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>
              Aucun devoir enregistré. Appuie sur "+" ou sur un cours dans le Planning !
            </Text>
          </View>
        ) : (
          BUCKETS.map((bucket) => {
            const bucketTasks = tasks.filter((t) => getBucket(t.dueDate) === bucket.key);
            if (bucketTasks.length === 0) return null;

            const stateKey = `TASK_${bucket.key}`;
            const isOpen = openBuckets[stateKey];

            return (
              <View key={stateKey} style={styles.bucketContainer}>
                <TouchableOpacity
                  style={styles.bucketHeader}
                  onPress={() => toggleBucket(stateKey)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: isOpen }}
                >
                  <View style={styles.bucketTitleRow}>
                    <View style={[styles.bucketDot, { backgroundColor: bucket.dotColor }]} />
                    <Text style={styles.bucketTitle}>{bucket.title}</Text>
                    <View style={styles.countPill}>
                      <Text style={styles.countText}>{bucketTasks.length}</Text>
                    </View>
                  </View>
                  <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textSecondary} />
                </TouchableOpacity>

                {isOpen &&
                  bucketTasks.map((task) => (
                    <View key={task.id} style={[styles.taskCard, task.isCompleted && styles.taskCompleted]}>
                      <TouchableOpacity
                        style={styles.checkbox}
                        onPress={async () => setTasks(await toggleTask(task.id))}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: task.isCompleted }}
                        accessibilityLabel={`Marquer ${task.title} comme ${task.isCompleted ? 'à faire' : 'terminé'}`}
                      >
                        <Ionicons
                          name={task.isCompleted ? 'checkbox' : 'square-outline'}
                          size={24}
                          color={task.isCompleted ? colors.primary : colors.textSecondary}
                        />
                      </TouchableOpacity>

                      <View style={{ flex: 1 }}>
                        <View style={styles.taskTopRow}>
                          <Text style={[styles.taskTitle, task.isCompleted && styles.strikeText]}>
                            {task.title}
                          </Text>
                          <Text style={styles.dayTag}>{getDayBadge(task.dueDate)}</Text>
                        </View>
                        <Text style={styles.taskMeta}>
                          {task.subject} •{' '}
                          {new Date(task.dueDate).toLocaleDateString('fr-FR', {
                            weekday: 'short',
                            day: 'numeric',
                            month: 'short',
                          })}
                        </Text>
                      </View>

                      <TouchableOpacity
                        onPress={async () => setTasks(await deleteTask(task.id))}
                        style={{ padding: 6 }}
                        accessibilityRole="button"
                        accessibilityLabel={`Supprimer ${task.title}`}
                      >
                        <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
                      </TouchableOpacity>
                    </View>
                  ))}
              </View>
            );
          })
        )}

        {/* SECTION 2 : CONTRÔLES OFFICIELS PAR URGENCE (ROUGE -> ORANGE -> VERT) */}
        <Text style={styles.sectionTitle}>Contrôles officiels ({exams.length})</Text>

        {BUCKETS.map((bucket) => {
          const bucketExams = exams.filter((e) => getBucket(e.startAt) === bucket.key);
          if (bucketExams.length === 0) return null;

          const stateKey = `EXAM_${bucket.key}`;
          const isOpen = openBuckets[stateKey];

          return (
            <View key={stateKey} style={styles.bucketContainer}>
              <TouchableOpacity
                style={styles.bucketHeader}
                onPress={() => toggleBucket(stateKey)}
                accessibilityRole="button"
                accessibilityState={{ expanded: isOpen }}
              >
                <View style={styles.bucketTitleRow}>
                  <View style={[styles.bucketDot, { backgroundColor: bucket.dotColor }]} />
                  <Text style={styles.bucketTitle}>{bucket.title}</Text>
                  <View style={styles.countPill}>
                    <Text style={styles.countText}>{bucketExams.length}</Text>
                  </View>
                </View>
                <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textSecondary} />
              </TouchableOpacity>

              {isOpen &&
                bucketExams.map((exam) => {
                  const urgency = getExamUrgency(exam.startAt, colors);
                  return (
                    <View
                      key={exam.uid}
                      style={[
                        styles.examCard,
                        { backgroundColor: urgency.bg, borderColor: urgency.border },
                      ]}
                    >
                      <View style={styles.examTop}>
                        <View style={[styles.examBadge, { backgroundColor: urgency.badge }]}>
                          <Text style={styles.examBadgeText}>{urgency.label}</Text>
                        </View>
                        <Text style={[styles.examDate, { color: urgency.sub }]}>
                          {new Date(exam.startAt).toLocaleDateString('fr-FR', {
                            weekday: 'short',
                            day: 'numeric',
                            month: 'short',
                          })}{' '}
                          •{' '}
                          {new Date(exam.startAt).toLocaleTimeString('fr-FR', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </Text>
                      </View>
                      <Text style={[styles.examSubject, { color: urgency.title }]}>{exam.subject}</Text>
                      <View style={styles.examLocationRow}>
                        <MaterialIcons
                          name="meeting-room"
                          size={16}
                          color={urgency.sub}
                          style={styles.examLocationIcon}
                        />
                        <Text style={[styles.examLocation, { color: urgency.sub }]}>
                          {exam.location || 'Salle à confirmer'}
                        </Text>
                      </View>
                    </View>
                  );
                })}
            </View>
          );
        })}
      </ScrollView>

      {/* MODALE AJOUT RAPIDE */}
      <Modal visible={modalVisible} transparent animationType="slide">
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Nouveau devoir</Text>

            <Text style={styles.label}>Matière (liée au prochain cours)</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pillsScroll}>
              {subjects.map((subj) => {
                const active = subj === selectedSubject;
                return (
                  <TouchableOpacity
                    key={subj}
                    style={[styles.subjectPill, active && styles.subjectPillActive]}
                    onPress={() => handleSelectSubject(subj)}
                  >
                    <Text style={[styles.subjectPillText, active && { color: colors.card }]}>{subj}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <Text style={styles.label}>Description du travail</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex: Rendre le rapport PDF..."
              placeholderTextColor={colors.textMuted}
              value={title}
              onChangeText={setTitle}
              autoFocus
            />

            <View style={styles.modalButtons}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisible(false)}>
                <Text style={styles.cancelBtnText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleCreate}>
                <Text style={styles.saveBtnText}>Ajouter</Text>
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
  addBtn: {
    backgroundColor: colors.primary,
    width: 44,
    height: 44,
    borderRadius: RADIUS.pill,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: { padding: SPACING.screen, paddingBottom: 40 },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
    marginTop: SPACING.section,
    marginBottom: SPACING.small,
  },
  emptyBox: {
    backgroundColor: colors.card,
    padding: SPACING.card,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 10,
  },
  emptyText: { color: colors.textSecondary, fontSize: 14, lineHeight: 20 },
  bucketContainer: {
    backgroundColor: colors.card,
    borderRadius: RADIUS.card,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  bucketHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 44,
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  bucketTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bucketDot: { width: 10, height: 10, borderRadius: 5 },
  bucketTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  countPill: {
    backgroundColor: colors.cardSecondary,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  countText: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  taskCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    padding: 12,
    borderRadius: RADIUS.control,
    marginTop: 8,
  },
  taskCompleted: { opacity: 0.55 },
  checkbox: {
    width: 40,
    height: 44,
    justifyContent: 'center',
    marginRight: 8,
  },
  taskTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  taskTitle: { fontSize: 15, fontWeight: '600', color: colors.text, flex: 1 },
  dayTag: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primaryText,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  strikeText: { textDecorationLine: 'line-through', color: colors.textSecondary },
  taskMeta: { fontSize: 12, color: colors.textSecondary, fontWeight: '500', marginTop: 3 },
  examCard: {
    borderWidth: 1,
    padding: SPACING.card,
    borderRadius: RADIUS.control,
    marginTop: 8,
  },
  examTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  examBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  examBadgeText: { color: colors.card, fontSize: 11, fontWeight: '800' },
  examDate: { fontSize: 12, fontWeight: '600' },
  examSubject: { fontSize: 15, fontWeight: '700', marginVertical: 2 },
  examLocationRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  examLocationIcon: { marginRight: 6 },
  examLocation: { flex: 1, fontSize: 12 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.5)', justifyContent: 'flex-end' },
  modalContent: {
    backgroundColor: colors.card,
    borderTopLeftRadius: RADIUS.card,
    borderTopRightRadius: RADIUS.card,
    padding: 24,
    paddingBottom: 36,
  },
  modalTitle: { fontSize: 20, fontWeight: '800', color: colors.text, marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '700', color: colors.textSecondary, marginBottom: 8 },
  pillsScroll: { marginBottom: 16, maxHeight: 40 },
  subjectPill: {
    backgroundColor: colors.cardSecondary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
  },
  subjectPillActive: { backgroundColor: colors.primary },
  subjectPillText: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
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