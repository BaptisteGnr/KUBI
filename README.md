# KUBI — L'application campus de l'Université de Tours 🎓

**KUBI** est une application mobile open-source conçue pour simplifier le quotidien des étudiants de l'Université de Tours. Pensée pour être rapide, **100 % locale (sans serveur intermédiaire)**, elle centralise les informations essentielles de la journée sans nécessiter de création de compte.

---

## ✨ Fonctionnalités

* **Emploi du temps ADE hors-ligne :** Synchronisation directe depuis l'URL d'export `.ics` / `.shu` d'ADE avec mise en cache locale pour consulter ses cours même sans réseau.
* **Configuration rapide par promo :** Sélection en un clic parmi les emplois du temps pré-enregistrés (ou import manuel via lien ADE).
* **Menus & infos RU CROUS :** Consultation rapide des menus du midi des restaurants universitaires de Tours (CROUStillant API).
* **Boîte mail Zimbra intégrée :** Lecture directe des e-mails universitaires (`@etu.univ-tours.fr`), badge des messages non lus sur l'écran d'accueil, décodage automatique des accents et synchronisation de l'état lu/non-lu.
* **Respect total de la vie privée :** Aucune donnée n'est envoyée sur un serveur tiers. Les identifiants Zimbra sont chiffrés localement dans le trousseau sécurisé du téléphone (`expo-secure-store`).

---

## 📱 Installation (Android)

1. Téléchargez le dernier fichier **`kubi.apk`** depuis la page [Releases](../../releases) de ce dépôt.
2. Ouvrez le fichier téléchargé sur votre téléphone Android.
3. Si Android vous le demande, autorisez **« l'installation d'applications provenant de cette source »** (l'application n'étant pas encore publiée sur le Google Play Store).
4. Lancez **KUBI**, choisissez votre promo dans la liste (ou collez votre lien ADE) et profitez de l'application.

---

## 🛠️ Stack technique

* **Framework :** React Native & Expo (SDK 52+)
* **Langage :** TypeScript
* **Stockage local & sécurité :** `AsyncStorage`, `expo-secure-store`
* **Intégrations directes :** Flux iCalendar ADE (`.ics`), API REST & SOAP JSON-RPC Zimbra 10, données CROUS
* **Build :** EAS Build (Expo Application Services)
* **API** : CROUStillant API https://api.croustillant.menu

---

## 💻 Lancer le projet en local

### Prérequis
* Node.js (v18 ou supérieur)
* L'application **Expo Go** sur iOS/Android ou un émulateur

### Installation et démarrage

```bash
# 1. Cloner le dépôt
git clone [https://github.com/VOTRE-PSEUDO/kubi.git](https://github.com/VOTRE-PSEUDO/kubi.git)
cd kubi

# 2. Installer les dépendances
npm install

# 3. Démarrer le serveur de développement Expo
npx expo start
```
---

## Licence

Ce projet est distribué sous licence GNU GPLv3 — voir le fichier LICENSE pour plus de détails.
