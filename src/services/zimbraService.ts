import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

const ZIMBRA_EMAIL_KEY = 'kubi_zimbra_email';
const ZIMBRA_PASS_KEY = 'kubi_zimbra_pass';
const ZIMBRA_CACHE_KEY = '@kubi_zimbra_cache_v1';


const ZIMBRA_INBOX_URL = 'https://webmailetuzimbra10.univ-tours.fr/home/~/inbox.json';

export interface ZimbraMail {
  id: string;
  subject: string;
  senderName: string;
  senderEmail: string;
  snippet: string;
  timestamp: number;
  isUnread: boolean;
  hasAttachment: boolean;
}

// Encodage Base64 compatible React Native (sans dépendance Node Buffer)
function toBase64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let result = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b1 = bytes[i];
    const b2 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b3 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    result +=
      chars[b1 >> 2] +
      chars[((b1 & 3) << 4) | (b2 >> 4)] +
      (i + 1 < bytes.length ? chars[((b2 & 15) << 2) | (b3 >> 6)] : '=') +
      (i + 2 < bytes.length ? chars[b3 & 63] : '=');
  }
  return result;
}

// Lit les identifiants Zimbra stockés de manière sécurisée, ou null si non configurés
export async function getZimbraCredentials(): Promise<{ email: string; password: string } | null> {
  const email = await SecureStore.getItemAsync(ZIMBRA_EMAIL_KEY);
  const password = await SecureStore.getItemAsync(ZIMBRA_PASS_KEY);
  if (!email || !password) return null;
  return { email, password };
}

// Supprime les identifiants Zimbra et le cache local
export async function disconnectZimbra(): Promise<void> {
  await SecureStore.deleteItemAsync(ZIMBRA_EMAIL_KEY);
  await SecureStore.deleteItemAsync(ZIMBRA_PASS_KEY);
  await AsyncStorage.removeItem(ZIMBRA_CACHE_KEY);
}

// Récupère les mails stockés localement (cache)
export async function getCachedMails(): Promise<ZimbraMail[]> {
  const raw = await AsyncStorage.getItem(ZIMBRA_CACHE_KEY);
  return raw ? JSON.parse(raw) : [];
}

/**
 * Teste et sauvegarde les identifiants Zimbra puis synchronise la boîte de réception
 */
export async function connectAndSyncZimbra(
  email: string,
  password: string
): Promise<ZimbraMail[]> {
  const cleanEmail = email.trim().toLowerCase();
  const authHeader = 'Basic ' + toBase64(`${cleanEmail}:${password}`);

  const response = await fetch(ZIMBRA_INBOX_URL, {
    method: 'GET',
    headers: {
      Authorization: authHeader,
      Accept: 'application/json',
    },
  });

  if (response.status === 401 || response.status === 403) {
    throw new Error('Identifiant ou mot de passe ENT incorrect.');
  }

  if (!response.ok) {
    throw new Error(`Erreur serveur Zimbra (${response.status}).`);
  }

  const json = await response.json();
  const rawMessages = Array.isArray(json.m) ? json.m : [];

  const mails: ZimbraMail[] = rawMessages.slice(0, 30).map((item: any) => {
    const senderObj = Array.isArray(item.e)
      ? item.e.find((person: any) => person.t === 'f') || item.e[0]
      : null;

    const flags: string = item.f || '';

    return {
      id: String(item.id),
      subject: (item.su || '(Sans objet)').trim(),
      senderName: (senderObj?.p || senderObj?.d || senderObj?.a || 'Expéditeur inconnu').trim(),
      senderEmail: (senderObj?.a || '').trim(),
      snippet: (item.fr || '').trim(),
      timestamp: Number(item.d) || Date.now(),
      isUnread: flags.includes('u'),
      hasAttachment: flags.includes('a'),
    };
  });

  // Sauvegarde chiffrée uniquement après validation réussie
  await SecureStore.setItemAsync(ZIMBRA_EMAIL_KEY, cleanEmail);
  await SecureStore.setItemAsync(ZIMBRA_PASS_KEY, password);
  await AsyncStorage.setItem(ZIMBRA_CACHE_KEY, JSON.stringify(mails));

  return mails;
}

/**
 * Rafraîchit la boîte de réception à partir des identifiants enregistrés
 */
export async function syncZimbraInbox(): Promise<ZimbraMail[]> {
  const creds = await getZimbraCredentials();
  if (!creds) return [];
  return connectAndSyncZimbra(creds.email, creds.password);
}

/**
 * Convertit un tableau d'octets en chaîne lisible (UTF-8 ou ISO-8859-1/Windows-1252)
 * compatible avec le moteur Hermes de React Native
 */
