# Sécurité ROD'SS TV — clé API Firebase et règles Firestore

## État actuel
- **Règles Firestore durcies : DÉPLOYÉES** sur le projet `rodss-tv` le 2026-12-11
  (fichier source versionné ici : `firestore.rules`, compilé et publié avec succès via la CLI).
  - `users/{uid}` : seul le propriétaire authentifié peut lire/écrire son document.
    Le client ne peut ni s'attribuer un abonnement payant (`subscription`, `subscriptionSince`)
    ni se retirer un bannissement (`banned`) — ces champs sont protégés en `update`.
  - `newsletter/{email}` : création authentifiée uniquement (doc id = email du compte),
    jamais lisible par les clients.
  - `subscription_requests/{uid}` : création authentifiée pour soi-même avec `status = pending`,
    jamais lisible/modifiable par les clients.
  - Tout le reste : refusé par défaut.
- **Clé API web (`apiKey` dans `firebase-config.js`) : NON restreinte à ce jour.**
  C'est une clé web publique (normale dans du JS client) : la vraie protection vient des
  règles Firestore ci-dessus. La restriction par referrers ci-dessous est une défense en
  profondeur **à appliquer en console** (voir procédure) — elle n'a pas encore été configurée
  depuis cet environnement car l'API de restriction de clés n'est pas exposée par la CLI Firebase.

## Procédure console (à faire par le propriétaire, ~5 minutes)

### A. Restreindre la clé API web par referrers HTTP
1. Ouvrir https://console.cloud.google.com/apis/credentials?project=rodss-tv
2. « Identifiants » → cliquer la clé **« Clé navigateur (auto-créée par Google Service) »**
   (celle dont la valeur correspond à `apiKey` dans `www/firebase-config.js`).
3. **Restrictions d'application** : laisser « Aucune » (la clé web sert aussi l'API Identity/Firestore).
4. **Restrictions d'API** : *Restreindre la clé* → **Cloud Firestore API** + **Firebase Authentication API**
   (+ **Identity Toolkit API** si listée séparément).
5. **Restrictions de sites web (referrers HTTP)** → *Ajouter* :
   - `https://rodss-tv.web.app/*`
   - `https://rodss-tv.firebaseapp.com/*`
   - `http://localhost:*/*` et `http://127.0.0.1:*/*` (développement local)
6. Enregistrer. Attendre quelques minutes (propagation Google).

> ⚠️ **APK / Cordova** : l'app Android charge depuis `https://localhost` / `file://`.
> Si après restriction l'authentification échoue dans l'APK, ajouter aussi :
> `https://localhost/*` et `http://localhost/*` aux referrers, ou créer une clé/restriction
> Android séparée (voir B). Tester l'APK après changement.

### B. Restriction Android (recommandé pour l'APK)
1. Dans la même page d'identifiants, créer une clé distincte avec **Restrictions d'application = Applications Android**,
   en renseignant le **nom du package** + le **SHA-1** de la signature (Play Console / keystore de release).
2. Lier cette clé uniquement aux APIs ci-dessus. (La clé web reste pour le site hébergé.)

### C. Vérifications après restriction
- Site https://rodss-tv.web.app : connexion compte, favoris, newsletter, demande d'abonnement OK.
- APK installé : connexion OK. Sinon, compléter les referrers (voir avertissement A).
- Console Firebase → Firestore → Règles : vérifier que le texte déployé correspond à `firestore.rules` de ce dépôt.

## Redéployer les règles (après toute modification de `firestore.rules`)
```bash
cd TV2DOC/TV2
firebase deploy --only firestore:rules --project rodss-tv
```

## À ne pas faire
- Ne **pas régénérer** la clé API tant que `firebase-config.js` (www, hosting,
  hosting/transl) n'a pas été mis à jour partout : l'app cesserait de fonctionner.
- Ne jamais remettre `allow read, write: if true` en production, même temporairement.
