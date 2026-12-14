# Éditeur POKETOPIA

Un éditeur dans le navigateur pour créer ou modifier les fichiers du serveur POKETOPIA, sans écrire de TOML à la main.

## Utilisation

1. Ouvre la page du site (ou `index.html` après avoir téléchargé le dossier). Le bouton en haut à droite passe du thème sombre au thème clair.
2. Pour **modifier** un fichier (`.toml` ou `.json`) : glisse-le sur la page, ou clique sur « Ouvrir un fichier… ». Son type est reconnu tout seul.
3. Pour **créer** un fichier : choisis le type, puis clique sur « Nouveau ».
4. Remplis le formulaire. Le fichier se construit en direct à droite, avec les vérifications au-dessus.
5. Clique sur « Télécharger » et envoie le fichier à un admin du serveur.

Ton travail est gardé dans ton navigateur : si tu fermes la page, il te sera proposé de reprendre ton brouillon.
Rien n'est envoyé sur internet : tout se passe sur ton ordinateur.

## Ce qu'on peut éditer

- **PNJ** : nom, présentation et notes du Wiki, apparence (skin ou Pokémon), voix, qui le voit (conditions), bulles au-dessus de la tête, dialogue (pages, choix, conditions, actions : objets donnés ou repris, points, compteurs, animations, scène, temple, enquête) et, pour un dresseur de ligue, son équipe. Aussi : duos, journée et promenades, discussions avec un autre PNJ, amitié et cadeaux, PNJ qui interpellent les joueurs, petites rencontres dans la nature et leur épreuve.
- **Scènes** : réglages (dont la vue à plusieurs), acteurs, plans (caméra, sous-titres, titres, musique, heure, météo et filtre d'image), choix du joueur, réflexes et embranchements, ce qui se passe pendant un plan et à la fin. Pour filmer, l'éditeur du jeu reste plus simple.
- **Actions de terrain** (`terrain.json`) : les endroits que les Pokémon flairent, quel Pokémon il faut, et ce qui se passe.
- **Enquêtes** : indices, déductions, suspects, coupable et récompenses.
- **Expéditions des Pokémon du PC** (`missions.toml`) : réglages, durées, types conseillés et objets rapportés.
- **Temples** : modèle, entrée, étapes, Pokémon à capturer et récompenses.
- **Passe de combat** : saison, sources d'XP et paliers.
- **Boutiques** : pages d'achat et de vente (27 articles par page), prix en points, stock par jour, cases vides, aperçu de la grille.
- **Défis à paliers** : objectif, filtres, et paliers de quantités croissantes avec leurs récompenses.
- **Pages du Wiki** (onglet Guide ou Pokémon) : titre, catégorie, onglet, icône, ordre, condition, et le texte avec boutons de mise en forme (dont la table des types) et aperçu du rendu.
- **Quêtes tirées** (quotidiennes, hebdomadaires) : poids, titre, objectif, quantité (fixe ou tirée entre deux nombres), filtres, condition, récompenses.
- **Aventures** : présentation, donneur, catégorie, condition, récompense finale, et les étapes (un objectif, plusieurs objectifs, ou un choix fait dans un dialogue). L'objectif « repousser » fait apparaître des Pokémon sauvages par vagues autour d'un PNJ.
- **Barèmes de récompenses** des événements : par place (« 1 », « 4-8 ») et participation ; récompenses toujours données et tirages au sort (chances affichées) ; points, objets, Pokémon, titres, commandes.
- **Quiz** : réglages, questions, bonnes réponses à cocher, points doubles ou « pour du beurre », silhouette « Qui est ce Pokémon ? ».
- **Tournoi** (arènes, règlements), **boss rush**, **raids** et **donjons**.
- **Chemins des ligues** (Team Rocket, Team Plasma…) : région, titre, couleur, et les cases (nom, type, image, sous-titre, ce qui les marque comme vaincues, quand elles se révèlent), avec un aperçu du chemin.
- **Titres** : texte, couleurs, effets animés, police, titres de rang, avec un aperçu.
- **Machines de tirage** (roue) : prix, limite, garantie, raretés et lots (objet, Pokémon ou commandes), avec l'aperçu de la roue et les chances de chaque lot.
- **Garde-robe** : traînées, auras, sons de capture, téléportations, tenues, cadres du pseudo, grades et intros de combat.
- **Capsules** : effet, couleur, icône et description.

## Les listes

Les champs Pokémon, objets, capacités, talents et natures proposent des suggestions : tape le nom français ou l'identifiant, puis choisis avec les flèches et Entrée.
Si un objet n'est pas dans la liste (mod ajouté récemment), tape son identifiant complet à la main (`mod:objet`) : il est signalé par un ⚠, mais il est accepté.

## Licences

Voir `LICENCES.md`.
