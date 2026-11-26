# Rapport de tests — English B2 Direct v3.5.0

Exécuté le 26/11/2026 dans Google Chrome (headless, Linux), en émulation **Pixel 10 Pro XL** (Chrome Android, écran 448 × 998 CSS px, densité 3, tactile, fuseau Europe/Paris), application servie en local. Affichage contrôlé aussi en 320, 390, 768 et 1280 px. Résultat : **302/302 vérifications réussies**, suite lancée deux fois de suite avec le même résultat.

Gemini, la synthèse vocale, la dictée, la vibration et le partage Android sont simulés.

| Domaine | Vérifications | Réussies |
|---|---|---|
| Premier lancement | 8 | 8 |
| Navigation | 10 | 10 |
| Séance du jour | 36 | 36 |
| Speaking | 13 | 13 |
| Listening | 9 | 9 |
| Pratique B2 | 4 | 4 |
| Révisions | 9 | 9 |
| Progrès | 8 | 8 |
| Réglages | 15 | 15 |
| Gemini | 23 | 23 |
| Génération | 15 | 15 |
| Bilan hebdomadaire | 20 | 20 |
| Test de niveau | 26 | 26 |
| Mes règles | 34 | 34 |
| Persistance | 4 | 4 |
| Export et import | 9 | 9 |
| PWA | 6 | 6 |
| Hors connexion | 12 | 12 |
| Pixel 10 Pro XL | 34 | 34 |
| Affichage | 7 | 7 |

## Premier lancement

1. Réussi : Accueil affiché par défaut
2. Réussi : Message de bienvenue en 3 étapes
3. Réussi : Statut « Sans IA »
4. Réussi : Bouton « Commencer ma séance »
5. Réussi : Composition de la séance annoncée
6. Réussi : Objectif du jour 0/5 et série 0
7. Réussi : Navigation : 5 onglets + bouton Réglages
8. Réussi : Navigation basse fixe sur mobile

## Navigation

1. Réussi : Onglet Speaking
2. Réussi : Onglet Listening
3. Réussi : Onglet Pratique B2
4. Réussi : Onglet Progrès
5. Réussi : Onglet Séance du jour
6. Réussi : Bouton Réglages
7. Réussi : Tuile d'accueil Speaking
8. Réussi : Tuile d'accueil Listening
9. Réussi : Tuile d'accueil Pratique B2
10. Réussi : Lien de bienvenue vers la clé Gemini

## Séance du jour

