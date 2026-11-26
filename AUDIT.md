# English B2 Direct — Audit, corrections et améliorations (v3.5.0)

Périmètre respecté : une seule version Pro adulte B2, une seule clé Gemini saisie dans Réglages, aucune fonctionnalité d'origine supprimée. Les clés de stockage n'ont pas changé : la progression déjà présente sur ton téléphone est reprise, et les sauvegardes des versions précédentes s'importent.

## Nouveautés v3.5.0 : suites de l'audit externe et rubrique « Mes règles »

| # | Constat de l'audit | Décision | Correction |
|---|---|---|---|
| 1 | Version du test bloquée sur A après 24 tests | Retenu | La version suit désormais le dernier test passé |
| 2 | Seuils incohérents (tout juste en B1 et B2 → classé B1+) | Retenu | Niveau calculé par palier : B2 = au moins 5 questions B2 sur 6 avec les bases B1 ; B2+ = en plus au moins 1 C1 ; Vers C1 = au moins 2 C1. Le pourcentage pondéré reste affiché pour la progression |
| 3 | Exercices passés non comptés | Retenu | Bilan « réussi · raté · passé » ; les exercices passés reviennent en priorité à la séance suivante |
| 4 | Clé API en clair dans le navigateur | Nuancé | Inhérent à toute application sans serveur : un chiffrement local serait une protection de façade. La vraie protection se règle chez Google (clé limitée à Gemini, plafond de dépenses) |
| 5 | Changer de modèle après un 429 | Nuancé | Les quotas gratuits sont propres à chaque modèle : la bascule reste utile. L'app s'arrête désormais net sur un quota journalier du projet, affiche l'heure de reprise (minuit heure du Pacifique, soit 9 h à Paris) et le délai exact d'un quota par minute |
| 6 | Migration vers l'Interactions API | Reporté | generateContent reste entièrement pris en charge et ne conserve pas les requêtes, ce qui protège mieux tes réponses |
| 7 | Rubrique « Règles à retenir » | Retenu | Voir ci-dessous |
| — | **Non relevé par l'audit** : depuis septembre 2026, Google refuse les anciennes clés « AIza » ; les nouvelles commencent par « AQ. » | Corrigé | Guide, avertissements et messages d'erreur mis à jour |

**Mes règles.** La rubrique part de 21 règles d'anglais professionnel choisies pour les erreurs fréquentes des francophones : present perfect ou prétérit, for ou since, conditionnels, unless, say ou tell, faux amis… Chaque jour, une « Règle du jour » s'affiche sur l'Accueil, à lire en 30 secondes avec un exemple correct, un exemple à éviter et une question à un seul appui. Quand Gemini corrige une réponse fautive, il rattache l'erreur à une règle existante ou en crée une nouvelle à partir de ta propre phrase, dans le même appel, sans requête supplémentaire. Chaque règle revient à J+1, J+3 puis J+7 ; trois bonnes réponses la classent acquise, et une erreur la fait revenir dès le lendemain. Les règles dues entrent aussi dans la séance du jour. Tout fonctionne hors connexion et sans clé, à part la création de règles personnelles.

**Mise en ligne simplifiée.** Les icônes sont désormais en SVG : l'application tient en 5 fichiers texte, sans aucune image à déposer.

## Nouveautés v3.4.0 : mesurer ta progression

| Fonction | Ce qu'elle fait | Garde-fous |
|---|---|---|
| **Bilan de la semaine** (Progrès → Bilan) | Compare tes 7 derniers jours aux 7 précédents, au global et par compétence. Gemini relit tes réponses et en tire jusqu'à 3 erreurs récurrentes, chacune citée mot pour mot dans tes propres réponses avec sa correction et la règle. Il ajoute tes points forts, 3 priorités pour la semaine suivante, une tendance de niveau, puis crée 3 exercices ciblés : 2 traductions et 1 situation orale | Une erreur dont la citation ne figure dans aucune de tes réponses est écartée. Une alerte s'affiche si plus de la moitié de tes résultats sont auto-évalués (taux probablement surestimé). Le bilan est disponible dès 5 exercices dans la semaine. Sans clé ou hors connexion, il est chiffré et liste tes exercices ratés |
| **Séance « Points faibles »** | Enchaîne les exercices ciblés et les exercices ratés de la semaine (6 au maximum), avec le même déroulé que la séance du jour | Retour au bilan en fin de séance |
| **Test de niveau mensuel** (Progrès → Test) | 12 questions : 6 de grammaire, 6 de compréhension orale (2 écoutes max), du B1 au C1. Score pondéré par la difficulté (B1 = 1, B2 = 2, C1 = 3), niveau estimé (B1, B1+, B2, B2+, Vers C1), détail par partie et par niveau, erreurs corrigées, évolution d'un test à l'autre | Trois versions de structure identique alternent pour éviter la mémorisation. Aucune correction avant la fin. Alerte si moins de 25 jours depuis le dernier test. Le test reprend où tu l'avais laissé si tu fermes l'app. Il fonctionne sans IA et hors connexion. Présenté comme une tendance, pas une certification |
| **Relances sur l'Accueil** | « Ton bilan de la semaine » dès 5 exercices sans bilan récent ; « Test de niveau mensuel » à partir de 10 exercices puis tous les 30 jours ; reprise d'un test en cours | Disparaissent une fois l'action faite |

