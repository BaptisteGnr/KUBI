# PolyApp

PolyApp est une application mobile open source destinée aux étudiants de l’Université de Tours. Elle regroupe le planning universitaire, les devoirs et contrôles, les menus des restaurants universitaires et, en option, la boîte mail Zimbra.

L’application ne possède pas de serveur PolyApp : elle communique directement avec les services nécessaires (ADE, CROUStillant et Zimbra). Les calendriers, devoirs et menus mis en cache sont stockés sur l’appareil. Les identifiants Zimbra sont conservés dans le stockage sécurisé du système ; une copie locale des messages est mise en cache pour faciliter leur consultation.

## Fonctionnalités

- **Planning ADE** : sélection de calendriers préconfigurés ou ajout de liens iCalendar ADE (`.ics` / `.shu`), affichage des cours et détection de changements. Les cours synchronisés sont mis en cache pour une consultation hors ligne.
- **Devoirs et contrôles** : ajout de devoirs, association à un cours et suivi des échéances et contrôles.
- **Restaurants universitaires** : consultation des menus du jour et du lendemain, horaires et informations d’affluence fournies ou calculées par l’application.
- **Mails Zimbra (optionnel)** : connexion avec une adresse étudiante de l’Université de Tours, consultation des messages récents et de leur contenu. L’ouverture d’un message non lu peut le marquer comme lu sur le compte Zimbra.
- **Thèmes clair et sombre**.

Les services externes restent soumis à leur disponibilité. Sans réseau, seules les données déjà présentes dans le cache local sont consultables.

## Installation sur Android

Télécharge l’APK de la version souhaitée depuis la page [Releases](https://github.com/BaptisteGnr/PolyApp/releases), puis ouvre-le sur ton téléphone. Android peut demander d’autoriser l’installation d’applications provenant de cette source.

## Développement

### Prérequis

- Node.js, dans une version prise en charge par Expo SDK 58
- npm
- Expo Go compatible avec le SDK du projet, ou un émulateur / appareil configuré pour un build de développement

### Installation et démarrage

```bash
git clone https://github.com/BaptisteGnr/PolyApp.git
cd PolyApp
npm install
npx expo start
```

Scanne le QR code avec Expo Go ou démarre le projet sur un émulateur depuis le terminal Expo.

### Builds

Le projet utilise Expo SDK 58. Les dossiers natifs `android/` et `ios/` sont présents dans le dépôt ; les changements de configuration native doivent donc être vérifiés et appliqués à ces projets lorsqu’ils sont nécessaires.

Pour générer un APK Android interne avec EAS :

```bash
npx eas-cli@latest build --profile preview --platform android
```

Pour lancer un build de production Android :

```bash
npx eas-cli@latest build --profile production --platform android
```

Les builds locaux nécessitent les outils natifs correspondants (Android Studio / SDK Android ou Xcode pour iOS).

## Stack technique

- React Native 0.88 et Expo SDK 58
- TypeScript
- Stockage local : AsyncStorage
- Stockage des identifiants Zimbra : `expo-secure-store`
- Calendriers : flux iCalendar ADE
- Menus : [API CROUStillant](https://api.croustillant.menu)
- Courriels : services Zimbra de l’Université de Tours
- Builds cloud : EAS Build

## Licence

Ce projet est distribué sous licence GNU GPLv3. Voir le fichier [LICENSE](./LICENSE).
