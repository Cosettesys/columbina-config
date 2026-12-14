// Éditeurs des expéditions des Pokémon du PC (missions.toml) et des temples (expeditions/<id>.toml).
(function () {
  const { h } = UI;
  const ID = /^[a-z0-9_]+$/;

  // ---------- Expéditions (appli de l'AhaPhone) ----------

  /** Un seul « id|quantité » (l'objet rare). */
  function oneItem(m, key, placeholder) {
    const [id, n] = String(m[key] ?? '').split('|');
    const cur = { id, n: n || '1' };
    const write = () => UI.set(m, key, cur.id ? `${cur.id}|${cur.n || 1}` : '');
    return h('div', { class: 'line' },
      UI.auto('objets', cur.id, v => { cur.id = v; write(); }, { placeholder }),
      h('input', { type: 'number', class: 'num', min: 1, value: cur.n, oninput: e => { cur.n = e.target.value; write(); } }));
  }

  const Expeditions = {
    kind: 'expeditions', label: 'Expéditions des Pokémon du PC', group: 'Quêtes', defaultId: 'missions',
    folder: 'config/columbina/missions.toml',
    blank: () => ({ mission: [{ id: 'cueillette', nom: 'Cueillette au verger', texte: '', types: ['grass', 'bug'], heures: 1, niveau: 5, objets: ['cobblemon:oran_berry|4'], bonus: [] }] }),
    render(m) {
      m.mission = m.mission || [];
      const n = (key, label, def) => UI.field(label, UI.number(m, key, { min: 0, placeholder: String(def) }));
      return [
        h('p', { class: 'muted' }, 'Le joueur envoie un Pokémon resté dans son PC ; il revient au bout de quelques heures réelles avec des objets et un peu d\'expérience. Pas de points d\'équipe ici.'),
        UI.details('Réglages', [
          h('div', { class: 'grid3' },
            n('proposees', 'Proposées chaque jour', 6), n('par_jour', 'Départs par jour et par joueur', 3), n('en_meme_temps', 'En même temps', 2)),
          h('div', { class: 'grid3' },
            n('chance_base', 'Grande réussite : chance de base (%)', 15), n('chance_type', 'Bonus si le type convient (%)', 35), n('chance_par_niveau', 'Bonus par niveau en plus (%)', 1)),
          h('div', { class: 'grid3' },
            n('chance_max', 'Chance maximum (%)', 80), n('xp_par_heure', 'Expérience par heure et par niveau', 8),
            UI.field('Objet rare', oneItem(m, 'ticket', 'columbina:ticket_tirage'))),
        ]),
        UI.details(`Expéditions (${m.mission.length})`, [
          m.mission.map((x, i) => UI.details(`${x.nom || x.id || '?'} · ${x.heures ?? 1} h`, [
            h('div', { class: 'grid2' }, UI.field('Identifiant', UI.text(x, 'id')), UI.field('Nom', UI.text(x, 'nom'))),
            UI.field('Texte', UI.area(x, 'texte', { rows: 2 })),
            h('div', { class: 'grid3' },
              UI.field('Durée (heures réelles)', UI.number(x, 'heures', { min: 0.01, max: 48, placeholder: '1' })),
              UI.field('Niveau minimum', UI.number(x, 'niveau', { min: 1, max: 100, step: 1, placeholder: '1' })),
              UI.field('Chance de trouver l\'objet rare (%)', UI.number(x, 'chance_ticket', { min: 0, max: 100, placeholder: '0' }))),
            UI.field('Types conseillés', UI.types(x, 'types')),
            h('div', { class: 'grid2' },
              UI.field('Toujours rapportés', UI.items(x, 'objets')),
              UI.field('En plus, un de ceux-ci (grande réussite)', UI.items(x, 'bonus'))),
            h('div', { class: 'row-tools' },
              h('button', { class: 'small', disabled: i === 0, onclick: () => UI.move(m.mission, i, -1) }, '↑ Monter'),
              h('button', { class: 'small danger', onclick: () => UI.remove(m.mission, i, `« ${x.nom || x.id} »`) }, 'Supprimer')),
          ], false, 'page')),
          h('button', {
            onclick: () => {
              m.mission.push({ id: UI.freeId(m.mission, 'expedition'), nom: '', texte: '', heures: 2, niveau: 10, objets: [], bonus: [] });
              UI.rerender();
              UI.changed();
            },
          }, '+ Ajouter une expédition'),
        ], true),
      ];
    },
    check(m, id) {
      const out = [], warn = t => out.push({ level: 'warn', text: t }), err = t => out.push({ level: 'error', text: t });
      const seen = new Set();
      (m.mission || []).forEach((x, i) => {
        const w = `Expédition « ${x.nom || x.id || i + 1} »`;
        if (!ID.test(x.id || '')) err(`${w} : identifiant en minuscules, chiffres et _.`);
        else if (seen.has(x.id)) err(`${w} : identifiant « ${x.id} » en double.`);
        seen.add(x.id);
        if (!x.nom) warn(`${w} : pas de nom.`);
        if (!(x.objets || []).length) warn(`${w} : ne rapporte rien à coup sûr.`);
        UI.checkItems(x.objets, w, warn);
        UI.checkItems(x.bonus, w + ', grande réussite', warn);
      });
      if (!seen.size) err('Aucune expédition.');
      if (id !== 'missions') warn('Le fichier doit s\'appeler missions.toml.');
      return out;
    },
  };

  // ---------- Temples ----------

  const ETAPES = [['zone', 'arriver à un endroit'], ['terrain', 'faire agir son Pokémon (action de terrain)'], ['dresseur', 'battre un dresseur'],
    ['blocs', 'toucher des blocs dans l\'ordre'], ['sauvages', 'battre des Pokémon sauvages'], ['tag', 'recevoir un tag (dialogue…)']];
  const ETAPE_KEYS = ['x', 'y', 'z', 'rayon', 'point', 'dresseur', 'blocs', 'pokemon', 'tag'];

  function templeStep(s, i, list) {
    const type = s.type || '';
    const body = {
      zone: () => h('div', { class: 'grid2' }, UI.field('Endroit : x y z', UI.position(s)), UI.field('Rayon (blocs)', UI.number(s, 'rayon', { min: 1, placeholder: '4' }))),
      terrain: () => UI.field('Action de terrain (identifiant), posée dans le modèle', UI.text(s, 'point', { placeholder: 'foudre_rocher' })),
      dresseur: () => UI.field('Dresseur (nom de son fichier), posé dans le modèle', UI.text(s, 'dresseur', { placeholder: 'gardien_foudre' })),
      blocs: () => UI.field('Blocs à toucher, dans l\'ordre (x y z, un par ligne)', UI.numberRows(s, 'blocs', 3, '30 66 40')),
      sauvages: () => [
        UI.field('Pokémon à battre', UI.lines(s, 'pokemon', { placeholder: 'electabuzz level=45', addLabel: 'Ajouter un Pokémon' })),
        UI.field('Où ils apparaissent : x y z', UI.position(s)),
      ],
      tag: () => UI.field('Tag à recevoir', UI.text(s, 'tag')),
    }[type];
    return UI.details(`Étape ${i + 1} · ${s.texte || (ETAPES.find(e => e[0] === type) || ['', '?'])[1]}`, [
      h('div', { class: 'grid2' },
        UI.field('Texte affiché en haut de l\'écran', UI.text(s, 'texte')),
        UI.field('Le joueur doit', h('select', {
          onchange: e => { for (const k of ETAPE_KEYS) delete s[k]; s.type = e.target.value; UI.rerender(); UI.changed(); },
        }, [...(body ? [] : [[type, type || '(choisir)']]), ...ETAPES].map(([v, l]) => h('option', { value: v, selected: v === type }, l))))),
      body ? body() : null,
      UI.details('Quand c\'est fait', [
        UI.field('Blocs qui disparaissent (deux coins : x1 y1 z1 x2 y2 z2, un groupe par ligne)', UI.numberRows(s, 'ouvre', 6, '39 64 50 41 67 50')),
        h('div', { class: 'grid3' },
          UI.field('Message', UI.text(s, 'message')),
          UI.field('Son', UI.text(s, 'son', { placeholder: 'vide = le son habituel' })),
          UI.field('Scène', UI.text(s, 'scene', { placeholder: 'id (facultatif)' }))),
      ]),
      h('div', { class: 'row-tools' },
        h('button', { class: 'small', disabled: i === 0, onclick: () => UI.move(list, i, -1) }, '↑ Monter'),
        h('button', { class: 'small danger', onclick: () => UI.remove(list, i, `l'étape ${i + 1}`) }, 'Supprimer l\'étape')),
    ], false, 'page');
  }

  const Temple = {
    kind: 'temple', label: 'Temple', group: 'Quêtes',
    folder: 'config/columbina/expeditions/ (le nom du fichier est l\'identifiant du temple)',
    blank: () => ({
      nom: 'Temple de …', modele: { de: [0, 60, 0], a: [80, 100, 120] }, entree: { x: 40.5, y: 64, z: 3.5, yaw: 0 },
      etape: [], legendaire: { pokemon: 'zapdos level=60', x: 40.5, y: 66, z: 110.5 },
    }),
    render(m) {
      m.etape = m.etape || [];
      const model = m.modele = m.modele || {}, entry = m.entree = m.entree || {}, r = m.recompenses = m.recompenses || {};
      return [
        h('p', { class: 'muted' }, 'Un joueur y entre seul, suit les étapes, puis capture le Pokémon du temple, une seule fois par équipe. Le temple se construit dans le jeu (/columbina temple create) : toutes les positions sont celles du modèle.'),
        UI.details('Présentation', [
          UI.field('Nom', UI.text(m, 'nom')),
          h('div', { class: 'grid3' },
            UI.field('Temps (minutes)', UI.number(m, 'duree_minutes', { min: 1, step: 1, placeholder: '45' })),
            UI.field('Attente après un échec (heures)', UI.number(m, 'delai_heures', { min: 0, placeholder: '12' })),
            UI.field('Équipes en même temps', UI.number(m, 'copies', { min: 1, max: 32, step: 1, placeholder: '3' }))),
          UI.condition(m, 'si', 'Entre seulement si le joueur'),
          UI.field('Dit à celui qui ne peut pas entrer', UI.text(m, 'refus', { placeholder: 'Le temple ne s\'ouvre qu\'aux dresseurs à 8 badges.' })),
        ], true),
        UI.details('Lieu', [
          h('div', { class: 'grid2' },
            UI.field('Modèle, premier coin : x y z', UI.numbers(model, 'de', [3], '0 60 0')),
            UI.field('Modèle, coin opposé : x y z', UI.numbers(model, 'a', [3], '80 100 120'))),
          h('div', { class: 'grid2' },
            UI.field('Entrée : x y z (direction)', UI.position(entry, true)),
            UI.field('Scène jouée à l\'arrivée', UI.text(m, 'scene', { placeholder: 'id (facultatif)' }))),
          h('div', { class: 'grid2' },
            UI.field('Dimension', UI.text(m, 'dimension', { placeholder: 'columbina:expedition' })),
            UI.field('Blocs vides entre deux copies', UI.number(m, 'ecart', { min: 16, step: 1, placeholder: '96' }))),
        ], true),
        UI.details(`Étapes (${m.etape.length})`, [
          m.etape.map((s, i) => templeStep(s, i, m.etape)),
          h('button', { onclick: () => { m.etape.push({ type: 'zone', texte: '' }); UI.rerender(); UI.changed(); } }, '+ Ajouter une étape'),
        ], true),
        UI.details('Pokémon du temple', UI.section(m, 'legendaire', 'Un Pokémon à capturer à la fin', () => ({ pokemon: '' }), l => [
          h('div', { class: 'grid2' },
            UI.field('Espèce, puis propriétés', UI.text(l, 'pokemon', { placeholder: 'zapdos level=60' })),
            UI.field('Apparaît à : x y z (direction)', UI.position(l, true))),
          UI.field('Message à son arrivée', UI.text(l, 'message', { placeholder: 'L\'air crépite…' })),
        ]), true),
        UI.details('Récompenses en plus', [
          UI.field('Objets', UI.items(r, 'objets')),
          h('div', { class: 'grid3' },
            UI.field('Points d\'équipe', UI.number(r, 'points', { min: 0, step: 1, placeholder: '0' })),
            UI.field('Tag donné', UI.text(r, 'tag')),
            UI.field('Faire avancer', UI.text(r, 'avancer', { placeholder: 'aventure.etape' }))),
          UI.field('Commandes (serveur ; {joueur} = pseudo)', UI.lines(r, 'commandes')),
        ]),
      ];
    },
    check(m, id) {
      const out = [], warn = t => out.push({ level: 'warn', text: t }), err = t => out.push({ level: 'error', text: t });
      if (!ID.test(id)) err('Nom du fichier : minuscules, chiffres et _ seulement.');
      const { de, a } = m.modele || {};
      const boxed = de && a;
      if (!boxed) err('Lieu : il faut les deux coins du modèle.');
      const inside = (x, y, z, where) => {
        if (boxed && [x, y, z].some((v, i) => Math.floor(v ?? 0) < Math.min(de[i], a[i]) || Math.floor(v ?? 0) > Math.max(de[i], a[i]))) err(`${where} : position hors du modèle.`);
      };
      if (boxed && de.reduce((p, v, i) => p * (Math.abs(v - a[i]) + 1), 1) > 4000000) err('Lieu : modèle trop grand (4 millions de blocs au plus).');
      if (!m.entree || m.entree.x === undefined) err('Lieu : il manque l\'entrée.');
      else inside(m.entree.x, m.entree.y, m.entree.z, 'Entrée');
      const need = { terrain: ['point', 'l\'action de terrain'], dresseur: ['dresseur', 'le dresseur'], tag: ['tag', 'le tag'], blocs: ['blocs', 'les blocs'], sauvages: ['pokemon', 'les Pokémon'] };
      (m.etape || []).forEach((s, i) => {
        const w = `Étape ${i + 1}`, n = need[s.type];
        if (!ETAPES.some(e => e[0] === s.type)) err(`${w} : que doit faire le joueur ?`);
        if (n && ![].concat(s[n[0]] ?? []).some(x => String(x).trim())) err(`${w} : il manque ${n[1]}.`);
        if (s.type === 'zone' || s.type === 'sauvages') {
          if (s.x === undefined) err(`${w} : pas de position.`);
          else inside(s.x, s.y, s.z, w);
        }
        for (const b of s.blocs || []) inside(b[0], b[1], b[2], `${w}, blocs`);
        for (const o of s.ouvre || []) {
          inside(o[0], o[1], o[2], `${w}, blocs qui disparaissent`);
          inside(o[3], o[4], o[5], `${w}, blocs qui disparaissent`);
        }
        if (!s.texte) warn(`${w} : pas de texte.`);
      });
      const l = m.legendaire;
      if (l) {
        if (!l.pokemon) err('Pokémon du temple : quelle espèce ?');
        if (l.x === undefined) err('Pokémon du temple : pas de position.');
        else inside(l.x, l.y, l.z, 'Pokémon du temple');
      } else if (!(m.etape || []).length) err('Ni étape ni Pokémon : rien à faire dans ce temple.');
      UI.checkItems((m.recompenses || {}).objets, 'Récompenses', warn);
      return out;
    },
  };

  window.Editors = window.Editors || {};
  window.Editors.expeditions = Expeditions;
  window.Editors.temple = Temple;
})();
