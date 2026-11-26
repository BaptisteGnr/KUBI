import React, { useState, useCallback } from 'react';
import { TouchableOpacity, Text, View, StyleSheet, useColorScheme } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { getUnreadMailsSummary } from '../services/zimbraService';

export default function ZimbraUnreadButton() {
  const navigation = useNavigation<any>();
  const isDark = useColorScheme() === 'dark';

  const [connected, setConnected] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  // Se met à jour automatiquement à chaque retour sur l'écran Aujourd'hui
  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        const summary = await getUnreadMailsSummary();
        if (active) {
          setConnected(summary.connected);
          setUnreadCount(summary.unreadCount);
        }
      })();
      return () => {
        active = false;
      };
    }, [])
  );

  const colors = {
    bg: isDark ? '#161616' : '#FFFFFF',
    border: isDark ? '#262626' : '#E2E8F0',
    text: isDark ? '#F8FAFC' : '#0F172A',
    accent: '#7C3AED',
  };

  return (
    <TouchableOpacity
      activeOpacity={0.75}
      onPress={() => navigation.navigate('Mails')}
      style={[
        styles.pill,
        {
          backgroundColor: colors.bg,
          borderColor: connected && unreadCount > 0 ? colors.accent : colors.border,
        },
      ]}
    >
      <Ionicons
        name={connected && unreadCount > 0 ? 'mail-unread' : 'mail-outline'}
        size={17}
        color={connected && unreadCount > 0 ? colors.accent : colors.text}
      />

      {connected ? (
        unreadCount > 0 ? (
          <View style={[styles.badge, { backgroundColor: colors.accent }]}>
            <Text style={styles.badgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
          </View>
        ) : (
          <Text style={[styles.label, { color: colors.text }]}>0</Text>
        )
      ) : (
        <Text style={[styles.label, { color: colors.text }]}>Zimbra</Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1,
  },
  badge: {
    minWidth: 20,
    height: 20,
    borderRadius: 14,
    paddingHorizontal: 5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
  },
});