Bilans (12 derniers) et tests (24 derniers) sont inclus dans la sauvegarde exportée et restaurés à l'import.

## 0. Passe v3.3.0 : optimisation Pixel 10 Pro XL (Chrome Android)

Relecture intégrale du code, puis tests en émulation Pixel 10 Pro XL (448 × 998 CSS px, densité 3, Chrome Android).

| # | Constat | Correction |
|---|---|---|
| 1 | Le geste retour d'Android fermait l'application depuis n'importe quel écran | Historique géré : retour depuis un écran ou une séance → Accueil ; retour depuis l'Accueil → sortie, comme une app native |
| 2 | Dictée : en mode continu, Chrome Android répète les mots déjà reconnus | Mode non continu sur mobile ; chaque appui ajoute une phrase à la suite ; espace final retiré |
| 3 | Clavier ouvert : barre de navigation collée au clavier et bouton « Corriger » masqué | Viewport `resizes-content`, barre masquée pendant la saisie, bouton d'action ramené à l'écran |
| 4 | Retour d'historique asynchrone : un enchaînement rapide (Accueil puis Commencer) pouvait rouvrir l'écran précédent *(trouvé en test)* | Navigation mise en file d'attente jusqu'à la fin du retour |
| 5 | Données uniquement dans Chrome : vider les données du navigateur efface tout, sans alerte | Rappel sur l'Accueil dès 15 exercices sans copie ou après 14 jours, et sauvegarde en un geste vers Drive ou Gmail (partage Android), date de dernière sauvegarde affichée |
| 6 | Plafond de 150 exercices générés : révisions et brouillons des exercices retirés conservés | Nettoyés automatiquement |
| 7 | Tout l'écran était relu par les lecteurs d'écran à chaque changement | Annonce limitée aux résultats |
| 8 | Séance : seule l'écoute Listening démarrait seule | La question Speaking est aussi lue à l'arrivée |
| 9 | Aucun retour physique au résultat | Vibration courte si juste, double si faux, désactivable dans Réglages → Préférences |

## 1. Ce qui change pour toi (v3.2.0)

