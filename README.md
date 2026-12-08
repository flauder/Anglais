# again. V15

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
