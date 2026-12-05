import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Récupère un élément sécurisé (mot de passe, token, etc.) depuis le stockage sécurisé ou AsyncStorage selon la plateforme
export async function getSecureItem(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    return AsyncStorage.getItem(key);
  }
  return SecureStore.getItemAsync(key);
}


// Enregistre un élément sécurisé (mot de passe, token, etc.) dans le stockage sécurisé ou AsyncStorage selon la plateforme
export async function setSecureItem(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}


// Supprime un élément sécurisé (mot de passe, token, etc.) du stockage sécurisé ou AsyncStorage selon la plateforme
export async function deleteSecureItem(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.removeItem(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}