| Avant | Maintenant |
|---|---|
| Il fallait choisir un onglet puis un exercice | **Accueil avec un seul bouton « Commencer ma séance »** : révisions dues, 2 Listening, 1 Speaking et 1 traduction s'enchaînent. Bouton « Continuer la séance » après chaque réponse, avec Passer, Pause et Reprendre (y compris après fermeture de l'app) |
| Sans clé Gemini, Speaking et Pratique B2 étaient inutilisables | **Auto-évaluation** : tu compares ta réponse au modèle (avec écoute), puis « J'avais bon » ou « À revoir ». Même chose hors connexion |
| Speaking se faisait seulement à l'écrit | **Dictée vocale** (micro) ; Gemini est prévenu que la réponse est orale et signale les mots mal prononcés |
| 9 exercices au total | **Génération par Gemini** : 3 nouveaux exercices par clic, sur 8 thèmes (dont Entretien d'embauche et Présentation à la direction), sans doublon, disponibles hors connexion, supprimables |
| Exercices ratés oubliés | **Révisions espacées** : retour à J+1, J+3 et J+7, badge sur Progrès, intégration à la séance du jour |
| Un seul taux de réussite global | **Progrès** : graphique sur 14 jours, série de jours consécutifs, réussite par compétence et sur les 10 derniers exercices, historique avec corrections |
| Pas d'objectif | **Objectif quotidien** réglable (3 à 20 exercices) |
| Navigation en haut, petits boutons | **Barre de navigation en bas sur mobile**, cibles tactiles de 44 px, mode sombre automatique, raccourcis clavier sur ordinateur (Ctrl + Entrée pour corriger, 1/2/3 en Listening) |
| Ajout de la clé sans aide | **Guide en 3 étapes** et bouton unique « Tester et enregistrer » |
| — | Raccourci d'application « Séance du jour » : appui long sur l'icône Android |

## 2. Bugs corrigés

| # | Gravité | Problème | Correction |
|---|---|---|---|
| 1 | Bloquant | Modèle `gemini-2.5-flash` codé en dur, désormais réservé aux comptes qui l'utilisaient déjà (sept. 2026) | `gemini-3.8-flash` par défaut, bascule automatique vers 3.5 Flash-Lite, `gemini-flash-latest` puis 2.5 Flash ; modèle fonctionnel mémorisé |
| 2 | Bloquant | `sw.js`, manifest et icônes PNG absents : ni hors connexion, ni installation | Fournis |
| 3 | Élevée | `!!r.ok` : un `"false"` renvoyé en texte comptait comme une réussite | Validation stricte et schéma JSON imposé |
| 4 | Élevée | Clé API exportée en clair dans la sauvegarde | Jamais exportée ; conservée à l'import |
| 5 | Élevée | Clé passée dans l'URL | En-tête `x-goog-api-key` |
| 6 | Élevée | Export souvent bloqué sur iPhone (URL révoquée trop tôt) | Révocation différée |
| 7 | Moyenne | Listening : la bonne réponse était toujours la première | Options mélangées |
| 8 | Moyenne | Changer d'onglet pendant une correction faisait planter l'app | Résultat enregistré et notification |
| 9 | Moyenne | Position, réponse en cours et onglet perdus au rechargement | Tout est sauvegardé |
| 10 | Moyenne | Erreurs Gemini mal gérées (quota, surcharge, clé, blocage, JSON illisible) | Message clair pour chaque cas, nouvel essai ou bascule automatique |
| 11 | Moyenne | Écriture IndexedDB non vérifiée ; navigation privée Safari bloquante | Écriture confirmée, délai de garde, état du stockage affiché, demande de stockage persistant |
| 12 | Moyenne | Hors connexion, la voix choisie pouvait être une voix en ligne muette | Voix locales uniquement hors ligne |
| 13 | Moyenne | *(trouvé en test)* Sur mobile, le bouton « Continuer » et le panneau « Plus d'exercices » s'affichaient sous la barre de navigation | Défilement automatique au-dessus de la barre |
| 14 | Faible | `alert()` bloquant, avertissement « AIza » bloquant, meta iPhone absentes, import non validé, réponse de l'apprenant non délimitée dans le prompt | Corrigés |

## 3. Fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | Application complète |
| `manifest.webmanifest` | Installation Android et ordinateur, raccourci « Séance du jour » |
| `sw.js` | Hors connexion (page en réseau d'abord, fichiers en cache) ; Gemini jamais mis en cache |
| `icon.svg`, `icon-maskable.svg` | Icônes (standard et adaptative Android), en SVG |
| `RAPPORT-TESTS.md` | Détail des 302 vérifications |
| `tests/full.js` | Suite de tests rejouable |

Déploiement : déposer le dossier sur un hébergement HTTPS (GitHub Pages, Netlify, Cloudflare Pages). Le service worker ne fonctionne pas en ouvrant le fichier en local. À chaque mise à jour, changer `VERSION` dans `sw.js`.

## 4. Testé et non testé

**Testé : 302 vérifications sur 302**, en émulation Pixel 10 Pro XL dans Google Chrome, suite lancée deux fois avec le même résultat. Elle couvre le premier lancement, la navigation et le geste retour, la séance complète (réussites, échecs, Passer, Pause, Reprendre après rechargement), chaque bouton de chaque écran, la dictée, le clavier, les vibrations, les révisions J+1/J+3/J+7, les statistiques, les réglages, Gemini (11 scénarios d'erreur), la génération, la persistance (rechargement et perte du localStorage), le bilan hebdomadaire (analyse, citations vérifiées, exercices ciblés, séance Points faibles, modes sans IA et en erreur), le test de niveau (score pondéré exact, alternance des versions, reprise, abandon, historique), la sauvegarde (téléchargement, partage Android, rappel, import des anciennes versions), la PWA, le mode hors connexion et le retour en ligne. L'affichage est contrôlé en 320, 390, 448, 768 et 1280 px sur les 8 écrans, en clair et en sombre, avec les cibles tactiles et les libellés accessibles.

| Non testé | Pourquoi |
|---|---|
| Appel réel à Gemini (et acceptation CORS de l'en-tête de clé) | Ni clé ni accès à Google ici : réponses simulées au format officiel. Premier geste à faire : « Tester et enregistrer » |
| Dictée, voix, vibration et partage réels | Simulés ; seul le comportement de l'application est vérifié |
| Ton Pixel physique (installation, Gboard, micro, voix Google) | Aucun appareil réel ici : émulation Chrome de l'écran, de l'agent Android et du tactile. Installabilité validée par Chrome |
| Effet réel de `navigator.storage.persist()` | Dépend du navigateur |
