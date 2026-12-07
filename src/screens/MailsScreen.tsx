import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  Modal,
  ScrollView,
  RefreshControl,
  Linking,
  useColorScheme,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  ZimbraMail,
  getZimbraCredentials,
  getCachedMails,
  connectAndSyncZimbra,
  syncZimbraInbox,
  disconnectZimbra,
  fetchMailFullBody,
  markMailAsRead,
} from '../services/zimbraService';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePostHog } from 'posthog-react-native';

export default function MailsScreen() {
  const posthog = usePostHog();
  const isDark = useColorScheme() === 'dark';
  const insets = useSafeAreaInsets();

  const colors = {
    bg: isDark ? '#000000' : '#F8FAFC',
    card: isDark ? '#111111' : '#FFFFFF',
    border: isDark ? '#222222' : '#E2E8F0',
    text: isDark ? '#F8FAFC' : '#0F172A',
    subtext: isDark ? '#94A3B8' : '#64748B',
    accent: '#7C3AED',
    badgeBg: isDark ? '#1E1B4B' : '#EDE9FE',
    badgeText: isDark ? '#C4B5FD' : '#6D28D9',
    unreadDot: '#8B5CF6',
    danger: '#EF4444',
  };

  const [isConnected, setIsConnected] = useState<boolean | null>(null);
  const [userEmail, setUserEmail] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [mails, setMails] = useState<ZimbraMail[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Lecture complète d'un mail
  const [selectedMail, setSelectedMail] = useState<ZimbraMail | null>(null);
  const [mailBody, setMailBody] = useState<string>('');
  const [loadingBody, setLoadingBody] = useState(false);

  useEffect(() => {
    (async () => {
      const creds = await getZimbraCredentials();
      if (creds) {
        setIsConnected(true);
        setUserEmail(creds.email);
        const cached = await getCachedMails();
        if (cached.length > 0) setMails(cached);
        handleRefresh(true);
      } else {
        setIsConnected(false);
      }
    })();
  }, []);

  // Connexion à Zimbra et synchronisation initiale
  const handleConnect = async () => {
    if (!emailInput.trim() || !passwordInput) {
      setErrorMsg('Renseigne ton adresse @etu.univ-tours.fr et ton mot de passe ENT.');
      return;
    }
    posthog.capture('connection_attempted', { connection_type: 'zimbra' });
    setLoading(true);
    setErrorMsg(null);
    try {
      const synced = await connectAndSyncZimbra(emailInput, passwordInput);
      setMails(synced);
      setUserEmail(emailInput.trim().toLowerCase());
      setPasswordInput('');
      setIsConnected(true);
      posthog.capture('connection_succeeded', { connection_type: 'zimbra' });
    } catch (err: any) {
      posthog.capture('connection_failed', { connection_type: 'zimbra' });
      setErrorMsg(err?.message || 'Connexion impossible à Zimbra.');
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = useCallback(async (silent = false) => {
    if (!silent) setRefreshing(true);
    try {
      const updated = await syncZimbraInbox();
      setMails(updated);
    } catch {
      // Garde le cache silencieux si hors-ligne
    } finally {
      if (!silent) setRefreshing(false);
    }
  }, []);

  const handleDisconnect = () => {
    Alert.alert(
      'Déconnecter Zimbra ?',
      'Tes identifiants chiffrés et le cache des mails seront supprimés de ce téléphone.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Déconnecter',
          style: 'destructive',
          onPress: async () => {
            await disconnectZimbra();
            posthog.capture('connection_disconnected', { connection_type: 'zimbra' });
            setIsConnected(false);
            setMails([]);
            setUserEmail('');
          },
        },
      ]
    );
  };

  const openMailDetail = async (mail: ZimbraMail) => {
    setSelectedMail(mail);
    setMailBody('');
    setLoadingBody(true);

    if (mail.isUnread) {
      setMails((prev) =>
        prev.map((m) => (m.id === mail.id ? { ...m, isUnread: false } : m))
      );
      markMailAsRead(mail.id).catch(() => {
        // Silencieux si hors-ligne : la prochaine synchro réalignera l'état
      });
    }

    try {
      const fullText = await fetchMailFullBody(mail.id);
      setMailBody(fullText);
    } catch {
      setMailBody(mail.snippet);
    } finally {
      setLoadingBody(false);
    }
  };

  const formatDate = (ts: number) => {
    const date = new Date(ts);
    const now = new Date();
    const isToday =
      date.getDate() === now.getDate() &&
      date.getMonth() === now.getMonth() &&
      date.getFullYear() === now.getFullYear();

    if (isToday) {
      return date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    }
    return date.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
  };

  // Extrait un éventuel tag de liste de diffusion type [etu] ou [di3...]
  const parseSubjectTag = (rawSubject: string) => {
    const match = rawSubject.match(/^((?:Re:|Fwd:)\s*)?\[([^\]]+)\]\s*(.*)$/i);
    if (!match) return { tag: null, title: rawSubject };
    const prefix = match[1] ? match[1].trim() + ' ' : '';
    const shortTag = match[2].split('.')[0]; // ex: "di3.etudiants..." -> "di3"
    return { tag: shortTag, title: prefix + match[3] };
  };

  

  if (isConnected === null) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg }]}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  // ÉCRAN 1 : CONNEXION OPTIONNELLE ZIMBRA
  if (!isConnected) {
    return (
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.bg }}
        contentContainerStyle={[
          styles.loginContainer,
          { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 24 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.iconCircle, { backgroundColor: colors.badgeBg }]}>
          <Ionicons name="mail-outline" size={32} color={colors.accent} />
        </View>

        <Text style={[styles.title, { color: colors.text }]}>Mails Universitaires</Text>
        <Text style={[styles.subtitle, { color: colors.subtext }]}>
          Consulte tes mails Zimbra en lecture seule sans te reconnecter au portail ENT.
        </Text>

        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.label, { color: colors.subtext }]}>Adresse mail étudiante</Text>
          <TextInput
            style={[
              styles.input,
              { color: colors.text, borderColor: colors.border, backgroundColor: colors.bg },
            ]}
            placeholder="prenom.nom@etu.univ-tours.fr"
            placeholderTextColor={colors.subtext}
            autoCapitalize="none"
            keyboardType="email-address"
            autoCorrect={false}
            value={emailInput}
            onChangeText={setEmailInput}
          />

          <Text style={[styles.label, { color: colors.subtext, marginTop: 12 }]}>
            Mot de passe ENT
          </Text>
          <View style={styles.passwordRow}>
            <TextInput
              style={[
                styles.input,
                {
                  flex: 1,
                  color: colors.text,
                  borderColor: colors.border,
                  backgroundColor: colors.bg,
                },
              ]}
              placeholder="••••••••"
              placeholderTextColor={colors.subtext}
              secureTextEntry={!showPassword}
              value={passwordInput}
              onChangeText={setPasswordInput}
            />
            <TouchableOpacity
              onPress={() => setShowPassword(!showPassword)}
              style={styles.eyeButton}
            >
              <Ionicons
                name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                size={20}
                color={colors.subtext}
              />
            </TouchableOpacity>
          </View>

          {errorMsg && <Text style={[styles.errorText, { color: colors.danger }]}>{errorMsg}</Text>}

          <TouchableOpacity
            style={[styles.primaryBtn, { backgroundColor: colors.accent }]}
            onPress={handleConnect}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <Text style={styles.primaryBtnText}>Connecter ma boîte Zimbra</Text>
            )}
          </TouchableOpacity>
        </View>

        <View style={[styles.securityNote, { borderColor: colors.border }]}>
          <Ionicons name="shield-checkmark-outline" size={18} color={colors.accent} />
          <Text style={[styles.securityText, { color: colors.subtext }]}>
            100 % local : connexion HTTPS directe vers webmailetuzimbra10.univ-tours.fr. Tes
            identifiants sont chiffrés dans le trousseau sécurisé de ton téléphone et ne passent
            par aucun serveur externe.
          </Text>
        </View>
      </ScrollView>
    );
  }

  // ÉCRAN 2 : LISTE DES MAILS EN LECTURE SEULE
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top }}>
      <View style={[styles.headerBar, { borderBottomColor: colors.border }]}>
        <View>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Boîte de réception</Text>
          <Text style={[styles.headerSub, { color: colors.subtext }]}>{userEmail}</Text>
        </View>
        <TouchableOpacity onPress={handleDisconnect} style={styles.logoutBtn}>
          <Ionicons name="log-out-outline" size={20} color={colors.subtext} />
        </TouchableOpacity>
      </View>

      <FlatList
        data={mails}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 14, paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => handleRefresh(false)}
            tintColor={colors.accent}
          />
        }
        ListEmptyComponent={
          <Text style={[styles.emptyText, { color: colors.subtext }]}>
            Aucun message récent dans ta boîte de réception.
          </Text>
        }
        renderItem={({ item }) => {
          const { tag, title } = parseSubjectTag(item.subject);
          return (
            <TouchableOpacity
              onPress={() => openMailDetail(item)}
              style={[
                styles.mailCard,
                {
                  backgroundColor: colors.card,
                  borderColor: item.isUnread ? colors.accent : colors.border,
                },
              ]}
            >
              <View style={styles.mailTopRow}>
                <View style={styles.senderRow}>
                  {item.isUnread && (
                    <View style={[styles.unreadDot, { backgroundColor: colors.unreadDot }]} />
                  )}
                  <Text
                    style={[
                      styles.senderName,
                      { color: colors.text, fontWeight: item.isUnread ? '700' : '600' },
                    ]}
                    numberOfLines={1}
                  >
                    {item.senderName}
                  </Text>
                </View>
                <View style={styles.metaRight}>
                  {item.hasAttachment && (
                    <Ionicons
                      name="attach"
                      size={15}
                      color={colors.subtext}
                      style={{ marginRight: 4 }}
                    />
                  )}
                  <Text style={[styles.dateText, { color: colors.subtext }]}>
                    {formatDate(item.timestamp)}
                  </Text>
                </View>
              </View>

              <View style={styles.subjectRow}>
                {tag && (
                  <View style={[styles.tagPill, { backgroundColor: colors.badgeBg }]}>
                    <Text style={[styles.tagText, { color: colors.badgeText }]}>{tag}</Text>
                  </View>
                )}
                <Text
                  style={[
                    styles.subjectText,
                    { color: colors.text, fontWeight: item.isUnread ? '700' : '500' },
                  ]}
                  numberOfLines={1}
                >
                  {title}
                </Text>
              </View>

              <Text style={[styles.snippetText, { color: colors.subtext }]} numberOfLines={2}>
                {item.snippet}
              </Text>
            </TouchableOpacity>
          );
        }}
      />

      {/* MODALE DE LECTURE D'UN MAIL */}
      <Modal
        visible={!!selectedMail}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setSelectedMail(null)}
      >{selectedMail && (
          <View
            style={[
              styles.modalContainer,
              { backgroundColor: colors.bg, paddingTop: insets.top },
            ]}
          >
            <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
              <TouchableOpacity onPress={() => setSelectedMail(null)} style={styles.closeBtn}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
              <Text style={[styles.modalHeaderLabel, { color: colors.subtext }]}>
                Lecture seule
              </Text>
              <TouchableOpacity
                onPress={() => Linking.openURL('https://webmailetuzimbra10.univ-tours.fr')}
              >
                <Text style={{ color: colors.accent, fontWeight: '600', fontSize: 14 }}>
                  Zimbra Web ↗
                </Text>
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 40 }}>
              <Text style={[styles.modalSubject, { color: colors.text }]}>
                {selectedMail.subject}
              </Text>

              <View style={[styles.senderBox, { borderColor: colors.border }]}>
                <Text style={[styles.modalSender, { color: colors.text }]}>
                  De : {selectedMail.senderName}
                </Text>
                <Text style={[styles.modalEmail, { color: colors.subtext }]}>
                  {selectedMail.senderEmail} • {new Date(selectedMail.timestamp).toLocaleString('fr-FR')}
                </Text>
              </View>

              {loadingBody ? (
                <ActivityIndicator color={colors.accent} style={{ marginTop: 30 }} />
              ) : (
                <Text style={[styles.modalBodyText, { color: colors.text }]}>{mailBody}</Text>
              )}
            </ScrollView>
          </View>
        )}
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loginContainer: { padding: 20, paddingTop: 32 },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
    marginBottom: 14,
  },
  title: { fontSize: 22, fontWeight: '700', textAlign: 'center', marginBottom: 6 },
  subtitle: { fontSize: 14, textAlign: 'center', marginBottom: 22, lineHeight: 20 },
  card: { borderRadius: 16, padding: 16, borderWidth: 1 },
  label: { fontSize: 12, fontWeight: '600', marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  passwordRow: { flexDirection: 'row', alignItems: 'center' },
  eyeButton: { position: 'absolute', right: 12, padding: 4 },
  errorText: { fontSize: 13, marginTop: 10, fontWeight: '500' },
  primaryBtn: {
    marginTop: 18,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  securityNote: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'flex-start',
  },
  securityText: { flex: 1, fontSize: 12, lineHeight: 17 },
  headerBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerTitle: { fontSize: 18, fontWeight: '700' },
  headerSub: { fontSize: 12, marginTop: 2 },
  logoutBtn: { padding: 6 },
  emptyText: { textAlign: 'center', marginTop: 40, fontSize: 14 },
  mailCard: {
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
  },
  mailTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  senderRow: { flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 8 },
  unreadDot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  senderName: { fontSize: 14 },
  metaRight: { flexDirection: 'row', alignItems: 'center' },
  dateText: { fontSize: 12 },
  subjectRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 4, gap: 6 },
  tagPill: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  tagText: { fontSize: 11, fontWeight: '700' },
  subjectText: { fontSize: 14, flex: 1 },
  snippetText: { fontSize: 13, lineHeight: 18 },
  modalContainer: { flex: 1 },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
  },
  closeBtn: { padding: 4 },
  modalHeaderLabel: { fontSize: 13, fontWeight: '600' },
  modalSubject: { fontSize: 19, fontWeight: '700', marginBottom: 12, lineHeight: 25 },
  senderBox: { paddingBottom: 12, marginBottom: 16, borderBottomWidth: 1 },
  modalSender: { fontSize: 14, fontWeight: '600', marginBottom: 2 },
  modalEmail: { fontSize: 12 },
  modalBodyText: { fontSize: 15, lineHeight: 22 },
});