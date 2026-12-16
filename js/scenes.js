// Éditeur des scènes (scenes/<id>.toml) : réglages, acteurs, plans de caméra et ce qui se passe pendant chaque plan.
// Dans le jeu, « /columbina workshop » filme et place les acteurs ; ici, c'est surtout pour les textes et les réglages fins.
(function () {
  const { h } = UI;
  const ID = /^[a-z0-9_]+$/;
  const XYZ = /^-?[\d.]+\s+-?[\d.]+\s+-?[\d.]+$/;
  const TRANSITIONS = [['', 'coupe franche'], ['fondu', 'fondu enchaîné'], ['noir', 'fondu au noir'], ['blanc', 'fondu au blanc'],
    ['volet', 'volet (arrive par la droite)'], ['glisse', 'glisse (l\'ancienne image part à gauche)'], ['zoom', 'zoom (l\'ancienne image fonce vers nous)'],
    ['iris', 'iris (un cercle se ferme puis se rouvre)']];
  const EFFETS = [['', 'aucun'], ['tremblement', 'tremblement'], ['flash', 'flash blanc'], ['fondu', 'fondu au noir']];
  const FILTRES = [['', '(on garde)'], ['noir_et_blanc', 'noir et blanc'], ['sepia', 'sépia'], ['reve', 'rêve'], ['flou', 'flou'], ['nuit', 'nuit'],
    ['rouge', 'rouge (danger)'], ['vieux_film', 'vieux film'], ['aucun', 'enlever le filtre']];
  const POSES = ['debout', 'marche', 'dort', 'plane', 'vole', 'flotte', 'nage'];
  const XYZ_HELP = 'Trois nombres. On peut coller des coordonnées copiées dans le jeu.';

  const actorIds = () => (App.model.acteur || []).map(a => a.id || a.pnj).filter(Boolean);
  const targets = () => ['joueur', ...actorIds()];
  const shotIds = () => [...(App.model.plan || []).map(s => s.id).filter(Boolean), 'fin'];

  /** Vers quel plan on va : un nom de plan, ou « fin ». */
  function destination(o, key, empty) {
    const ids = shotIds();
    const list = [['', empty], ...ids.map(id => [id, id === 'fin' ? 'la fin de la scène' : 'plan « ' + id + ' »'])];
    if (o[key] && !ids.includes(o[key])) list.push([o[key], o[key] + ' (inconnu)']);
    return UI.select(o, key, list, '');
  }

  function renameShot(old, now) {
    if (!old || !now) return;
    for (const s of App.model.plan || []) {
      if (s.aller === old) s.aller = now;
      for (const c of s.choix || []) if (c.aller === old) c.aller = now;
      for (const k of ['reussi', 'rate']) if (s.reflexe && s.reflexe[k] === old) s.reflexe[k] = now;
    }
  }

  /** Ce que le joueur fait pendant le plan : choisir, ou appuyer à temps. */
  function playing(s) {
    s.choix = s.choix || [];
    return UI.details('Choix, réflexe et suite' + (s.choix.length ? ` (${s.choix.length} choix)` : s.reflexe ? ' (réflexe)' : ''), [
      h('div', { class: 'grid3' },
        UI.field('Nom de ce plan', h('input', { type: 'text', value: s.id ?? '', placeholder: 'pour y aller depuis un choix',
          onchange: e => { const old = s.id, v = e.target.value.trim(); if (v) s.id = v; else delete s.id; renameShot(old, v); UI.rerender(); UI.changed(); } })),
        UI.field('Après ce plan, aller à', destination(s, 'aller', 'le plan suivant')),
        UI.field('Secondes pour choisir', UI.number(s, 'choix_temps', { min: 0, step: 0.5, placeholder: 'sans limite' }))),
      UI.condition(s, 'si', 'Plan joué seulement si le joueur'),
      UI.cards(s.choix, 'ce choix', 'Ajouter un choix', () => ({ texte: '' }), c => [
        h('div', { class: 'grid2' },
          UI.field('Ce que le joueur peut répondre', UI.text(c, 'texte', { placeholder: 'Je viens te défier !' })),
          UI.field('Mène à', destination(c, 'aller', 'la suite normale'))),
        UI.condition(c, 'si', 'Proposé seulement si le joueur'),
        UI.details('Actions de ce choix', UI.actions(c)),
      ]),
      s.choix.length ? null : UI.section(s, 'reflexe', 'Réflexe : appuyer sur Espace à temps', () => ({ texte: 'Esquive !', a: 0.5 }), r => [
        h('div', { class: 'grid2' },
          UI.field('Texte', UI.text(r, 'texte', { placeholder: 'Esquive !' })),
          UI.field('Nombre d\'appuis', UI.number(r, 'appuis', { min: 1, max: 200, step: 1, placeholder: '1 ; 10 = marteler' }))),
        h('div', { class: 'grid2' },
          UI.field('À (secondes après le début du plan)', UI.number(r, 'a', { min: 0, step: 0.1, placeholder: '0' })),
          UI.field('Secondes pour réussir', UI.number(r, 'temps', { min: 0.3, max: 60, step: 0.1, placeholder: '1.5' }))),
        h('div', { class: 'grid2' },
          UI.field('Réussi : aller à', destination(r, 'reussi', 'la scène continue')),
          UI.field('Raté : aller à', destination(r, 'rate', 'la scène continue'))),
      ]),
    ], !!(s.choix.length || s.reflexe));
  }

  function actorSelect(o, key, empty, player) {
    const ids = player ? targets() : actorIds();
    const list = [['', empty], ...ids.map(id => [id, id === 'joueur' ? 'le joueur (icône, bulle, son)' : id])];
    if (o[key] && !ids.includes(o[key])) list.push([o[key], o[key] + ' (inconnu)']);
    return UI.select(o, key, list, '');
  }

  function general(m) {
    return UI.details('Réglages de la scène', [
      UI.field('Nom', UI.text(m, 'nom', { placeholder: 'L\'arrivée' })),
      h('div', { class: 'grid3' },
        UI.field('Une seule fois par joueur', UI.check(m, 'une_fois', false)),
        UI.field('On peut la passer (Espace maintenu)', UI.check(m, 'passable', true)),
        UI.field('Le joueur voit son personnage', UI.check(m, 'joueur_visible', false))),
      UI.field('Dans les souvenirs du joueur (Wiki)', UI.check(m, 'souvenir', true),
        'Vue en entier, la scène (si elle a un nom) entre dans l\'onglet Souvenirs du Wiki, où le joueur peut la revoir à l\'endroit où il l\'a vue.'),
      h('div', { class: 'grid3' },
        UI.field('Bandes noires', UI.check(m, 'bandes', true)),
        UI.field('Fondu au début et à la fin', UI.check(m, 'fondu', true)),
        UI.field('Musique', UI.auto('musiques', m.musique, v => UI.set(m, 'musique', v), { placeholder: 'vide = aucune' }))),
      h('div', { class: 'grid2' },
        UI.field('Vue à plusieurs', UI.select(m, 'ensemble', [['', 'seul'], ['equipe', 'avec les coéquipiers proches'], ['proches', 'avec tous les joueurs proches']], ''), 'Pour passer, il faut l\'accord de tous.'),
        UI.field('… jusqu\'à (blocs)', UI.number(m, 'rayon', { min: 1, max: 256, placeholder: '32' }))),
      UI.details('Emmener le joueur ailleurs', [
        h('div', { class: 'grid3' },
          UI.field('Dimension', UI.text(m, 'dimension', { placeholder: 'vide = là où il est' })),
          UI.field('Départ : x y z (direction)', UI.numbers(m, 'depart', [3, 4], '4.5 200 0.5 90'), XYZ_HELP),
          UI.field('Le ramener à la fin', UI.check(m, 'retour', true))),
      ], !!(m.dimension || m.depart)),
      UI.field('PNJ cachés pendant la scène (en plus de ceux qui jouent dedans)', UI.lines(m, 'cacher', { placeholder: 'nom du fichier du PNJ', addLabel: 'Cacher un PNJ' })),
      UI.condition(m, 'si', 'Jouée seulement si le joueur'),
    ], true);
  }

  function actorKind(a) {
    return a.pokemon !== undefined ? 'pokemon' : a.entite !== undefined ? 'entite' : 'pnj';
  }

  function actors(m) {
    m.acteur = m.acteur || [];
    return UI.details(`Acteurs (${m.acteur.length})`, [
      h('p', { class: 'muted' }, 'Seul le joueur les voit. Quand un PNJ joue dans la scène, le vrai est caché pendant ce temps.'),
      m.acteur.map((a, i) => actor(a, i, m.acteur)),
      h('button', { onclick: () => { m.acteur.push({ id: UI.freeId(m.acteur, 'acteur'), pnj: '' }); UI.rerender(); UI.changed(); } }, '+ Ajouter un acteur'),
    ], true);
  }

  function actor(a, i, list) {
    const kind = actorKind(a);
    return UI.details(`Acteur « ${a.id || a.pnj || '?'} »`, [
      h('div', { class: 'grid3' },
        UI.field('Identifiant', h('input', {
          type: 'text', value: a.id ?? '', placeholder: a.pnj || 'chen',
          onchange: e => {
            const old = a.id || a.pnj, v = e.target.value.trim();
            if (v) a.id = v; else delete a.id;
            renameActor(old, a.id || a.pnj);
            UI.rerender();
            UI.changed();
          },
        }), 'Les plans qui parlent de lui suivent.'),
        UI.field('C\'est', h('select', {
          onchange: e => {
            const id = a.id || a.pnj;
            for (const k of ['pnj', 'pokemon', 'entite']) delete a[k];
            a[e.target.value] = '';
            if (id) a.id = id;
            UI.rerender();
            UI.changed();
          },
        }, [['pnj', 'un PNJ'], ['pokemon', 'un Pokémon'], ['entite', 'une créature de Minecraft']].map(([v, l]) => h('option', { value: v, selected: v === kind }, l)))),
        // La clé reste dans le fichier, même vide : c'est elle qui dit la sorte d'acteur
        UI.field({ pnj: 'Nom du fichier du PNJ', pokemon: 'Espèce, puis propriétés', entite: 'Créature' }[kind], h('input', {
          type: 'text', value: a[kind] ?? '', placeholder: { pnj: 'professeur_chen', pokemon: 'gengar shiny ; equipe = son 1er Pokémon', entite: 'minecraft:cat' }[kind],
          oninput: e => { a[kind] = e.target.value; UI.changed(); },
        }))),
      h('div', { class: 'grid3' },
        UI.field('Position au début : x y z', UI.numbers(a, 'position', [3, 4], 'vide = celle du vrai PNJ'), XYZ_HELP),
        UI.field('Direction (degrés)', UI.number(a, 'yaw', { placeholder: '0 = sud, 90 = ouest' })),
        UI.field('Taille', UI.number(a, 'taille', { placeholder: '1', min: 0.1, max: 16, step: 0.1 }))),
      h('div', { class: 'grid3' },
        UI.field('Nom dans les sous-titres', UI.text(a, 'nom', { placeholder: 'vide = le sien' })),
        UI.field('Absent au début', UI.check(a, 'cache', false), 'Il arrive avec une action « apparaît ».'),
        UI.field('Ne suit pas le sol', UI.check(a, 'vole', false))),
      kind === 'pokemon' || a.pose ? UI.field('Pose', UI.select(a, 'pose', [['', 'naturelle'], ...POSES.map(p => [p, p])], '')) : null,
      h('div', { class: 'row-tools' }, h('button', { class: 'small danger', onclick: () => UI.remove(list, i, 'cet acteur') }, 'Supprimer l\'acteur')),
    ], false, 'mon');
  }

  /** Un acteur renommé : les plans et les actions qui le visaient suivent. */
  function renameActor(old, now) {
    if (!old || !now || old === now) return;
    for (const s of App.model.plan || []) {
      for (const k of ['suit', 'regarde', 'regarde_vers', 'parle']) if (s[k] === old) s[k] = now;
      for (const a of s.action || []) for (const k of ['acteur', 'regarde']) if (a[k] === old) a[k] = now;
    }
  }

  function shotTitle(s, i) {
    const text = String([].concat(s.texte || [])[0] || s.titre || '');
    return `Plan ${i + 1}` + (s.id ? ` (${s.id})` : '') + (s.duree ? ` · ${s.duree} s` : '') + (text ? ` · « ${text.length > 45 ? text.slice(0, 45) + '…' : text} »` : '');
  }

  function shot(s, i, list) {
    s.action = s.action || [];
    const speakers = targets();
    return UI.details(shotTitle(s, i), [
      h('div', { class: 'grid3' },
        UI.field('Durée (secondes)', UI.number(s, 'duree', { min: 0, step: 0.1, placeholder: 'le temps de lire' })),
        UI.field('Transition avant ce plan', UI.select(s, 'transition', TRANSITIONS, ''),
          'La caméra saute à la « Place » de ce plan. Fondu, volet, glisse et zoom partent de la dernière image du plan d\'avant.'),
        UI.field('Qui parle', UI.select(s, 'parle', [['', '(personne : récit)'], ...speakers.map(t => [t, t === 'joueur' ? 'le joueur' : t]),
          ...(s.parle && !speakers.includes(s.parle) ? [[s.parle, s.parle]] : [])], ''))),
      UI.field('Durée de la transition (secondes)', UI.number(s, 'transition_duree', { min: 0, max: 10, step: 0.1, placeholder: 'habituelle' }),
        'Vide : 0.7 s ; pour noir, blanc et iris, 0.5 s pour fermer puis 0.5 s pour rouvrir. Sans effet sur une coupe franche.'),
      UI.field('Sous-titres (l\'un après l\'autre ; {joueur} = pseudo)', UI.lines(s, 'texte', { multiline: true, addLabel: 'Ajouter un sous-titre' })),
      UI.details('Caméra', [
        s.trajet && s.trajet.length ? h('div', { class: 'row-tools' },
          h('span', {}, `Trajet filmé en volant dans l'atelier (${s.trajet.length} points, ${((s.trajet.length - 1) * 0.2).toFixed(1)} s) : il remplace la place, l'arrivée, les regards et les passages.`),
          h('button', { class: 'small danger', onclick: () => { delete s.trajet; UI.rerender(); UI.changed(); } }, 'Retirer le trajet')) : null,
        h('div', { class: 'grid2' },
          UI.field('Place : x y z', UI.numbers(s, 'camera', [3], 'vide = là où elle était'), XYZ_HELP),
          UI.field('Arrive à : x y z', UI.numbers(s, 'vers', [3], 'vide = ne bouge pas'))),
        h('div', { class: 'grid2' },
          UI.field('Regarde', UI.suggest(s, 'regarde', speakers, 'un acteur, joueur, ou x y z')),
          UI.field('Regarde, à la fin', UI.suggest(s, 'regarde_vers', speakers, 'vide = pareil'))),
        h('div', { class: 'grid2' },
          UI.field('… ou direction : yaw pitch', UI.numbers(s, 'angle', [2], '165 39')),
          UI.field('Direction à la fin', UI.numbers(s, 'angle_vers', [2], 'vide = pareil'))),
        h('div', { class: 'grid3' },
          UI.field('Zoom (champ de vision)', UI.number(s, 'champ', { min: 0, max: 130, placeholder: 'normal ; 30 = gros zoom' })),
          UI.field('Zoom à la fin', UI.number(s, 'champ_vers', { min: 0, max: 130, placeholder: 'pareil' })),
          UI.field('Suit l\'acteur', actorSelect(s, 'suit', '(non)'), '« Place » devient un écart par rapport à lui.')),
        h('div', { class: 'grid3' },
          UI.field('Tourne autour (degrés)', UI.number(s, 'orbite', { placeholder: '360 = un tour' })),
          UI.field('Départ et arrivée en douceur', UI.check(s, 'lisse', true)),
          UI.field('Caméra portée à la main', UI.number(s, 'tremble', { min: 0, max: 2, step: 0.1, placeholder: '0 = fixe ; 1 = panique' }))),
        UI.field('Passe par (un point x y z par ligne)', UI.numberRows(s, 'passages', 3, '12.5 64 -30')),
      ]),
      UI.details('Titre, musique, heure et météo', [
        h('div', { class: 'grid2' },
          UI.field('Grand titre', UI.text(s, 'titre')),
          UI.field('Ligne sous le titre', UI.text(s, 'sous_titre'))),
        h('div', { class: 'grid3' },
          UI.field('Musique à partir de ce plan', UI.auto([{ id: 'aucune', nom: 'Arrêter la musique' }, ...((window.LISTES && window.LISTES.musiques) || [])],
            s.musique, v => UI.set(s, 'musique', v), { placeholder: 'vide = on garde' })),
          UI.field('Son', UI.text(s, 'son', { placeholder: 'minecraft:entity.lightning_bolt.thunder' })),
          UI.field('Effet d\'écran', UI.select(s, 'effet', EFFETS, ''))),
        h('div', { class: 'grid3' },
          UI.field('Heure à partir de ce plan', UI.text(s, 'heure', { placeholder: '21.5 = 21 h 30 ; reelle' })),
          UI.field('Météo à partir de ce plan', UI.select(s, 'meteo', [['', '(on garde)'], ['clair', 'temps clair'], ['pluie', 'pluie'], ['orage', 'orage'], ['reel', 'la vraie']], '')),
          UI.field('Placer le joueur : x y z (direction)', UI.numbers(s, 'joueur', [3, 4], 'vide = il ne bouge pas'))),
        UI.field('Filtre de l\'image à partir de ce plan', UI.select(s, 'filtre', FILTRES, '')),
      ]),
      UI.details('Image, vidéo, voix et mise au point', [
        h('div', { class: 'grid3' },
          UI.field('Image plein écran', UI.text(s, 'image', { placeholder: 'nom du fichier, sans .png' }),
            'Fichiers de docs/medias/images du mod, rangés par node tools/medias.mjs puis un build. Elle remplace le monde pendant le plan.'),
          UI.field('Cadrage de l\'image', UI.select(s, 'image_cadrage', [['', 'remplir l\'écran'], ['entier', 'image entière (bandes noires)']], '')),
          UI.field('Vidéo', UI.text(s, 'video', { placeholder: 'docs/medias/videos' }), 'Plein écran, avec son son ; donner au plan la durée de la vidéo.')),
        h('div', { class: 'grid3' },
          UI.field('Voix', UI.text(s, 'voix', { placeholder: 'docs/medias/voix' }), 'Réplique enregistrée, jouée au début du plan.'),
          UI.field('Mise au point sur', UI.suggest(s, 'mise_au_point', speakers, 'un acteur, joueur, ou x y z'),
            'Il reste net ; devant et derrière, l\'image se floute peu à peu.'),
          UI.field('Force du flou', UI.number(s, 'flou', { min: 0, max: 1, step: 0.1, placeholder: '0.6' }))),
      ], !!(s.image || s.video || s.voix || s.mise_au_point)),
      playing(s),
      UI.details(`Ce qui se passe pendant ce plan (${s.action.length})`, [
        UI.cards(s.action, 'cette action', 'Ajouter une action', () => ({ a: 0, acteur: actorIds()[0] || '' }), action),
      ]),
      h('div', { class: 'row-tools' },
        h('button', { class: 'small', disabled: i === 0, onclick: () => UI.move(list, i, -1) }, '↑ Monter'),
        h('button', { class: 'small', disabled: i === list.length - 1, onclick: () => UI.move(list, i, 1) }, '↓ Descendre'),
        h('button', { class: 'small', onclick: () => { const copy = JSON.parse(JSON.stringify(s)); delete copy.id; list.splice(i + 1, 0, copy); UI.rerender(); UI.changed(); } }, 'Dupliquer'),
        h('button', { class: 'small danger', onclick: () => UI.remove(list, i, `le plan ${i + 1}`) }, 'Supprimer le plan')),
    ], false, 'page');
  }

  function action(a) {
    return [
      h('div', { class: 'grid3' },
        UI.field('À (secondes après le début du plan)', UI.number(a, 'a', { min: 0, step: 0.1, placeholder: '0' })),
        UI.field('Acteur', actorSelect(a, 'acteur', '(aucun : son, effet, commande)', true)),
        UI.field('Apparaît ou disparaît', h('select', {
          onchange: e => { const v = e.target.value; if (!v) delete a.apparait; else a.apparait = v === 'oui'; UI.changed(); },
        }, [['', '(rien)'], ['oui', 'apparaît'], ['non', 'disparaît']].map(([v, l]) => h('option', { value: v, selected: v === (a.apparait === true ? 'oui' : a.apparait === false ? 'non' : '') }, l))))),
      h('div', { class: 'grid3' },
        UI.field('Animation', UI.suggest(a, 'animation', ['win', 'lose', 'send_out', 'recall', 'punch_left', 'punch_right', 'cry', 'physical', 'special', 'status'], 'win')),
        UI.field('Se tourne vers', UI.suggest(a, 'regarde', [...targets(), 'aucun'], 'un acteur, joueur, x y z')),
        UI.field('… ou direction (degrés)', UI.number(a, 'yaw'))),
      UI.details('Marche', [
        h('div', { class: 'grid3' },
          UI.field('Jusqu\'à : x y z', UI.numbers(a, 'va', [3], 'vide = reste là')),
          UI.field('Vitesse (blocs par seconde)', UI.number(a, 'vitesse', { min: 0.1, max: 20, step: 0.1, placeholder: '2.5' })),
          UI.field('… ou arrive en (secondes)', UI.number(a, 'en', { min: 0, step: 0.1, placeholder: 'selon la vitesse' }))),
        UI.field('En passant par (un point x y z par ligne)', UI.numberRows(a, 'chemin', 3, '12.5 64 -30')),
      ], !!(a.va || (a.chemin || []).length)),
      h('div', { class: 'grid3' },
        UI.field('Bulle au-dessus de sa tête', UI.text(a, 'bulle')),
        UI.field('Icône au-dessus de sa tête', UI.select(a, 'emote', UI.EMOTES, '')),
        UI.field('Son', UI.text(a, 'son', { placeholder: 'minecraft:…' }))),
      UI.field('Effet d\'écran', UI.select(a, 'effet', EFFETS, '')),
      UI.field('Commandes (serveur ; {joueur} = pseudo ; lancées même si la scène est passée)', UI.lines(a, 'commandes')),
    ];
  }

  const Scene = {
    kind: 'scene', label: 'Scène', group: 'Personnages',
    folder: 'config/columbina/scenes/ (le nom du fichier est l\'identifiant de la scène)',
    blank: () => ({ nom: 'Nouvelle scène', plan: [{ camera: [0.5, 202, 0.5], regarde: 'joueur', texte: ['…'] }] }),
    render(m) {
      m.plan = m.plan || [];
      return [
        h('p', { class: 'muted' }, 'Pour filmer et placer les acteurs, le plus simple est l\'éditeur du jeu (/columbina workshop, onglet Scènes). Ici, on écrit les textes, les titres, les actions et les réglages fins.'),
        general(m),
        actors(m),
        UI.details(`Plans (${m.plan.length})`, [
          h('p', { class: 'muted' }, 'Joués l\'un après l\'autre, sauf si un choix ou un réflexe mène ailleurs. Sans durée, un plan dure le temps de lire ses sous-titres.'),
          m.plan.map((s, i) => shot(s, i, m.plan)),
          h('button', { onclick: () => { m.plan.push({ texte: [''] }); UI.rerender(); UI.changed(); } }, '+ Ajouter un plan'),
        ], true),
        UI.details('À la fin', [
          h('div', { class: 'grid2' },
            UI.field('Ouvrir le dialogue du PNJ', UI.text(m, 'dialogue', { placeholder: 'professeur_chen' })),
            UI.field('À la page', UI.text(m, 'page', { placeholder: 'vide = la page de départ' }))),
          UI.details('Actions (faites aussi si la scène est passée)', UI.actions(m.fin = m.fin || {})),
        ]),
      ];
    },
    check(m, id) {
      const out = [], warn = t => out.push({ level: 'warn', text: t }), err = t => out.push({ level: 'error', text: t });
      if (!ID.test(id)) err('Nom du fichier : minuscules, chiffres et _ seulement.');
      if (m.dimension && !m.depart) err('« Dimension » demande aussi un départ (x y z).');
      const ids = new Set(['joueur']);
      (m.acteur || []).forEach((a, i) => {
        const name = a.id || a.pnj;
        if (!name) err(`Acteur ${i + 1} : pas d'identifiant.`);
        else if (ids.has(name)) err(`Acteur « ${name} » en double.`);
        ids.add(name);
        if (!a.pnj && !a.pokemon && !a.entite) err(`Acteur « ${name || i + 1} » : quel PNJ, Pokémon ou créature ?`);
        else if (!a.pnj && !a.position) warn(`Acteur « ${name || i + 1} » : pas de position.`);
      });
      const target = (t, where, none) => { if (t && !(none && t === 'aucun') && !ids.has(t) && !XYZ.test(t.trim())) err(`${where} : « ${t} » n'est ni un acteur, ni « joueur », ni « x y z ».`); };
      if (!(m.plan || []).length) err('Aucun plan.');
      const names = new Set(['fin']);
      (m.plan || []).forEach((s, i) => {
        if (!s.id) return;
        if (names.has(s.id)) err(`Plan ${i + 1} : le nom « ${s.id} » est déjà pris.`);
        names.add(s.id);
      });
      const goes = (to, where) => { if (to && !names.has(to)) err(`${where} : aucun plan ne s'appelle « ${to} ».`); };
      (m.plan || []).forEach((s, i) => {
        const w = `Plan ${i + 1}`;
        goes(s.aller, w + ', suite');
        (s.choix || []).forEach((c, j) => {
          if (!c.texte) err(`${w}, choix ${j + 1} : pas de texte.`);
          goes(c.aller, `${w}, choix ${j + 1}`);
          UI.checkItems(c.donner, `${w}, choix ${j + 1}, donner`, warn);
        });
        if (s.reflexe) {
          goes(s.reflexe.reussi, w + ', réflexe réussi');
          goes(s.reflexe.rate, w + ', réflexe raté');
          if ((s.choix || []).length) err(`${w} : des choix ou un réflexe, pas les deux.`);
        }
        target(s.regarde, w + ', regarde');
        target(s.regarde_vers, w + ', regarde à la fin');
        if (s.suit && !ids.has(s.suit)) err(`${w} : suit « ${s.suit} », qui n'est pas un acteur.`);
        if (i === 0 && !s.camera && !s.suit) warn('Plan 1 : pas de place pour la caméra.');
        const heure = String(s.heure ?? '');
        if (heure && heure !== 'reelle' && !(/^\d{1,2}(\.\d+)?$/.test(heure) && Number(heure) <= 24)) err(`${w} : heure de 0 à 24 (21.5 = 21 h 30), ou reelle.`);
        (s.action || []).forEach((a, j) => {
          const wa = `${w}, action ${j + 1}`;
          if (a.acteur && !ids.has(a.acteur)) err(`${wa} : acteur « ${a.acteur} » inconnu.`);
          if (!a.acteur && (a.va || (a.chemin || []).length || a.animation || a.regarde || a.apparait !== undefined || a.bulle || a.emote)) err(`${wa} : quel acteur ?`);
          if (a.acteur === 'joueur' && (a.va || (a.chemin || []).length || a.regarde || a.yaw !== undefined || a.apparait !== undefined)) err(`${wa} : le joueur ne peut avoir qu'une icône, une bulle ou un son.`);
          target(a.regarde, wa + ', se tourne vers', true);
          if (s.duree && a.a > s.duree) warn(`${wa} : commence après la fin du plan.`);
        });
      });
      if (m.page && !m.dialogue) warn('À la fin : une page, mais pas de PNJ.');
      UI.checkItems((m.fin || {}).donner, 'À la fin, donner', warn);
      return out;
    },
    // « heure = 21.5 » ou « texte = "…" » sans guillemets ni crochets sont permis dans le fichier
    afterRead(m) {
      for (const s of m.plan || []) if (typeof s.heure === 'number') s.heure = String(s.heure);
      return m;
    },
  };

  window.Editors = window.Editors || {};
  window.Editors.scene = Scene;
})();