function bytesToString(bytes: number[], charset: string): string {
  const isLatin1 = /iso-8859|latin1|windows-1252/i.test(charset);

  if (!isLatin1) {
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(bytes));
    } catch {
      // Si l'UTF-8 échoue (octets isolés type 0xE9), on bascule automatiquement en Latin-1
    }
  }

  // Table Windows-1252 pour les caractères 0x80..0x9F (ex: 0x92 = ’)
  const win1252Map: Record<number, string> = {
    0x80: '€', 0x82: '‚', 0x83: 'ƒ', 0x84: '„', 0x85: '…',
    0x86: '†', 0x87: '‡', 0x88: 'ˆ', 0x89: '‰', 0x8a: 'Š',
    0x8b: '‹', 0x8c: 'Œ', 0x8e: 'Ž', 0x91: '‘', 0x92: '’',
    0x93: '“', 0x94: '”', 0x95: '•', 0x96: '–', 0x97: '—',
    0x98: '˜', 0x99: '™', 0x9a: 'š', 0x9b: '›', 0x9c: 'œ',
    0x9e: 'ž', 0x9f: 'Ÿ',
  };

  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    if (b >= 0x80 && b <= 0x9f && win1252Map[b]) {
      out += win1252Map[b];
    } else {
      out += String.fromCharCode(b);
    }
  }
  return out;
}

// Décode un corps Quoted-Printable en chaîne lisible, compatible avec le moteur Hermes de React Native
function decodeQuotedPrintable(input: string, charset: string): string {
  const unfolded = input.replace(/=\r?\n/g, '');
  const bytes: number[] = [];

  for (let i = 0; i < unfolded.length; i++) {
    if (
      unfolded[i] === '=' &&
      i + 2 < unfolded.length &&
      /^[0-9A-Fa-f]{2}$/.test(unfolded.slice(i + 1, i + 3))
    ) {
      bytes.push(parseInt(unfolded.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      bytes.push(unfolded.charCodeAt(i) & 0xff);
    }
  }

  return bytesToString(bytes, charset);
}

// Décode un corps Base64 en chaîne lisible, compatible avec le moteur Hermes de React Native
function decodeBase64Body(input: string, charset: string): string {
  const clean = input.replace(/\s+/g, '');
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const bytes: number[] = [];

  for (let i = 0; i < clean.length; i += 4) {
    const c1 = chars.indexOf(clean[i]);
    const c2 = chars.indexOf(clean[i + 1]);
    const c3 = chars.indexOf(clean[i + 2]);
    const c4 = chars.indexOf(clean[i + 3]);
    if (c1 < 0 || c2 < 0) break;

    bytes.push((c1 << 2) | (c2 >> 4));
    if (c3 >= 0) bytes.push(((c2 & 15) << 4) | (c3 >> 2));
    if (c4 >= 0) bytes.push(((c3 & 3) << 6) | c4);
  }

  return bytesToString(bytes, charset);
}


// Récupère le corps complet d'un mail Zimbra (texte brut) à partir de son ID
export async function fetchMailFullBody(mailId: string): Promise<string> {
  const creds = await getZimbraCredentials();
  if (!creds) throw new Error('Non connecté à Zimbra.');

  const authHeader = 'Basic ' + toBase64(`${creds.email}:${creds.password}`);
  const response = await fetch(
    `https://webmailetuzimbra10.univ-tours.fr/home/~/inbox?id=${encodeURIComponent(mailId)}`,
    {
      method: 'GET',
      headers: { Authorization: authHeader },
    }
  );

  if (!response.ok) {
    throw new Error('Impossible de charger le contenu du message.');
  }

  const buffer = await response.arrayBuffer();
  const rawBytes = new Uint8Array(buffer);
  let rawSource = '';
  for (let i = 0; i < rawBytes.length; i++) {
    rawSource += String.fromCharCode(rawBytes[i]);
  }

  // Déplie les en-têtes MIME sur plusieurs lignes (ex: Content-Type:\n\tboundary=...)
  const unfoldedSource = rawSource.replace(/\r?\n[ \t]+/g, ' ');

  // Découpe récursive des parties MIME (multipart/mixed -> multipart/alternative -> text/plain)
  let targetPart = unfoldedSource;
  for (let depth = 0; depth < 4; depth++) {
    const boundaryMatch = targetPart.match(/boundary\s*=\s*"?([^"\r\n;]+)"?/i);
    if (!boundaryMatch) break;

    const boundary = boundaryMatch[1].trim();
    const parts = targetPart.split('--' + boundary);

    const plainPart = parts.find((p) => /Content-Type:\s*text\/plain/i.test(p));
    const altPart = parts.find((p) => /Content-Type:\s*multipart\/alternative/i.test(p));
    const htmlPart = parts.find((p) => /Content-Type:\s*text\/html/i.test(p));

    const nextPart = plainPart || altPart || htmlPart;
    if (!nextPart) break;
    targetPart = nextPart;
  }

  // Sépare les en-têtes de la partie ciblée de son contenu
  const splitMatch = targetPart.match(/\r?\n\r?\n([\s\S]*)$/);
  const headersBlock = splitMatch ? targetPart.slice(0, splitMatch.index) : '';
  let body = splitMatch ? splitMatch[1] : targetPart;

  // Retire une éventuelle frontière MIME de fin (--boundary--)
  body = body.replace(/\r?\n--[^\r\n]+--?\s*$/, '');

  const charsetMatch = headersBlock.match(/charset\s*=\s*"?([^"\r\n;]+)"?/i);
  const charset = charsetMatch ? charsetMatch[1].trim() : 'utf-8';

  const encodingMatch = headersBlock.match(/Content-Transfer-Encoding:\s*([^\r\n;]+)/i);
  const transferEncoding = encodingMatch ? encodingMatch[1].trim().toLowerCase() : '';

  // Déclenche le décodage Quoted-Printable si déclaré OU si des séquences =C3=A9 / =\n sont présentes
  const looksLikeQP =
    transferEncoding === 'quoted-printable' ||
    /=(?:[0-9A-Fa-f]{2}|\r?\n)/.test(body);

  if (transferEncoding === 'base64') {
    body = decodeBase64Body(body, charset);
  } else if (looksLikeQP) {
    body = decodeQuotedPrintable(body, charset);
  } else {
    const rawPartBytes = Array.from(body, (c) => c.charCodeAt(0) & 0xff);
    body = bytesToString(rawPartBytes, charset);
  }

  body = body
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&eacute;/g, 'é')
    .replace(/&egrave;/g, 'è')
    .replace(/&ecirc;/g, 'ê')
    .replace(/&agrave;/g, 'à')
    .replace(/&ccedil;/g, 'ç')
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return body || 'Aucun contenu texte lisible.';
}

