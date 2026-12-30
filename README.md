# again. V18

Application d'entraînement à l'anglais centrée sur la compréhension de ses faiblesses : chaque prise de parole est analysée (structure des phrases, mots qui ont manqué, erreurs, version améliorée à répéter, trois priorités) et mesurée (longueur des réponses, connecteurs, variété du vocabulaire, mots vagues, débit, hésitations). Une carte des faiblesses cumulée oriente le coach, le parcours et un atelier sur mesure. S'y ajoutent : bilan de niveau adaptatif en quatre parties (grammaire, vocabulaire, écoute, oral), parcours de 11 unités avec validation, plan du jour, sessions orales avec un coach Gemini, histoires à traduire, révisions espacées, radar de huit compétences et temps passé. Thème clair, sombre ou automatique. Tout est stocké dans le navigateur, sans serveur.

## Lancer en local

npm install
npm test
npm run dev

## Déployer sur GitHub Pages

1. Crée un dépôt GitHub et pousse ces fichiers sur la branche main.
2. Dans Settings, Pages, choisis Source : GitHub Actions.
3. Le workflow .github/workflows/deploy.yml teste, construit et publie à chaque push.
4. Ouvre l'adresse https://TON-COMPTE.github.io/NOM-DU-DEPOT/ dans Chrome sur le Pixel, puis menu, Ajouter à l'écran d'accueil.

## Clé Gemini

Crée une clé sur aistudio.google.com, colle-la dans Réglages, puis teste-la. Dans Google Cloud, restreins la clé aux référents HTTP de ton adresse GitHub Pages (https://TON-COMPTE.github.io/*). La clé reste dans le navigateur et n'est jamais exportée.

## Migration

Les sauvegardes V8 à V14 sont reprises automatiquement au premier lancement. Une sauvegarde JSON exportée se réimporte dans Réglages.

## Limites connues

Le bilan est un test adaptatif de 18 questions par partie : précision d'environ un demi-niveau par partie, indicatif et non certifié. Les niveaux de la banque de questions sont estimés par jugement pédagogique, pas calibrés sur une population. L'oral est jugé par Gemini sur la transcription. La prononciation n'est pas mesurée. La reconnaissance vocale dépend de Chrome sur Android.


Sur iPhone, la reconnaissance vocale native n'existe pas : l'app enregistre le micro puis Gemini transcrit (un appel de plus par réponse).

Les mesures de la parole sont calculées sur la transcription : les repères B2 sont des ordres de grandeur, pas des normes officielles. Les mots français prononcés ne sont détectés que si la reconnaissance vocale les transcrit tels quels.

Bilan du jour : ce qui a été fait, ce qui progresse (mesuré), les points à améliorer classés par domaine avec un délai estimé, la trajectoire palier par palier vers le niveau visé (repères Cambridge English : environ 200 heures d'apprentissage guidé par niveau) et le plan du lendemain.

V16 : appels Gemini conformes aux modèles 3.x (plus de température, niveau de réflexion réglé, marge de jetons, relances et relecture JSON tolérante) ; une séance dont l'analyse échoue est conservée et peut être relancée ; écran maintenu allumé pendant les séances et vibration à l'ouverture du micro ; envoi de la sauvegarde vers Drive par le menu de partage ; Fluidité 3-2-1 (technique 4/3/2 avec corrections entre les tours) ; une minute de préparation guidée avant les jeux de rôle et les missions ; analyse de prononciation à partir de l'audio (indicative).

V17 : niveau continu sur quatre domaines (grammaire, vocabulaire, écoute, oral) mis à jour après chaque exercice, écoute, séance orale et point hebdo, avec historique, journal des causes et rythme de progression mesuré ; point hebdo de 8 questions adaptatives sans répétition ; difficulté calée un cran au-dessus du niveau mesuré (coach, histoires, ateliers, écoute) ; plan du jour qui commence par le domaine le plus faible ; trajectoire fondée sur la position exacte dans le niveau et sur le rythme réellement mesuré.

V17.1 : test guidé du son et du micro (voix du coach, captation et compréhension de la phrase, volume après le micro) avec conseils selon l'appareil ; sur iPhone, la session audio passe en enregistrement avant le micro puis revient sur le haut-parleur après (corrige le son qui part dans l'écouteur du haut) ; vumètre pendant l'enregistrement.

V18 : Dialogue du jour (conversation libre uniquement orale avec Emma, sur tous les sujets, niveau adapté en continu, boutons Répète et Plus lentement, texte masqué par défaut, aucune correction pendant l'échange, bilan final : résumé de la conversation, points forts, corrections, mots manquants, phrase améliorée à répéter, priorités) accessible depuis l'accueil, le plan du jour et l'onglet Réviser ; première connexion guidée (prénom, clé Gemini en quatre gestes avec collage et vérification, objectifs et centres d'intérêt, test du son).

## Édition Emma

[Ouvrir Emma sur GitHub Pages](https://flauder.github.io/Anglais/again.html) · [Code](public/again.html)

`public/eloqa-core.js` contient les calculs de niveau, la mémoire des erreurs et la configuration Live. Il doit rester à côté de `public/again.html`. Tests : `npm test`, puis `python tests/emma_*.py`.

Cette édition parallèle conserve ses propres bilans. La V18 reste disponible à la racine et sa progression est inchangée. Vite copie public/again.html dans dist. Pour une publication directe depuis la branche, again.html redirige vers le même fichier source.

Dans Réglages → Gemini, créer une clé personnelle restreinte et tester la connexion. La clé reste dans la session du navigateur. Ne jamais la publier. Le mode Live expérimental transmet le micro à Google et dépend du modèle disponible. Les quotas locaux ne garantissent pas de plafond de facturation. Sans clé, utiliser la démo.
