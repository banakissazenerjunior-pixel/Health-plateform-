# Health Platform — Cloudflare (Worker + D1) + Firebase Authentication

```
Navigateur ──► Worker Cloudflare ──► base D1 (médecins, pharmacies, médicaments, rendez-vous)
     │            (site + API)
     └──► Firebase Authentication (comptes e-mail + mot de passe)
```

- **Aucun mot de passe ne passe par ton Worker** : Firebase les gère. Le navigateur envoie au Worker
  un jeton signé par Google ; le Worker en vérifie la signature à chaque requête (src/firebase-token.js).
  C'est ce qui permet de rester dans les limites du plan gratuit Cloudflare (10 ms de calcul par
  requête) sans affaiblir la protection des mots de passe.
- Gratuit, sans carte bancaire, sans ordinateur.

## Ce qu'il faut (tout se fait dans le navigateur)

### 1. Firebase (comptes seulement) — environ 5 minutes
1. console.firebase.google.com → **Ajouter un projet** (Analytics : refuser).
2. **Authentication** → *Commencer* → *Sign-in method* → activer **E-mail/Mot de passe**.
3. Roue dentée → **Paramètres du projet** → *Vos applications* → icône **</>** (Web) → enregistrer.
4. Noter ces 4 valeurs du bloc « Configuration du SDK » : `apiKey`, `authDomain`, `projectId`, `appId`.
   (Ce sont des identifiants publics, pas des secrets.)

### 2. Cloudflare
- Le connecteur Cloudflare doit avoir les droits **D1 (modification)** et **Workers Scripts (modification)**.
- Ensuite : création des tables (`db/schema.sql`), déploiement du Worker, première adresse en `workers.dev`.

### 3. Premier administrateur
1. Crée un compte normal sur le site.
2. Dans Cloudflare → **Storage & Databases → D1 → healthplatform-db → Console**, exécute (avec ton e-mail) :
   `INSERT INTO admins (user_id) SELECT id FROM users WHERE lower(email) = lower('ton@email.com');`
3. Ouvre `/admin.html` : charge les données de démonstration, ajoute tes vrais médecins, pharmacies,
   médicaments, prix, et confirme les demandes de rendez-vous.

## Sécurité en place
- Jetons Firebase vérifiés (signature RS256, émetteur, projet, expiration) ; clés de Google mises en cache.
- Requêtes SQL toutes paramétrées ; toutes les entrées revalidées côté serveur.
- Le profil patient est créé avec l'e-mail **du jeton**, jamais celui du formulaire.
- Un prix n'est publié que s'il est confirmé (contrainte dans la base elle-même).
- Un patient ne voit et n'annule que ses rendez-vous ; maximum 10 demandes par jour et par patient.
- Aucun CORS : seul le site lui-même peut appeler l'API. En-têtes de sécurité et CSP stricte.
- Les pages d'administration sont protégées côté serveur (table `admins`), pas seulement cachées.

## Tests
`npm test` (Node 22.13+) : 12 tests du Worker sur un vrai SQLite avec de vrais jetons signés
(jetons falsifiés, expirés, injections SQL, isolation entre patients, limites, administration…).
Le site a aussi été parcouru de bout en bout dans un navigateur contre ce Worker.

## Limites honnêtes
- **Pas testé sur les vrais services** (Cloudflare D1/Workers, Firebase) : les tests utilisent un D1
  simulé et un faux SDK Firebase. Fais un premier essai complet après le déploiement.
- Pas encore : confirmation d'e-mail, mot de passe oublié (Firebase le permet : à ajouter).
- Mettre à jour le site = redéployer le Worker (le site est embarqué dans `src/assets.js`, généré par
  `node scripts/build-assets.js`).
- Données de santé : hébergées par Cloudflare (base) et Google (comptes). Fais valider
  `public/confidentialite.html` et vos obligations légales par un juriste.