1. Réussi : La séance démarre sur un exercice
2. Réussi : Bandeau « Séance du jour · 1/4 »
3. Réussi : Listening en séance : phrase lue automatiquement
4. Réussi : Étape 1 : position 1/4
5. Réussi : Étape 1 (listen) : transcription affichée après réponse
6. Réussi : Étape 1 : bouton « Continuer la séance »
7. Réussi : Étape 2 : position 2/4
8. Réussi : Étape 2 (speak) : auto-évaluation proposée sans clé
9. Réussi : Étape 2 : bouton « Continuer la séance »
10. Réussi : Étape 3 : position 3/4
11. Réussi : Étape 3 (listen) : transcription affichée après réponse
12. Réussi : Étape 3 : bouton « Continuer la séance »
13. Réussi : Étape 4 : position 4/4
14. Réussi : Étape 4 (b2) : auto-évaluation proposée sans clé
15. Réussi : Étape 4 : bouton « Terminer la séance »
16. Réussi : Composition réelle : 2 Listening, 1 Speaking, 1 Pratique B2
17. Réussi : Fin de séance : retour à l'accueil
18. Réussi : Bilan « 2 réussis · 2 ratés »
19. Réussi : Bilan : exercices ratés annoncés en révision demain
20. Réussi : Notification de fin de séance
21. Réussi : Objectif du jour 4/5
22. Réussi : Série : 1 jour
23. Réussi : Bienvenue masquée après le premier exercice
24. Réussi : Échecs planifiés à J+1 (pas de badge aujourd'hui)
25. Réussi : Brouillons effacés après correction
26. Réussi : Notification « Objectif du jour atteint »
27. Réussi : Nouvelle séance lancée
28. Réussi : Pause : retour accueil avec « Reprendre la séance »
29. Réussi : Séance en cours conservée après rechargement
30. Réussi : Reprise au même exercice
31. Réussi : Passer : exercice suivant 2/4
32. Réussi : Passer jusqu'au bout : séance terminée
33. Réussi : Bilan distinct : « 0 réussi · 4 passés »
34. Réussi : Exercices passés proposés en priorité à la séance suivante
35. Réussi : Recommencer une nouvelle séance
36. Réussi : Navigation libre pendant une séance : bandeau masqué, séance conservée

## Speaking

1. Réussi : Bouton principal « Comparer avec le modèle » sans clé
2. Réussi : Aide « Activer la correction IA »
3. Réussi : Écouter la question
4. Réussi : Voir un exemple / Masquer
5. Réussi : Exemple refermé
6. Réussi : Autre situation
7. Réussi : Réponse vide signalée
8. Réussi : Dictée : texte reconnu inséré
9. Réussi : Dictée : bouton revenu à « Dicter »
10. Réussi : Brouillon conservé après changement d'onglet
11. Réussi : Auto-évaluation : écouter le modèle
12. Réussi : Auto-évaluation : réponse orale marquée
13. Réussi : « Exercice suivant » hors séance

## Listening

1. Réussi : Écouter + Lentement
2. Réussi : Afficher le texte
3. Réussi : Masquer le texte
4. Réussi : Options numérotées 1 à 3
5. Réussi : Raccourci clavier : réponse choisie
6. Réussi : Erreur marquée + bonne réponse surlignée
7. Réussi : « Autre exercice » masqué au profit de « Exercice suivant »
8. Réussi : Options mélangées
9. Réussi : Autre exercice

## Pratique B2

1. Réussi : Sans clé : pas de bouton « Voir la réponse modèle » séparé (intégré à la comparaison)
2. Réussi : Exercice suivant
3. Réussi : Traduction vide signalée
4. Réussi : Rechargement : onglet et brouillon B2 conservés

## Révisions

1. Réussi : Exercices ratés en file de révision
2. Réussi : Badge 2 sur Progrès
3. Réussi : Accueil : révisions annoncées et intégrées à la séance
4. Réussi : Progrès : bouton « Commencer les révisions »
5. Réussi : Révisions : bandeau « Révisions · 1/n »
6. Réussi : Réussite à l'échéance → prochaine révision à J+3
7. Réussi : Message « prochaine » affiché
8. Réussi : Fin des révisions → retour sur Progrès
9. Réussi : Réussite à la 3e échéance → exercice maîtrisé

## Progrès

1. Réussi : Tuiles Exercices / Réussites / Taux
2. Réussi : Graphique 14 jours (14 colonnes)
3. Réussi : Graphique : aujourd'hui non vide
4. Réussi : Stats par compétence (3 lignes)
5. Réussi : Stats par compétence = total
6. Réussi : Historique : mentions « auto-évaluation » et « à l'oral »
7. Réussi : Historique : correction dépliable
8. Réussi : Série calculée sur jours consécutifs (3 jours)

## Réglages

1. Réussi : Guide de création de clé en 3 étapes
2. Réussi : Objectif quotidien modifié
3. Réussi : Accueil : objectif /10
4. Réussi : Tester sans clé → message
5. Réussi : Clé invalide → message clair, rien enregistré
6. Réussi : Clé valide → enregistrée, statut « Gemini actif »
7. Réussi : Clé en en-tête x-goog-api-key, absente de l'URL
8. Réussi : Modèle par défaut gemini-3.8-flash avec schéma
9. Réussi : Guide masqué une fois la clé enregistrée, bouton Effacer visible
10. Réussi : Effacer la clé
11. Réussi : Guide : nouvelles clés AQ., anciennes clés AIza signalées
12. Réussi : Enregistrer sans tester : format inhabituel signalé
13. Réussi : Ancienne clé AIza : avertissement « ancien format, crée une nouvelle clé »
14. Réussi : Ancienne clé refusée par Google : message explicite
15. Réussi : Clé AQ. enregistrée sans avertissement

## Gemini

1. Réussi : Avec clé : bouton « Corriger avec Gemini »
2. Réussi : Ctrl+Entrée lance la correction
3. Réussi : Correction affichée (verdict, explication, proposition, relance)
4. Réussi : Gemini informé d'une réponse dictée
5. Réussi : Réponse de l'apprenant encadrée <answer>
6. Réussi : Écouter la proposition et la relance
7. Réussi : Bouton réactivé après analyse
8. Réussi : Zone de réponse vidée après correction
9. Réussi : Avec clé : « Voir la réponse modèle » disponible
10. Réussi : Réponse modèle affichée
11. Réussi : ok:"false" + bloc ```json → compté comme échec
12. Réussi : Modèle 404 → bascule sur gemini-3.5-flash-lite et mémorisation
13. Réussi : Schéma refusé → nouvel essai sans schéma
14. Réussi : Quota 429 : les 4 modèles essayés puis message clair
15. Réussi : Quota journalier du projet : arrêt dès le 1er appel + heure de reprise
16. Réussi : Quota par minute propre au modèle : autres modèles essayés + délai affiché
17. Réussi : Surcharge 503 : nouvel essai automatique puis message
18. Réussi : Blocage sécurité → message explicite
19. Réussi : Réponse non JSON → message « illisible » après 2 essais
20. Réussi : Clé révoquée → message + bouton vers les réglages
21. Réussi : Bouton désactivé pendant l'analyse
22. Réussi : Changement d'onglet pendant l'analyse : résultat enregistré, aucune erreur
23. Réussi : … et notification

## Génération

1. Réussi : Speaking : bloc « Plus d'exercices » replié par défaut
2. Réussi : Speaking : 3 exercices générés, le premier est affiché
3. Réussi : Listening : bloc « Plus d'exercices » replié par défaut
4. Réussi : Listening : 3 exercices générés, le premier est affiché
5. Réussi : Pratique B2 : bloc « Plus d'exercices » replié par défaut
6. Réussi : Pratique B2 : 3 exercices générés, le premier est affiché
7. Réussi : Le bon type d'exercice est demandé à chaque fois
8. Réussi : Exercice Listening généré jouable
9. Réussi : Thème mémorisé
10. Réussi : Thème transmis à Gemini
11. Réussi : Doublon d'un exercice existant écarté
12. Réussi : Exercice mal formé écarté
13. Réussi : Suppression d'un exercice généré
14. Réussi : Erreur de génération affichée sans planter
15. Réussi : Génération sans clé → lien « Ajouter ma clé »

## Bilan hebdomadaire

1. Réussi : Accueil : relance « Ton bilan de la semaine »
2. Réussi : Progrès : cartes Bilan et Test de niveau
3. Réussi : Écran Bilan ouvert (onglet Progrès actif)
4. Réussi : Comparaison semaine / semaine précédente : global + 3 compétences
5. Réussi : Alerte de surestimation si plus de 50 % d'auto-évaluations
6. Réussi : Gemini reçoit les réponses de la semaine et la consigne de ne rien inventer
7. Réussi : Résumé, points forts, priorités et tendance affichés
8. Réussi : Erreur récurrente avec citation vérifiée de ta réponse
9. Réussi : Erreur à citation invérifiable écartée entièrement
10. Réussi : 3 exercices ciblés créés (2 traductions + 1 oral)
11. Réussi : Bouton « Travailler mes points faibles »
12. Réussi : Séance « Points faibles · 1/n » lancée sur un exercice ciblé
13. Réussi : Fin de séance → retour au bilan
14. Réussi : Accueil : relance du bilan retirée une fois généré
15. Réussi : Actualiser : l'ancien bilan passe dans « Bilans précédents »
16. Réussi : Erreur Gemini : bilan sans IA + message explicite
17. Réussi : Sans clé : bilan chiffré + exercices ratés + lien d'activation
18. Réussi : Moins de 5 exercices dans la semaine : explication au lieu du bouton
19. Réussi : Rechargement : bilans et historique conservés
20. Réussi : Geste retour depuis le bilan → Accueil

## Test de niveau

1. Réussi : Accueil : relance « Test de niveau mensuel »
2. Réussi : Introduction : 3 règles + bouton version A
3. Réussi : Question 1/12, grammaire d'abord
4. Réussi : Aucune correction affichée pendant le test
5. Réussi : Fermeture de l'app en plein test : reprise à la question 3
6. Réussi : Puis compréhension orale
7. Réussi : 2 écoutes maximum par phrase
8. Réussi : Fin : écran de résultat
9. Réussi : Score pondéré 21/24 → 88 % ; niveau par palier (B1 2/3, B2 5/6, C1 3/3) → Vers C1
10. Réussi : Calcul du niveau expliqué
11. Réussi : Détail par partie et par niveau (grammaire 6/6, oral 4/6, B1 2/3, B2 5/6, C1 3/3)
12. Réussi : Erreurs listées avec ta réponse et la bonne réponse
13. Réussi : Erreur d'écoute réécoutable
14. Réussi : Mise en garde : tendance, pas une certification
15. Réussi : « Terminé » → Progrès, carte test à jour
16. Réussi : Second test : version B proposée + alerte « attends un mois »
17. Réussi : Version B effectivement utilisée
18. Réussi : Sans faute : 100 % → « Vers C1 », +12 pts affichés
19. Réussi : Historique des tests + graphique d'évolution
20. Réussi : Consulter un ancien test
21. Réussi : Accueil : « Test de niveau en cours · Question 2/12 »
22. Réussi : Abandon : test non comptabilisé
23. Réussi : Exemple de l'audit : tout juste en B1 et B2, aucun C1 → B2 (et non plus B1+)
24. Réussi : Paliers : +1 C1 → B2+ ; 4/6 B2 → B1+ ; 2/6 B2 → B1 ; 1/3 B1 → B1
25. Réussi : Rotation après 24 tests : la version suit le dernier test (plus de blocage sur A)
26. Réussi : Accueil : plus de relance après un test récent

## Mes règles

1. Réussi : Accueil : carte « Règle du jour » sur la première règle
2. Réussi : Nouvelle règle : la règle d'abord, avec un exemple correct et un à éviter
3. Réussi : Écouter l'exemple correct
4. Réussi : Puis une question à un seul appui (3 choix)
5. Réussi : Bonne réponse (raccourci clavier) → règle programmée demain
6. Réussi : Terminer → Accueil, carte « Faite » / « Revoir »
7. Réussi : Progrès : carte « Mes règles »
8. Réussi : Mes règles : 0 acquise, 1 en cours, 20 à découvrir
9. Réussi : Aucune révision aujourd'hui, prochaine date annoncée
10. Réussi : Révision due : « Réviser maintenant (1) »
11. Réussi : En révision, la question vient avant la règle
12. Réussi : Réussite à J+1 → prochaine révision à J+3
13. Réussi : Réussite à J+3 → J+7
14. Réussi : Troisième réussite → « Règle acquise »
15. Réussi : Compteur : 1 acquise
16. Réussi : Erreur → retour à J+1, échec compté
17. Réussi : Entraînement libre avant l'échéance : calendrier inchangé
18. Réussi : Séance du jour : « 2 règles » annoncées
19. Réussi : La séance commence par les règles à réviser
20. Réussi : Règle en séance : bouton « Continuer la séance »
21. Réussi : Deuxième règle de la séance
22. Réussi : Puis les exercices
23. Réussi : Règle réussie et règle passée bien distinguées dans la séance
24. Réussi : Un seul appel Gemini, qui reçoit la liste des règles connues
25. Réussi : Nouvelle règle créée avec ta propre phrase, à revoir demain
26. Réussi : Correction : « Règle ajoutée à tes règles »
27. Réussi : Lien vers Mes règles ; règle marquée « tirée de tes réponses »
28. Réussi : Erreur sur une règle acquise → elle redevient à revoir dès demain
29. Réussi : Même titre qu'une règle existante : pas de doublon, l'existante revient
30. Réussi : Question mal formée écartée, règle conservée
31. Réussi : Règle sans question : « Je la maîtrise » / « À revoir »
32. Réussi : Auto-vérification enregistrée
33. Réussi : Rechargement : règles et progression conservées
34. Réussi : Geste retour depuis Mes règles → Accueil

## Persistance

1. Réussi : Rechargement : tout est conservé
2. Réussi : localStorage effacé → restauration complète depuis IndexedDB
3. Réussi : Copie de secours resynchronisée
4. Réussi : Réglages : état du stockage affiché

## Export et import

1. Réussi : Fichier JSON téléchargé
2. Réussi : Clé API absente du fichier
3. Réussi : Règles et progression des règles incluses dans la sauvegarde
4. Réussi : Bilans et tests inclus dans la sauvegarde
5. Réussi : Contenu complet (historique, exercices générés, objectif, jours actifs)
6. Réussi : Fichier invalide refusé
7. Réussi : Sauvegarde de la version d'origine importée, clé actuelle conservée
8. Réussi : Migration : brouillon, stats par compétence, jours actifs
9. Réussi : Restauration de l'export complet

## PWA

1. Réussi : Service worker actif
2. Réussi : Cache v3.5.0 avec les 5 fichiers de l'application
3. Réussi : Application 100 % texte : aucune image binaire requise
4. Réussi : Chrome : installable avec les icônes SVG (aucune erreur)
5. Réussi : Manifest valide avec raccourci « Séance du jour »
6. Réussi : Raccourci ?start=daily : séance lancée directement, URL nettoyée

## Hors connexion

1. Réussi : L'application se charge depuis le cache
2. Réussi : Statut « Hors connexion »
3. Réussi : Données présentes
4. Réussi : Clé présente mais hors ligne → « Comparer avec le modèle »
5. Réussi : Auto-évaluation hors connexion enregistrée
6. Réussi : Exercices générés disponibles hors connexion
7. Réussi : Génération hors connexion → message clair
8. Réussi : Listening hors connexion
9. Réussi : Règles utilisables hors connexion
10. Réussi : Test de niveau utilisable hors connexion
11. Réussi : Séance du jour hors connexion
12. Réussi : Retour en ligne : « Corriger avec Gemini » réapparaît

## Pixel 10 Pro XL

1. Réussi : Écran 448 × 998 CSS px, densité 3, navigation basse
2. Réussi : Viewport adapté au clavier Android (resizes-content)
3. Réussi : Retour depuis Speaking → Accueil
4. Réussi : Plusieurs onglets puis retour → Accueil directement (pas de pile infinie)
5. Réussi : Sur l'Accueil, plus rien derrière (le retour suivant ferme l'app)
6. Réussi : Onglet Accueil depuis un écran : retour à la racine de l'historique
7. Réussi : Séance Speaking : question lue automatiquement
8. Réussi : Retour pendant une séance → Accueil avec « Reprendre »
9. Réussi : Reprise après retour
10. Réussi : Séance : la question Speaking est lue à l'arrivée
11. Réussi : Dictée en mode non continu sur Android (évite les mots répétés)
12. Réussi : Dictée : texte inséré une seule fois
13. Réussi : Seconde dictée ajoutée à la suite
14. Réussi : Clavier ouvert : barre de navigation masquée
15. Réussi : Clavier ouvert : bouton Corriger visible à l'écran
16. Réussi : Clavier fermé : barre de navigation de retour
17. Réussi : Vibration courte sur bonne réponse
18. Réussi : Vibration double sur erreur
19. Réussi : Réglage « Vibrer à chaque résultat » présent et coché
20. Réussi : Vibrations désactivées et mémorisées
21. Réussi : Plus aucune vibration une fois désactivé
22. Réussi : Bouton « Envoyer vers Drive, Gmail… » proposé
23. Réussi : Dernière sauvegarde : jamais
24. Réussi : Partage : fichier JSON valide envoyé, sans la clé API
25. Réussi : Partage : date de dernière sauvegarde mise à jour
26. Réussi : Accueil : rappel « Sauvegarde conseillée » (≥ 15 exercices, aucune copie)
27. Réussi : Rappel : un geste suffit (partage lancé, carte retirée)
28. Réussi : Rappel réaffiché après 14 jours sans copie
29. Réussi : Plafond de 150 exercices respecté, révisions et brouillons des plus anciens nettoyés
30. Réussi : Accueil puis Commencer instantanément : la séance reste affichée
31. Réussi : … et le retour ramène bien à l'Accueil
32. Réussi : Cinq changements d'écran d'affilée : écran final correct
33. Réussi : … historique cohérent (retour → Accueil)
34. Réussi : Raccourci « Séance du jour » puis retour → Accueil

## Affichage

1. Réussi : Aucun débordement horizontal (5 largeurs × 9 écrans × clair/sombre)
2. Réussi : Mode sombre appliqué
3. Réussi : Ordinateur : navigation en haut
4. Réussi : Mobile : la barre de navigation ne masque pas le dernier bouton
5. Réussi : Cibles tactiles ≥ 40 px (hors liens discrets)
6. Réussi : Tous les contrôles ont un libellé accessible
7. Réussi : Aucune erreur JavaScript sur l'ensemble du parcours
