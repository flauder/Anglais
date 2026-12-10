# again. : application d'entraînement à l'anglais (V18)

Application personnelle de Xavier (francophone, niveau B1, objectif B2) pour progresser en anglais au quotidien, surtout à l'oral. Interface en français, contenus d'apprentissage en anglais. Utilisée sur un Google Pixel (Chrome, Android) et parfois sur iPhone.

## Stack et commandes

- React 18 + Vite 6, application web progressive (PWA), sans serveur ni base de données.
- Gemini est appelé directement depuis le navigateur ; la clé API est saisie dans Réglages et stockée dans localStorage. Ne jamais l'écrire dans le code ni la committer.
- `npm install`, puis `npm test` (tests unitaires avec `node --test`, fichier `tests/pedagogy.test.js`), `npm run dev` (développement), `npm run build` (sortie dans `dist/`).
- Avant de proposer une modification : `npm test` et `npm run build` doivent passer sans erreur.

## Déploiement

Site publié sur GitHub Pages, dépôt `flauder/Anglais`, adresse https://flauder.github.io/Anglais/. Aujourd'hui, on dépose le contenu de `dist/` (index.html, sw.js, manifest.webmanifest, icônes, dossier assets) à la racine du dépôt. Les fichiers de `assets/` changent de nom à chaque version : supprimer les anciens `index-*.js` et `index-*.css`. Le workflow `.github/workflows/deploy.yml` permet aussi un déploiement automatique si le dépôt contient les sources et que Pages est réglé sur GitHub Actions. `base: "./"` dans vite.config.js : ne pas changer.

## Architecture

Logique pure et testable dans des fichiers `.js` ; interface dans des `.jsx`. Ne pas mélanger.

- `pedagogy.js` : état, migration et validation des données, révisions espacées (intervalles 1, 3, 7, 16 jours), niveau validé, compétences.
- `ability.js` : niveau continu par domaine (grammaire, vocabulaire, écoute, oral), échelle 0 = A2 à 6 = C1, mises à jour bornées, historique, journal des causes, rythme mesuré, zone de progression (un cran au-dessus).
- `assess.js`, `bank.js` : bilan de niveau adaptatif (88 questions classées par niveau, modèle à trois paramètres, marge d'erreur). `weekly.js` : point hebdo de 8 questions.
- `gemini.js` : appels Gemini, schémas JSON (analyse de séance, histoires, ateliers, écoute, corrections rapides, prononciation audio), prompts du coach.
- `metrics.js` : mesures objectives de la parole (longueur, connecteurs, variété, mots vagues, débit, hésitations). `weakness.js` : carte des faiblesses et consignes au coach. `trajectory.js` : bilan du jour et trajectoire (repères Cambridge, environ 200 h par niveau).
- `units.js`, `content.js`, `lessons2.js` : parcours de 11 unités, 17 leçons, plan du jour. `scenarios.js` : jeux de rôle. `fluency.js` : fluidité 3-2-1.
- `speech.js`, `capture.js` : voix et micro. Android : reconnaissance vocale native. iPhone : enregistrement du micro puis transcription par Gemini. Sur iPhone, ouvrir le micro renvoie le son vers l'écouteur du haut : `audioForRecording()` avant le micro et `audioForPlayback()` après et avant chaque lecture (navigator.audioSession). Ne pas retirer ces appels. `tabs/SoundCheck.jsx` : test guidé du son et du micro.
- `daily.js` : Dialogue du jour (consignes d'Emma, sujets, vitesse selon le niveau) : oral uniquement, aucune correction pendant l'échange, bilan à la fin. `Onboarding.jsx` : première connexion (prénom, clé Gemini, objectifs, son), affichée tant que `settings.onboarded` est faux.
- `App.jsx` : navigation (Aujourd'hui, Parcours, Réviser, Progrès, Réglages). `tabs/TalkTab.jsx` : accueil, séances, analyse, vues annexes.

## Données : règle absolue, ne jamais perdre la progression

- Stockage : localStorage, clé `again:v17:state`, `SCHEMA_VERSION = 17` dans pedagogy.js. Les anciennes clés sont listées dans `LEGACY_KEYS` (App.jsx) et migrées.
- Tout nouveau champ doit être normalisé dans `validateImportedState` ou `migrateState`. Sinon il disparaît au rechargement.
- Changement de structure : incrémenter `SCHEMA_VERSION`, changer `STORAGE_KEY`, ajouter l'ancienne clé en tête de `LEGACY_KEYS`, écrire un test de migration.
- Une séance dont l'analyse échoue est conservée dans `pendingAnalysis` et peut être relancée : garder ce mécanisme.

## Gemini

- Modèles : `gemini-3.5-flash-lite` (par défaut), `gemini-3.5-flash`, `gemini-3.6-flash`.
- Modèles 3.x : ne pas envoyer de `temperature` (ignorée, refusée à terme). La réflexion se règle avec `thinkingLevel` via `buildGenerationConfig` : `minimal` pour le coach, `low` pour les analyses. Garder la marge de jetons de sortie, les relances et la lecture JSON tolérante de `callGemini`.
- Toute réponse structurée passe par un schéma JSON et une fonction de normalisation qui écarte les données invalides.

## Design

Classe, sobre, intuitif. Thème clair, sombre ou automatique par variables CSS sur `.ag`. Typographies Instrument Serif (titres) et Inter. Accent or discret. Pas de gamification (ni points, ni badges, ni quêtes, ni classements). Pas d'emoji. Textes d'interface en français, courts et concrets.

## Pédagogie : principes à respecter

- Chaque prise de parole est analysée : 3 priorités, structure des phrases, mots qui ont manqué (ajoutés aux révisions), erreurs, version améliorée à répéter, mesures objectives.
- La carte des faiblesses oriente le coach, le parcours, l'atelier sur mesure et le plan du jour.
- La difficulté vise un cran au-dessus du niveau mesuré, et redescend si les derniers résultats sont faibles.
- Méthodes en place : fluidité 4/3/2 avec corrections entre les tours, une minute de préparation avant les jeux de rôle, répétition à voix haute (shadowing), analyse audio de la prononciation (indicative), révisions espacées, écoute à niveau adapté.
- Ne supprimer aucune fonctionnalité sans accord explicite de Xavier.
- Rester honnête dans les textes : niveaux et délais présentés comme des estimations, jamais comme une certification.

## Points non vérifiés en conditions réelles

Appels Gemini avec une vraie clé (analyse longue, prononciation audio), reconnaissance vocale sur le Pixel, enregistrement sur iPhone, installation PWA. À tester en priorité si un comportement semble anormal.