/**
 * Retourne le statut de connexion Zimbra et le nombre de mails non lus
 */
export async function getUnreadMailsSummary(): Promise<{
  connected: boolean;
  unreadCount: number;
  latestSubject?: string;
}> {
  const creds = await getZimbraCredentials();
  if (!creds) {
    return { connected: false, unreadCount: 0 };
  }

  // Lecture immédiate du cache pour ne pas ralentir l'accueil
  let mails = await getCachedMails();

  // Synchronisation silencieuse en arrière-plan
  try {
    mails = await syncZimbraInbox();
  } catch {
    // Garde le cache si hors-ligne
  }

  const unread = mails.filter((m) => m.isUnread);
  return {
    connected: true,
    unreadCount: unread.length,
    latestSubject: unread[0]?.subject || mails[0]?.subject,
  };
}

const ZIMBRA_SOAP_URL = 'https://webmailetuzimbra10.univ-tours.fr/service/soap';

/**
 * Marque un mail comme lu sur Zimbra via AuthRequest + MsgActionRequest
 */
export async function markMailAsRead(mailId: string): Promise<void> {
  // 1. Mise à jour immédiate du cache local
  const cached = await getCachedMails();
  const updatedCache = cached.map((m) =>
    m.id === mailId ? { ...m, isUnread: false } : m
  );
  await AsyncStorage.setItem(ZIMBRA_CACHE_KEY, JSON.stringify(updatedCache));

  const creds = await getZimbraCredentials();
  if (!creds) return;

  // 2. Récupération d'un authToken + csrfToken Zimbra
  const authRes = await fetch(ZIMBRA_SOAP_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      Header: { context: { _jsns: 'urn:zimbra' } },
      Body: {
        AuthRequest: {
          _jsns: 'urn:zimbraAccount',
          csrfTokenSecured: 1,
          account: { by: 'name', _content: creds.email },
          password: { _content: creds.password },
        },
      },
    }),
  });

  if (!authRes.ok) {
    throw new Error(`Auth SOAP refusée (${authRes.status})`);
  }

  const authJson = await authRes.json();
  const authToken = authJson?.Body?.AuthResponse?.authToken?.[0]?._content;
  const csrfToken = authJson?.Body?.AuthResponse?.csrfToken?._content;

  if (!authToken) {
    throw new Error('Jeton authToken Zimbra introuvable');
  }

  // 3. Marquage du message comme lu avec le jeton de session
  const actionRes = await fetch(ZIMBRA_SOAP_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Cookie: `ZM_AUTH_TOKEN=${authToken}`,
      ...(csrfToken ? { 'X-Zimbra-Csrf-Token': csrfToken } : {}),
    },
    body: JSON.stringify({
      Header: {
        context: {
          _jsns: 'urn:zimbra',
          authToken: { _content: authToken },
        },
      },
      Body: {
        MsgActionRequest: {
          _jsns: 'urn:zimbraMail',
          action: {
            id: mailId,
            op: 'read',
          },
        },
      },
    }),
  });

  if (!actionRes.ok) {
    throw new Error(`MsgActionRequest refusé (${actionRes.status})`);
  }
}