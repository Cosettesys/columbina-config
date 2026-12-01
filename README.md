# Éditeur POKETOPIA

Un éditeur dans le navigateur pour créer ou modifier les fichiers du serveur POKETOPIA, sans écrire de TOML à la main.

## Utilisation

1. Ouvre la page du site (ou `index.html` après avoir téléchargé le dossier).
2. Pour **modifier** un fichier : glisse-le sur la page, ou clique sur « Ouvrir un fichier… ».
3. Pour **créer** un fichier : choisis le type, puis clique sur « Nouveau ».
4. Remplis le formulaire. Le fichier se construit en direct à droite, avec les vérifications au-dessus.
5. Clique sur « Télécharger le .toml » et envoie le fichier à un admin du serveur.

Ton travail est gardé dans ton navigateur : si tu fermes la page, il te sera proposé de reprendre ton brouillon.
Rien n'est envoyé sur internet : tout se passe sur ton ordinateur.

## Ce qu'on peut éditer

- **PNJ** : nom, présentation et notes du Wiki, apparence (skin ou Pokémon), voix, dialogue (pages, choix, conditions, actions) et, pour un dresseur de ligue, son équipe.
- **Quêtes tirées** (quotidiennes, hebdomadaires) : poids, titre, objectif, quantité (fixe ou tirée entre deux nombres), filtres, condition, récompenses.
- **Aventures** : présentation, donneur, catégorie, condition, récompense finale, et les étapes (un objectif, plusieurs objectifs, ou un choix fait dans un dialogue).

## Les listes

Les champs Pokémon, objets, capacités, talents et natures proposent des suggestions : tape le nom français ou l'identifiant, puis choisis avec les flèches et Entrée.
Si un objet n'est pas dans la liste (mod ajouté récemment), tape son identifiant complet à la main (`mod:objet`) : il est signalé par un ⚠, mais il est accepté.

## Licences

Voir `LICENCES.md`.
