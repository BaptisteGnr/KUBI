import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { clearCachedCourses, getSavedUrls, getUserName, saveIcsUrls, saveUserName, syncCoursesFromAde } from '../services/storage';
import { useThemeColors, DARK_COLORS } from '../theme/colors';
import PresetCalendarPicker from '../components/PresetCalendarPicker';
import { PRESET_CALENDARS } from '../constants/presetCalendars';
import { usePostHog } from 'posthog-react-native';


interface Props {
  onComplete: () => void;
  onClose?: () => void;
}

export default function OnboardingScreen({ onComplete, onClose }: Props) {
  const posthog = usePostHog();
  const colors = useThemeColors();
  const styles = createStyles(colors);
  const [name, setName] = useState('');
  const [selectedPresetUrls, setSelectedPresetUrls] = useState<string[]>([]);
  const [customUrls, setCustomUrls] = useState<string[]>([]);
  const [savedUrls, setSavedUrls] = useState<string[]>([]);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    const loadSavedSettings = async () => {
      try {
        const [savedName, storedUrls] = await Promise.all([getUserName(), getSavedUrls()]);
        if (isMounted) {
          setName(savedName);
          setSelectedPresetUrls(
            storedUrls.filter((url) => PRESET_CALENDARS.some((preset) => preset.icsUrl === url))
          );
          setCustomUrls(
            storedUrls.filter((url) => !PRESET_CALENDARS.some((preset) => preset.icsUrl === url))
          );
          setSavedUrls(storedUrls);
        }
      } catch {
        if (isMounted) {
          setError('Impossible de charger les réglages enregistrés.');
        }
      } finally {
        if (isMounted) {
          setSettingsLoaded(true);
        }
      }
    };

    void loadSavedSettings();
    return () => {
      isMounted = false;
    };
  }, []);

  const calendarUrls = Array.from(new Set([
    ...selectedPresetUrls,
    ...customUrls.map((url) => url.trim()).filter(Boolean),
  ]));

  const handleToggleCalendar = (icsUrl: string) => {
    setError(null);
    setSelectedPresetUrls((current) =>
      current.includes(icsUrl) ? current.filter((url) => url !== icsUrl) : [...current, icsUrl]
    );
  };

  const handleRemoveCalendar = (icsUrl: string) => {
    setSelectedPresetUrls((current) => current.filter((url) => url !== icsUrl));
    setCustomUrls((current) => current.filter((url) => url.trim() !== icsUrl));
  };

  // Fonction appelée lorsque l'utilisateur appuie sur le bouton "Importer mon calendrier"
  // Elle valide les URLs, les enregistre et synchronise les cours depuis ADE.
  // Si une erreur survient, elle est affichée à l'utilisateur.
  const handleStart = async () => {
    setError(null);
    const cleanCustomUrls = customUrls.map((url) => url.trim()).filter(Boolean);
    if (cleanCustomUrls.some((url) => !url.startsWith('http'))) {
      setError('Chaque lien personnalisé doit être une URL valide commençant par https://...');
      return;
    }
    const cleanUrls = Array.from(new Set([...selectedPresetUrls, ...cleanCustomUrls]));

    if (cleanUrls.length === 0) {
      setError('Sélectionne au moins une classe ou ajoute un lien de calendrier.');
      return;
    }

    posthog.capture('connection_attempted', { connection_type: 'ade' });
    setLoading(true);
    // On sauvegarde le prénom de l'utilisateur et les URLs de calendriers, puis on synchronise les cours depuis ADE.
    try {
      await saveUserName(name);
      const previousUrlSet = [...savedUrls].sort();
      const nextUrlSet = [...cleanUrls].sort();
      if (JSON.stringify(nextUrlSet) !== JSON.stringify(previousUrlSet)) {
        await clearCachedCourses();
      }
      await saveIcsUrls(cleanUrls);
      setSavedUrls(cleanUrls);
      setSelectedPresetUrls(
        cleanUrls.filter((url) => PRESET_CALENDARS.some((preset) => preset.icsUrl === url))
      );
      setCustomUrls(
        cleanUrls.filter((url) => !PRESET_CALENDARS.some((preset) => preset.icsUrl === url))
      );
      await syncCoursesFromAde();
      posthog.capture('connection_succeeded', {
        connection_type: 'ade',
        calendar_count: cleanUrls.length,
      });
      onComplete();
    } catch (e) {
      posthog.capture('connection_failed', { connection_type: 'ade' });
      setError("Impossible de lire un calendrier. Vérifie que les liens ADE sont valides et accessibles.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView edges={['top']} style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.content}>
          {onClose && (
            <View style={styles.topRow}>
              <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
                <Text style={styles.closeText}>Retour à l’accueil</Text>
              </TouchableOpacity>
            </View>
          )}
          <Text style={styles.title}>Ton campus dans ta poche</Text>
          <Text style={styles.subtitle}>
            Emploi du temps hors-ligne, alertes de salles modifiées, devoirs et files d'attente RU. Sans création de compte.
          </Text>

          <Text style={styles.label}>Ton prénom (optionnel)</Text>
          <TextInput
            style={styles.input}
            placeholder="Ex: Jean"
            placeholderTextColor={colors.textMuted}
            value={name}
            onChangeText={setName}
            editable={settingsLoaded && !loading}
          />

          <PresetCalendarPicker
            selectedUrls={calendarUrls}
            onToggleCalendar={(preset) => handleToggleCalendar(preset.icsUrl)}
            onRemoveCalendar={handleRemoveCalendar}
          />

          <Text style={styles.label_tuto}>Votre Planning n'est pas disponible ?</Text>
          <Text style={styles.label}>Vous pouvez l'ajouter manuellement.</Text>
          {/* MINI TUTORIEL EN 3 ÉTAPES */}
          <View style={styles.stepsCard}>
            <Text style={styles.stepsHeader}>Comment récupérer ton planning (1 fois) :</Text>

            <View style={styles.stepRow}>
              <View style={styles.stepNum}><Text style={styles.stepNumText}>1</Text></View>
              <Text style={styles.stepText}>
                Ouvre <Text style={styles.bold}>ADE</Text> depuis ton ENT Univ-Tours.
              </Text>
            </View>

            <View style={styles.stepRow}>
              <View style={styles.stepNum}><Text style={styles.stepNumText}>2</Text></View>
              <Text style={styles.stepText}>
                Clique sur l'icône <Text style={styles.bold}>Exporter (calendrier)</Text> en bas à gauche et génère l'URL.
              </Text>
            </View>

            <View style={styles.stepRow}>
              <View style={styles.stepNum}><Text style={styles.stepNumText}>3</Text></View>
              <Text style={styles.stepText}>
                Copie le lien et colle-le ci-dessous.
              </Text>
            </View>
          </View>
          
          
          

          <Text style={styles.label}>Liens ADE personnalisés</Text>
          {customUrls.map((calendarUrl, index) => (
            <View key={index} style={styles.customUrlRow}>
              <TextInput
                style={[styles.input, styles.customUrlInput, { height: 74, textAlignVertical: 'top' }]}
                placeholder="Lien de calendrier ADE (.shu / .ics)"
                placeholderTextColor={colors.textMuted}
                value={calendarUrl}
                onChangeText={(value) => {
                  setCustomUrls((current) => current.map((url, slot) => slot === index ? value : url));
                  setError(null);
                }}
                autoCapitalize="none"
                autoCorrect={false}
                multiline
                editable={settingsLoaded && !loading}
              />
              <TouchableOpacity
                accessibilityLabel="Supprimer ce lien"
                disabled={loading}
                onPress={() => setCustomUrls((current) => current.filter((_, slot) => slot !== index))}
                style={styles.removeUrlButton}
              >
                <Text style={styles.removeUrlText}>Retirer</Text>
              </TouchableOpacity>
            </View>
          ))}
          <TouchableOpacity
            style={styles.addUrlButton}
            disabled={!settingsLoaded || loading || customUrls.some((url) => !url.trim())}
            onPress={() => setCustomUrls((current) => [...current, ''])}
          >
            <Text style={styles.addUrlText}>+ Ajouter un lien personnalisé</Text>
          </TouchableOpacity>

          {error ? <Text style={styles.errorText}>⚠️ {error}</Text> : null}

          <TouchableOpacity
            style={[styles.startBtn, loading && { opacity: 0.7 }]}
            onPress={handleStart}
            disabled={loading || !settingsLoaded}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.startBtnText}>Importer {calendarUrls.length === 1 ? 'mon calendrier' : 'mes calendriers'}</Text>
            )}
          </TouchableOpacity>
          {Platform.OS === 'web' ? (
            <View style={styles.androidReleaseSection}>
              <TouchableOpacity
                style={styles.androidReleaseButton}
                onPress={() => void Linking.openURL('https://github.com/BaptisteGnr/KUBI/releases/tag/V2.0.0')}
                accessibilityRole="button"
                accessibilityLabel="Télécharger PolyApp pour Android"
              >
                <Ionicons name="logo-android" size={19} color="#FFFFFF" />
                <Text style={styles.androidReleaseButtonText}>Télécharger l’application Android</Text>
                <Ionicons name="open-outline" size={16} color="#FFFFFF" />
              </TouchableOpacity>
              <Text style={styles.androidReleaseNote}>
                Le téléchargement de cette version est réservé aux appareils Android.
              </Text>
            </View>
          ) : null}
          <Text style={styles.signStyle}>PolyApp — Projet open-source développé par Baptiste Garnier (DI3, Polytech Tours)</Text>
          <Text style={styles.signStyle}>Cette application n'est pas affiliée à l'Université de Tours et Polytech Tours.</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (colors: typeof DARK_COLORS) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 24, paddingBottom: 40 },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: '#DBEAFE',
    color: '#1D4ED8',
    fontWeight: '800',
    fontSize: 11,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    marginBottom: 12,
    overflow: 'hidden',
  },
  title: { fontSize: 28, fontWeight: '800', color: colors.text, marginBottom: 8 },
  subtitle: { fontSize: 15, color: colors.textSecondary, lineHeight: 22, marginBottom: 20 },
  stepsCard: {
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 22,
  },
  stepsHeader: { fontSize: 14, fontWeight: '800', color: colors.text, marginBottom: 14 },
  stepRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, gap: 12 },
  stepNum: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#2563EB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepNumText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  stepText: { flex: 1, fontSize: 13, color: colors.textSecondary, lineHeight: 19 },
  bold: { fontWeight: '700', color: colors.text },
  label: { fontSize: 13, fontWeight: '700', color: colors.textSecondary, marginBottom: 6 },
  label_tuto: { fontSize: 18, fontWeight: '700', color: colors.text, marginBottom: 2 },
  input: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 14,
    fontSize: 15,
    color: colors.text,
    marginBottom: 16,
  },
  errorText: { color: colors.primaryText, fontSize: 13, fontWeight: '600', marginBottom: 14 },
  startBtn: {
    backgroundColor: '#2563EB',
    padding: 16,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  startBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  androidReleaseSection: { alignItems: 'center', marginTop: 16 },
  androidReleaseButton: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    paddingHorizontal: 16,
    backgroundColor: '#218739',
    borderRadius: 12,
  },
  androidReleaseButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  androidReleaseNote: { color: colors.textSecondary, fontSize: 12, textAlign: 'center', marginTop: 8 },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  closeBtn: {
    padding: 4,
  },
  closeText: { color: colors.primary, fontWeight: '700', fontSize: 14 },
  customUrlRow: { marginBottom: 8 },
  customUrlInput: { marginBottom: 4 },
  removeUrlButton: { alignSelf: 'flex-end', paddingVertical: 6, paddingHorizontal: 4 },
  removeUrlText: { color: colors.primaryText, fontSize: 12, fontWeight: '600' },
  addUrlButton: { minHeight: 42, borderRadius: 12, borderWidth: 1, borderColor: colors.border, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', marginBottom: 18 },
  addUrlText: { color: colors.primary, fontSize: 13, fontWeight: '700' },
  signStyle: { fontSize: 11, color: colors.textSecondary, textAlign: 'center', marginTop: 24 },
});