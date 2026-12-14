// Éditeurs de quêtes : quêtes tirées (quotidiennes.toml, hebdomadaires.toml) et aventures (aventures/<id>.toml).
// Briques communes : objectif (action + quantité), filtres, récompenses.
(function () {
  const { h } = UI;

  // ---------- Données de référence ----------

  /** [clé, libellé, sorte de valeur] — sorte : n = nombre, parler, succes, manuel. */
  const ACTIONS = [
    ['capturer', 'Capturer des Pokémon', 'n'],
    ['vaincre_sauvage', 'Vaincre des Pokémon sauvages', 'n'],
    ['defendre', 'Repousser des Pokémon qui apparaissent exprès (vagues)', 'n'],
    ['gagner_combat', 'Gagner des combats', 'n'],
    ['faire_evoluer', 'Faire évoluer des Pokémon', 'n'],
    ['monter_niveau', 'Gagner des niveaux', 'n'],
    ['niveau_compagnon', 'Niveau du compagnon à atteindre', 'n'],
    ['eclore', 'Faire éclore des œufs', 'n'],
    ['pecher', 'Pêcher (objets et Pokémon)', 'n'],
    ['echanger', 'Échanger des Pokémon', 'n'],
    ['ressusciter_fossile', 'Ressusciter des fossiles', 'n'],
    ['recolter_noigrumes', 'Récolter des Noigrumes', 'n'],
    ['recolter_baies', 'Récolter des baies', 'n'],
    ['mega_evoluer', 'Méga-évoluer en combat', 'n'],
    ['teracristalliser', 'Téracristalliser en combat', 'n'],
    ['raid', 'Finir des raids', 'n'],
    ['terrain', 'Faire agir son Pokémon (actions de terrain)', 'n'],
    ['temple', 'Réussir un temple', 'temple'],
    ['casino_parties', 'Jouer des parties au casino', 'n'],
    ['casino_miser', 'Miser des points au casino', 'n'],
    ['gacha', 'Faire des tirages (gacha)', 'n'],
    ['photo', 'Prendre des photos', 'n'],
    ['coffre', 'Ouvrir des coffres mystères', 'n'],
    ['statistique', 'Gagner dans une statistique', 'n'],
    ['succes', 'Obtenir un succès Minecraft', 'succes'],
    ['parler', 'Parler à un PNJ', 'parler'],
    ['manuel', 'Avancée par une commande (énigme…)', 'manuel'],
  ];
  const ACTION_KEYS = new Set(ACTIONS.map(a => a[0]));
  /** Seulement dans les étapes d'aventure et les épreuves de rencontre. */
  const ADVENTURE_ONLY = new Set(['defendre', 'parler']);

  const TYPES = [['normal', 'Normal'], ['fire', 'Feu'], ['water', 'Eau'], ['grass', 'Plante'], ['electric', 'Électrik'], ['ice', 'Glace'],
    ['fighting', 'Combat'], ['poison', 'Poison'], ['ground', 'Sol'], ['flying', 'Vol'], ['psychic', 'Psy'], ['bug', 'Insecte'],
    ['rock', 'Roche'], ['ghost', 'Spectre'], ['dragon', 'Dragon'], ['dark', 'Ténèbres'], ['steel', 'Acier'], ['fairy', 'Fée']];

  /** [clé, libellé, sorte] — sortes : espece, type, nombre, oui, ball, adversaire, objet, moment, meteo, texte. */
  const FILTERS = [
    ['espece', 'Espèce', 'espece'],
    ['type', 'Type de Pokémon', 'type'],
    ['niveau_min', 'Niveau minimum', 'nombre'],
    ['niveau_max', 'Niveau maximum', 'nombre'],
    ['chromatique', 'Chromatique', 'oui'],
    ['legendaire', 'Légendaire (aussi fabuleux, ultra-chimères)', 'oui'],
    ['fabuleux', 'Fabuleux', 'oui'],
    ['ultra_chimere', 'Ultra-chimère', 'oui'],
    ['especes_differentes', 'Espèces différentes (compte les espèces)', 'oui'],
    ['ball', 'Poké Ball (capture)', 'ball'],
    ['adversaire', 'Adversaire (combat)', 'adversaire'],
    ['vers', 'Évolue en (espèce)', 'espece'],
    ['depuis', 'Évolue depuis (espèce)', 'espece'],
    ['note_min', 'Note minimum (photo)', 'nombre'],
    ['nouvelle', 'Nouvelle photo', 'oui'],
    ['noigrume', 'Noigrume (récolte)', 'texte'],
    ['baie', 'Baie (récolte)', 'objet'],
    ['machine', 'Machine (gacha)', 'texte'],
    ['stat', 'Statistique (minecraft:jump…)', 'texte'],
    ['compagnon', 'Compagnon (spica, shaula)', 'texte'],
    ['point', 'Action de terrain (son identifiant)', 'texte'],
    ['dimension', 'Dimension', 'texte'],
    ['biome', 'Biome', 'texte'],
    ['moment', 'Au moment de l\'action', 'moment'],
    ['meteo', 'Par ce temps', 'meteo'],
  ];
  const FILTER_KEYS = new Set(FILTERS.map(f => f[0]));

  const balls = () => (window.LISTES?.objets || []).filter(o => /^cobblemon:[a-z_]*ball$/.test(o.id)).map(o => ({ id: o.id.slice(10), nom: o.nom }));

  // ---------- Briques ----------

  /** Nombre fixe ou plage (quêtes tirées : « entre … et … »). */
  function amount(obj, key, allowRange, placeholder) {
    const v = obj[key];
    const [a, b] = Array.isArray(v) ? v : [v, ''];
    const write = (x, y) => {
      const nx = x === '' || x === undefined ? undefined : Number(x), ny = y === '' || y === undefined ? undefined : Number(y);
      if (nx === undefined && ny === undefined) delete obj[key];
      else if (allowRange && ny !== undefined && nx !== undefined && ny !== nx) obj[key] = [nx, ny];
      else obj[key] = nx ?? ny;
      UI.changed();
    };
    let cur = [a ?? '', b ?? ''];
    const first = h('input', { type: 'number', class: 'num', value: cur[0], placeholder: placeholder || '', oninput: e => { cur[0] = e.target.value; write(cur[0], cur[1]); } });
    if (!allowRange) return first;
    return h('span', { class: 'range' }, first, h('span', { class: 'muted' }, ' à '),
      h('input', { type: 'number', class: 'num', value: cur[1], placeholder: '(fixe)', oninput: e => { cur[1] = e.target.value; write(cur[0], cur[1]); } }));
  }

  function actionOf(o) {
    return Object.keys(o).find(k => ACTION_KEYS.has(k)) || '';
  }

  /** L'objectif : choix de l'action, puis sa valeur. random = quête tirée (plages et « au hasard » permis). */
  function objective(o, random, onChange, exclude) {
    const box = h('div', { class: 'objective' });
    const render = () => {
      box.innerHTML = '';
      const action = actionOf(o);
      const def = ACTIONS.find(a => a[0] === action);
      box.append(UI.field('Objectif', h('select', {
        onchange: e => {
          if (action) delete o[action];
          delete o.vague;
          const nd = ACTIONS.find(a => a[0] === e.target.value);
          if (nd) o[nd[0]] = nd[2] === 'n' ? 1 : nd[2] === 'manuel' ? true : nd[2] === 'temple' ? 1 : '';
          if (nd && nd[0] === 'defendre') { o.defendre = 6; o.vague = { pokemon: [''] }; }
          render();
          UI.changed();
          onChange && onChange();
        },
      }, h('option', { value: '' }, '(aucun)'), ACTIONS.filter(([k]) => k === action || !((random || exclude) && ADVENTURE_ONLY.has(k)))
        .map(([k, l]) => h('option', { value: k, selected: k === action }, l)))));
      if (!def) return;
      if (def[2] === 'n') box.append(UI.field(random ? 'Quantité (un nombre, ou entre deux nombres : tiré au sort)' : 'Quantité', amount(o, action, random)));
      else if (def[2] === 'temple') box.append(UI.field('Quel temple (identifiant) ; vide = n\'importe lequel', h('input', {
        type: 'text', value: typeof o.temple === 'string' ? o.temple : '', placeholder: 'foudre',
        oninput: e => { o.temple = e.target.value.trim() || 1; UI.changed(); },
      })));
      else if (def[2] === 'succes') box.append(UI.field('Succès', UI.text(o, action, { placeholder: 'minecraft:nether/root' })));
      else if (def[2] === 'parler') box.append(UI.field('PNJ (nom de son fichier ; plusieurs : séparés par des virgules)', listText(o, action, 'robert')));
      else if (def[2] === 'manuel') {
        box.append(UI.field('Nom pour la commande « avancer » (facultatif)', h('input', {
          type: 'text', value: typeof o.manuel === 'string' ? o.manuel : '', placeholder: '(vide : aventure.étape)',
          oninput: e => { o.manuel = e.target.value.trim() || true; UI.changed(); },
        })));
      }
      if (action === 'defendre') box.append(wave(o));
      if (action === 'statistique' && !o.stat) box.append(h('p', { class: 'warn-text' }, 'Ajoute le filtre « Statistique » ci-dessous.'));
    };
    render();
    return box;
  }

  const listText = UI.listText;

  /** Les vagues de l'objectif « defendre » : qui apparaît, autour de qui. */
  function wave(o) {
    const w = o.vague = o.vague && typeof o.vague === 'object' ? o.vague : {};
    const encounter = App.editor && App.editor.kind === 'pnj';
    return h('div', { class: 'card' },
      h('div', { class: 'cond-title' }, 'Vagues'),
      h('p', { class: 'muted' }, 'Des Pokémon sauvages apparaissent exprès et s\'approchent. Ils comptent dès qu\'ils sont vaincus ou capturés, par n\'importe qui. Si tout le monde s\'éloigne, ils s\'en vont et reviennent avec les joueurs.'),
      UI.field('Pokémon, tirés au hasard (espèce, puis propriétés facultatives)', UI.lines(w, 'pokemon', { placeholder: 'poochyena, ou houndour shiny', addLabel: 'Ajouter un Pokémon' })),
      encounter ? null : UI.field('PNJ à défendre', UI.text(w, 'pnj', { placeholder: 'coupenotte (vide = le joueur lui-même)' }), 'Nom de son fichier. Mets le même dans « Flèche vers le PNJ ».'),
      h('div', { class: 'grid3' },
        UI.field('Combien à la fois', UI.number(w, 'par_vague', { min: 1, max: 12, step: 1, placeholder: '3' })),
        UI.field('Secondes entre deux vagues', UI.number(w, 'pause', { min: 0, placeholder: '4' })),
        UI.field('Niveau [min max]', UI.numbers(w, 'niveau', [2], 'vide = selon l\'équipe'))),
      h('div', { class: 'grid3' },
        UI.field('Écart avec le niveau moyen de l\'équipe', UI.number(w, 'ecart', { step: 1, placeholder: '-3' })),
        UI.field('Apparaissent à (blocs, au plus)', UI.number(w, 'rayon', { min: 3, max: 32, placeholder: '10' })),
        UI.field('Le joueur doit être à moins de (blocs)', UI.number(w, 'portee', { min: 8, max: 64, placeholder: '32' }))));
  }

  /** Filtres de l'objectif (toutes les lignes en plus). */
  function filters(o, random) {
    const box = h('div', { class: 'condition' });
    const render = () => {
      box.innerHTML = '';
      const present = Object.keys(o).filter(k => FILTER_KEYS.has(k));
      box.append(h('div', { class: 'cond-title' }, 'Filtres', present.length ? '' : h('span', { class: 'muted' }, ' : aucun')));
      for (const k of present) {
        const [, label, kind] = FILTERS.find(f => f[0] === k);
        box.append(h('div', { class: 'cond-row filter-row' }, h('span', { class: 'cond-key' }, label), filterInput(o, k, kind, random),
          h('button', { class: 'icon danger', onclick: () => { delete o[k]; render(); UI.changed(); } }, '✕')));
      }
      const free = FILTERS.filter(f => !(f[0] in o));
      box.append(h('select', {
        class: 'small', onchange: e => {
          const f = FILTERS.find(x => x[0] === e.target.value);
          if (!f) return;
          o[f[0]] = f[2] === 'oui' ? true : f[2] === 'nombre' ? 1 : f[2] === 'moment' ? 'jour' : f[2] === 'meteo' ? 'clair'
            : f[2] === 'adversaire' ? 'dresseur' : f[2] === 'type' ? (random ? '@hasard' : 'fire') : '';
          render();
          UI.changed();
        },
      }, h('option', { value: '' }, '+ Ajouter un filtre…'), free.map(f => h('option', { value: f[0] }, f[1]))));
    };
    render();
    return box;
  }

  function filterInput(o, k, kind, random) {
    const v = o[k];
    // Liste de valeurs (tirage au hasard) : gardée telle quelle, éditable en texte « a, b »
    if (Array.isArray(v) && kind !== 'nombre') return listText(o, k, 'a, b');
    switch (kind) {
      case 'espece': return UI.autoField('especes', o, k);
      case 'objet': return UI.autoField('objets', o, k);
      case 'ball': return UI.autoField(balls(), o, k, { placeholder: 'great_ball' });
      case 'nombre': return amount(o, k, random);
      case 'oui': return UI.check(o, k, false);
      case 'type': return UI.select(o, k, [...(random ? [['@hasard', 'au hasard (au tirage)']] : []), ...TYPES], null);
      case 'adversaire': return UI.select(o, k, [['sauvage', 'sauvage'], ['dresseur', 'dresseur'], ['joueur', 'joueur']], null);
      case 'moment': return UI.select(o, k, [['jour', 'de jour'], ['nuit', 'de nuit']], null);
      case 'meteo': return UI.select(o, k, [['clair', 'temps clair'], ['pluie', 'pluie'], ['orage', 'orage']], null);
      default: return UI.text(o, k);
    }
  }

  /** Récompenses (recompenses = { points, points_par_unite, objets, commandes, tags, titre }). */
  function rewards(parent, random, label = 'Récompenses') {
    const r = parent.recompenses = parent.recompenses || {};
    return UI.details(label, rewardFields(r, random), Object.keys(r).some(k => !(Array.isArray(r[k]) && !r[k].length)));
  }

  /** Points, objets (« id xN »), titre, tags, commandes, écrits dans r. */
  function rewardFields(r, random) {
    r.objets = r.objets || [];
    const items = h('div', { class: 'lines' });
    const renderItems = () => {
      items.innerHTML = '';
      r.objets.forEach((entry, i) => {
        const m = String(entry).match(/^(.*?)(?:\s+x(\d+))?$/);
        const cur = { id: m[1], n: m[2] || '1' };
        const write = () => { r.objets[i] = cur.n && cur.n !== '1' ? `${cur.id} x${cur.n}` : cur.id; UI.changed(); };
        items.append(h('div', { class: 'line' },
          UI.auto('objets', cur.id, v => { cur.id = v; write(); }),
          h('input', { type: 'number', class: 'num', min: 1, value: cur.n, title: 'quantité', oninput: e => { cur.n = e.target.value || '1'; write(); } }),
          h('button', { class: 'icon danger', onclick: () => { r.objets.splice(i, 1); renderItems(); UI.changed(); } }, '✕')));
      });
      items.append(h('button', { class: 'small', onclick: () => { r.objets.push(''); renderItems(); UI.changed(); } }, '+ Ajouter un objet'));
    };
    renderItems();
    return [
      h('div', { class: 'grid3' },
        UI.field('Points d\'équipe', amount(r, 'points', random)),
        random ? UI.field('Points par unité', UI.number(r, 'points_par_unite', { min: 0 })) : null,
        UI.field('Titre gagné (id)', UI.text(r, 'titre', { placeholder: 'roi_de_la_ruche' }))),
      UI.field('Objets', items),
      h('div', { class: 'grid2' },
        UI.field('Tags donnés', UI.lines(r, 'tags')),
        UI.field('Commandes (serveur ; {joueur} = pseudo)', UI.lines(r, 'commandes', { placeholder: 'give {joueur} minecraft:cake' }))),
    ];
  }

  function checkObjective(o, where, warn, err) {
    const action = actionOf(o);
    if (!action) { err(`${where} : pas d'objectif.`); return; }
    if (action === 'parler' && !o.parler) err(`${where} : le PNJ à qui parler n'est pas indiqué.`);
    if (action === 'succes' && !o.succes) err(`${where} : le succès n'est pas indiqué.`);
    if (action === 'statistique' && !o.stat) err(`${where} : il manque le filtre « Statistique ».`);
    if (action === 'niveau_compagnon' && !o.compagnon) err(`${where} : il manque le filtre « Compagnon ».`);
    const L = window.LISTES || {};
    if (action === 'defendre') {
      const names = ((o.vague && o.vague.pokemon) || []).map(p => String(p).trim());
      if (!names.some(Boolean)) err(`${where} : vagues, aucun Pokémon.`);
      for (const p of names) if (p && !(L.especes || []).some(e => e.id === p.split(/\s+/)[0])) warn(`${where} : vagues, espèce « ${p.split(/\s+/)[0]} » absente des listes.`);
    }
    for (const k of ['espece', 'vers', 'depuis']) {
      if (typeof o[k] === 'string' && o[k] && !(L.especes || []).some(e => e.id === o[k])) warn(`${where} : espèce « ${o[k]} » absente des listes.`);
    }
  }

  function checkRewards(r, where, warn) {
    for (const e of (r && r.objets) || []) {
      const id = String(e).split(/\s+x\d+$/)[0];
      if (!id) warn(`${where} : un objet de récompense est vide.`);
      else if (!(window.LISTES?.objets || []).some(o => o.id === id)) warn(`${where} : objet « ${id} » absent des listes.`);
    }
  }

  // ---------- Quêtes tirées ----------

  const Tirees = {
    kind: 'quetes_tirees',
    label: 'Quêtes tirées (quotidiennes, hebdomadaires)',
    group: 'Quêtes',
    folder: 'config/columbina/quetes/ (quotidiennes.toml ou hebdomadaires.toml)',
    blank() {
      return { quete: [{ id: 'nouvelle_quete', poids: 10, capturer: [4, 8], recompenses: { points: 40 } }] };
    },
    render(m) {
      m.quete = m.quete || [];
      return [
        h('p', { class: 'muted' }, 'Chaque jour (ou chaque semaine), chaque joueur reçoit quelques quêtes tirées au sort dans ce fichier, selon leur poids. Une quantité « entre deux nombres » est tirée au sort.'),
        m.quete.map((q, i) => quest(q, i, m.quete)),
        h('button', {
          onclick: () => {
            let n = m.quete.length + 1;
            while (m.quete.some(q => q.id === 'quete' + n)) n++;
            m.quete.push({ id: 'quete' + n, poids: 10, capturer: 5, recompenses: { points: 40 } });
            UI.rerender();
            UI.changed();
          },
        }, '+ Ajouter une quête'),
      ];
    },
    check(m) {
      const out = [], warn = t => out.push({ level: 'warn', text: t }), err = t => out.push({ level: 'error', text: t });
      const ids = new Set();
      (m.quete || []).forEach((q, i) => {
        const w = `Quête « ${q.id || i + 1} »`;
        if (!q.id) err(`Quête ${i + 1} : pas d'identifiant.`);
        else if (ids.has(q.id)) err(`${w} en double.`);
        ids.add(q.id);
        if (!(q.poids > 0)) warn(`${w} : poids nul, elle ne sortira jamais.`);
        checkObjective(q, w, warn, err);
        if (actionOf(q) === 'parler') warn(`${w} : « parler » est fait pour les aventures.`);
        if (actionOf(q) === 'defendre') err(`${w} : « defendre » ne marche que dans une aventure ou une épreuve de rencontre.`);
        checkRewards(q.recompenses, w, warn);
      });
      if (!(m.quete || []).length) err('Aucune quête.');
      return out;
    },
  };

  function quest(q, i, list) {
    const label = () => q.titre || q.id || `Quête ${i + 1}`;
    return UI.details(label(), [
      h('div', { class: 'grid3' },
        UI.field('Identifiant', UI.text(q, 'id')),
        UI.field('Poids (chance d\'être tirée)', UI.number(q, 'poids', { min: 0, step: 1 })),
        UI.field('Bonus par badge', UI.number(q, 'bonus_par_badge', { min: 0, step: 0.05, placeholder: 'par défaut' }))),
      UI.field('Titre (facultatif)', UI.text(q, 'titre', { placeholder: 'Capturer {quantite} Pokémon de type {type}' }),
        '{quantite} et {nom_du_filtre} sont remplacés. Vide = titre écrit tout seul.'),
      h('div', { class: 'card' }, objective(q, true), filters(q, true)),
      UI.condition(q, 'condition', 'Sort au tirage seulement si le joueur'),
      rewards(q, true),
      h('div', { class: 'row-tools' },
        h('button', { class: 'small', disabled: i === 0, onclick: () => UI.move(list, i, -1) }, '↑ Monter'),
        h('button', { class: 'small danger', onclick: () => UI.remove(list, i, `la quête « ${q.id} »`) }, 'Supprimer')),
    ], false, 'page');
  }

  // ---------- Aventures ----------

  const Aventure = {
    kind: 'aventure',
    label: 'Aventure',
    group: 'Quêtes',
    folder: 'config/columbina/quetes/aventures/ (le nom du fichier est l\'identifiant de l\'aventure)',
    blank() {
      return { titre: 'Nouvelle aventure', description: '', etape: [{ id: 'debut', texte: 'Parle à …', parler: '' }] };
    },
    render(m) {
      m.etape = m.etape || [];
      return [
        UI.details('Présentation', [
          UI.field('Titre', UI.text(m, 'titre')),
          UI.field('Description', UI.area(m, 'description', { rows: 2 })),
          UI.field('Description une fois finie (facultatif)', UI.area(m, 'description_finie', { rows: 2 })),
          h('div', { class: 'grid2' },
            UI.field('Catégorie (onglet Aventures)', UI.text(m, 'categorie', { placeholder: 'Habitants, Légendes, Découverte…' })),
            UI.field('Donnée par (PNJ, « ! » au-dessus de lui)', listText(m, 'donnee_par', 'robert'))),
          h('div', { class: 'grid3' },
            UI.field('Donnée à tous dès le départ', UI.check(m, 'donnee_au_depart', false)),
            UI.field('Marqueur « ! » au-dessus du PNJ', UI.check(m, 'marqueur', true)),
            UI.field('Récompense donnée d\'office', UI.check(m, 'recompense_auto', false))),
          UI.field('Aventure suivante (série, facultatif)', UI.text(m, 'suite', { placeholder: 'id de l\'aventure' })),
          UI.condition(m, 'condition', 'Donnée seulement si le joueur'),
        ], true),
        rewards(m, false, 'Récompense finale'),
        UI.details('Étapes', [
          h('p', { class: 'muted' }, 'Les étapes se suivent dans l\'ordre, sauf si une étape dit où aller ensuite. Tags pour les dialogues : quete_<aventure>_<étape> (à cette étape), quete_<aventure>_finie.'),
          m.etape.map((s, i) => step(s, i, m.etape)),
          h('button', {
            onclick: () => {
              let n = m.etape.length + 1;
              while (m.etape.some(s => s.id === 'etape' + n)) n++;
              m.etape.push({ id: 'etape' + n, texte: '', parler: '' });
              UI.rerender();
              UI.changed();
            },
          }, '+ Ajouter une étape'),
        ], true),
      ];
    },
    check(m, id) {
      const out = [], warn = t => out.push({ level: 'warn', text: t }), err = t => out.push({ level: 'error', text: t });
      if (!/^[a-z0-9_]+$/.test(id)) err('Nom du fichier : minuscules, chiffres et _ seulement (c\'est l\'identifiant de l\'aventure).');
      if (!m.titre) err('Pas de titre.');
      const steps = m.etape || [];
      if (!steps.length) err('Aucune étape.');
      const ids = new Set(steps.map(s => s.id));
      const seen = new Set();
      steps.forEach((s, i) => {
        const w = `Étape « ${s.id || i + 1} »`;
        if (!s.id) err(`Étape ${i + 1} : pas d'identifiant.`);
        else if (s.id === 'finie') err('« finie » est réservé : renommer l\'étape.');
        else if (seen.has(s.id)) err(`${w} en double.`);
        seen.add(s.id);
        if (!s.texte) warn(`${w} : pas de texte.`);
        const target = t => t && t !== 'fin' && !ids.has(t);
        if (target(s.puis)) err(`${w} : l'étape « ${s.puis} » n'existe pas.`);
        const kind = stepKind(s);
        if (kind === 'un') checkObjective(s, w, warn, err);
        if (kind === 'plusieurs') {
          if (!s.objectif.length) err(`${w} : aucun objectif.`);
          s.objectif.forEach((o, j) => checkObjective(o, `${w}, objectif « ${o.id || j + 1} »`, warn, err));
        }
        if (kind === 'choix') {
          if (!s.choix.length) err(`${w} : aucun choix.`);
          s.choix.forEach((c, j) => { if (!c.id) err(`${w}, choix ${j + 1} : pas d'identifiant.`); if (target(c.puis)) err(`${w}, choix « ${c.id} » : l'étape « ${c.puis} » n'existe pas.`); });
        }
        checkRewards(s.recompenses, w, warn);
      });
      checkRewards(m.recompenses, 'Récompense finale', warn);
      return out;
    },
  };

  function stepKind(s) {
    if (Array.isArray(s.choix) && s.choix.length) return 'choix';
    if (Array.isArray(s.objectif) && s.objectif.length) return 'plusieurs';
    if (s._sorte) return s._sorte;
    return 'un';
  }

  function stepIds() {
    return (App.model.etape || []).map(s => s.id).filter(Boolean);
  }

  function stepSelect(o, key, emptyLabel) {
    return UI.select(o, key, [['', emptyLabel], ...stepIds().map(id => [id, 'étape « ' + id + ' »']), ['fin', 'fin de l\'aventure']], '');
  }

  function step(s, i, list) {
    const kind = stepKind(s);
    const setKind = k => {
      if (kind === 'un') delete s.vague;
      if (kind === 'un') for (const a of Object.keys(s)) if (ACTION_KEYS.has(a) || FILTER_KEYS.has(a)) delete s[a];
      delete s.objectif;
      delete s.choix;
      delete s.requis;
      if (k === 'plusieurs') s.objectif = [{ id: 'objectif1', capturer: 1 }];
      else if (k === 'choix') s.choix = [{ id: 'choix1' }];
      s._sorte = k;
      UI.rerender();
      UI.changed();
    };
    let body;
    if (kind === 'un') body = h('div', { class: 'card' }, objective(s, false), filters(s, false));
    else if (kind === 'plusieurs') body = several(s);
    else body = choices(s);
    return UI.details(`Étape « ${s.id || '?'} »`, [
      h('div', { class: 'grid2' },
        UI.field('Identifiant', h('input', {
          type: 'text', value: s.id || '',
          onchange: e => { const old = s.id; s.id = e.target.value.trim(); renameStep(old, s.id); UI.rerender(); UI.changed(); },
        })),
        UI.field('Sorte d\'étape', h('select', { onchange: e => setKind(e.target.value) },
          [['un', 'un objectif'], ['plusieurs', 'plusieurs objectifs'], ['choix', 'un choix (fait dans un dialogue)']]
            .map(([v, l]) => h('option', { value: v, selected: v === kind }, l))))),
      UI.field('Texte (ce que le joueur doit faire)', UI.text(s, 'texte')),
      UI.field('Histoire (récit de l\'étape, facultatif)', UI.area(s, 'histoire', { rows: 2 })),
      body,
      UI.details('Flèche du suivi, suite et récompenses', [
        h('div', { class: 'grid2' },
          UI.field('Flèche vers le PNJ (si l\'objectif n\'est pas « parler »)', listText(s, 'cible', 'robert')),
          UI.field('Étape suivante', stepSelect(s, 'puis', '(la suivante dans la liste)'))),
        place(s),
        rewards(s, false, 'Récompenses de l\'étape'),
      ]),
      h('div', { class: 'row-tools' },
        h('button', { class: 'small', disabled: i === 0, onclick: () => UI.move(list, i, -1) }, '↑ Monter'),
        h('button', { class: 'small', disabled: i === list.length - 1, onclick: () => UI.move(list, i, 1) }, '↓ Descendre'),
        h('button', { class: 'small danger', onclick: () => UI.remove(list, i, `l'étape « ${s.id} »`) }, 'Supprimer l\'étape')),
    ], false, 'page');
  }

  /** Lieu de la flèche : { dimension, x, y, z }. */
  function place(s) {
    const l = s.lieu = s.lieu || {};
    return h('div', { class: 'grid3 place' },
      UI.field('Flèche vers un lieu : dimension', UI.text(l, 'dimension', { placeholder: 'columbina:poketopia' })),
      UI.field('x / y / z', h('span', { class: 'range' }, UI.number(l, 'x', { step: 1 }), UI.number(l, 'y', { step: 1 }), UI.number(l, 'z', { step: 1 }))));
  }

  function several(s) {
    s.objectif = s.objectif || [];
    return h('div', { class: 'card' },
      UI.field('Objectifs requis', h('select', {
        onchange: e => { const v = e.target.value; if (v === 'tous') delete s.requis; else s.requis = v === 'un' ? 'un' : Number(v); UI.changed(); },
      }, [['tous', 'tous'], ['un', 'un seul'], ...[2, 3, 4, 5, 6].map(n => [String(n), String(n)])]
        .map(([v, l]) => h('option', { value: v, selected: String(s.requis ?? 'tous') === v }, l)))),
      h('p', { class: 'muted' }, 'Dans n\'importe quel ordre. Un objectif « parler » ou « commande » avance avec <aventure>.<étape>.<objectif>.'),
      s.objectif.map((o, j) => h('div', { class: 'card choice' },
        h('div', { class: 'grid2' },
          UI.field('Identifiant', UI.text(o, 'id')),
          UI.field('Texte (facultatif)', UI.text(o, 'texte'))),
        objective(o, false), filters(o, false),
        h('div', { class: 'grid3' },
          UI.field('Facultatif (bonus)', UI.check(o, 'facultatif', false)),
          UI.field('Caché tant que pas réussi', UI.check(o, 'cache', false)),
          UI.field('Flèche vers le PNJ', listText(o, 'cible', 'robert'))),
        rewards(o, false, 'Récompenses de l\'objectif'),
        h('div', { class: 'row-tools' }, h('button', { class: 'icon danger', onclick: () => UI.remove(s.objectif, j, 'cet objectif') }, '✕')))),
      h('button', { class: 'small', onclick: () => { s.objectif.push({ id: 'objectif' + (s.objectif.length + 1), capturer: 1 }); UI.rerender(); UI.changed(); } }, '+ Ajouter un objectif'));
  }

  function choices(s) {
    s.choix = s.choix || [];
    return h('div', { class: 'card' },
      UI.field('PNJ où se fait le choix (flèche, facultatif)', listText(s, 'parler', 'sophie')),
      h('p', { class: 'muted' }, 'Le dialogue fait le choix avec l\'action « Choix d\'aventure » = <aventure>.<choix>. Le joueur reçoit le tag quete_<aventure>_choix_<choix>.'),
      s.choix.map((c, j) => h('div', { class: 'line' },
        h('input', { type: 'text', value: c.id || '', placeholder: 'id du choix', oninput: e => { c.id = e.target.value.trim(); UI.changed(); } }),
        h('span', { class: 'muted' }, 'puis'),
        stepSelect(c, 'puis', '(l\'étape suivante)'),
        h('button', { class: 'icon danger', onclick: () => UI.remove(s.choix, j, 'ce choix') }, '✕'))),
      h('button', { class: 'small', onclick: () => { s.choix.push({ id: 'choix' + (s.choix.length + 1) }); UI.rerender(); UI.changed(); } }, '+ Ajouter un choix'));
  }

  function renameStep(old, now) {
    if (!old || old === now) return;
    for (const s of App.model.etape || []) {
      if (s.puis === old) s.puis = now;
      for (const c of s.choix || []) if (c.puis === old) c.puis = now;
    }
  }

  // La sorte d'étape choisie dans le formulaire n'est pas écrite dans le fichier.
  const strip = m => {
    const out = JSON.parse(JSON.stringify(m));
    for (const s of out.etape || []) delete s._sorte;
    return out;
  };
  Aventure.beforeWrite = strip;

  // ---------- Défis à paliers ----------

  /** Objectif d'un défi : « <action> = true » (la quantité est dans chaque palier). */
  function challengeAction(d) {
    const action = actionOf(d);
    return UI.field('Objectif', h('select', {
      onchange: e => {
        if (action) delete d[action];
        if (e.target.value) d[e.target.value] = true;
        UI.rerender();
        UI.changed();
      },
    }, h('option', { value: '' }, '(aucun)'),
    ACTIONS.filter(a => a[2] === 'n' && !ADVENTURE_ONLY.has(a[0])).map(([k, l]) => h('option', { value: k, selected: k === action }, l))));
  }

  const Defis = {
    kind: 'defis', label: 'Défis à paliers', group: 'Quêtes', defaultId: 'defis',
    folder: 'config/columbina/quetes/defis.toml',
    blank() {
      return { defi: [{ id: 'captures', capturer: true, paliers: [{ quantite: 10, points: 10 }, { quantite: 25, points: 20 }] }] };
    },
    render(m) {
      m.defi = m.defi || [];
      return [
        h('p', { class: 'muted' }, 'Tous les joueurs les ont d\'office. Le compteur avance tout le temps ; le joueur réclame chaque palier l\'un après l\'autre. Ajouter un palier à la fin d\'un défi déjà commencé ne pose pas de problème ; changer l\'ordre ou retirer des paliers décale ceux déjà réclamés.'),
        m.defi.map((d, i) => challenge(d, i, m.defi)),
        h('button', {
          onclick: () => {
            let n = m.defi.length + 1;
            while (m.defi.some(d => d.id === 'defi' + n)) n++;
            m.defi.push({ id: 'defi' + n, capturer: true, paliers: [{ quantite: 10, points: 10 }] });
            UI.rerender();
            UI.changed();
          },
        }, '+ Ajouter un défi'),
      ];
    },
    check(m) {
      const out = [], warn = t => out.push({ level: 'warn', text: t }), err = t => out.push({ level: 'error', text: t });
      const ids = new Set();
      (m.defi || []).forEach((d, i) => {
        const w = `Défi « ${d.id || i + 1} »`;
        if (!d.id) err(`Défi ${i + 1} : pas d'identifiant.`);
        else if (ids.has(d.id)) err(`${w} en double.`);
        ids.add(d.id);
        const action = actionOf(d);
        if (!action) err(`${w} : pas d'objectif.`);
        else if (d[action] !== true) warn(`${w} : l'objectif s'écrit « ${action} = true » (la quantité va dans les paliers).`);
        for (const [k, v] of Object.entries(d)) if (FILTER_KEYS.has(k) && (Array.isArray(v) || v === '@hasard')) err(`${w} : filtre « ${k} » : pas de liste ni de hasard dans un défi.`);
        const paliers = d.paliers || [];
        if (!paliers.length) err(`${w} : aucun palier.`);
        paliers.forEach((p, j) => {
          if (!(p.quantite >= 1)) err(`${w}, palier ${j + 1} : quantité d'au moins 1.`);
          if (j > 0 && p.quantite <= paliers[j - 1].quantite) err(`${w}, palier ${j + 1} : les quantités doivent augmenter.`);
          checkRewards(p, `${w}, palier ${j + 1}`, warn);
        });
      });
      if (!(m.defi || []).length) err('Aucun défi.');
      return out;
    },
  };

  function challenge(d, i, list) {
    d.paliers = d.paliers || [];
    return UI.details(d.titre || d.id || `Défi ${i + 1}`, [
      h('div', { class: 'grid2' },
        UI.field('Identifiant', UI.text(d, 'id')),
        UI.field('Titre (facultatif ; {quantite} = palier en cours)', UI.text(d, 'titre', { placeholder: 'Capturer {quantite} Pokémon chromatiques' }))),
      h('div', { class: 'card' }, challengeAction(d), filters(d, false)),
      h('h4', {}, `Paliers (${d.paliers.length})`),
      d.paliers.map((p, j) => UI.details(`Palier ${j + 1} : ${p.quantite ?? '?'}`, [
        UI.field('Quantité à atteindre', UI.number(p, 'quantite', { min: 1, step: 1 })),
        rewardFields(p, false),
        h('div', { class: 'row-tools' },
          h('button', { class: 'small', disabled: j === 0, onclick: () => UI.move(d.paliers, j, -1) }, '↑ Monter'),
          h('button', { class: 'small danger', onclick: () => UI.remove(d.paliers, j, 'ce palier') }, 'Supprimer')),
      ], false, 'mon')),
      h('button', {
        class: 'small', onclick: () => {
          const last = d.paliers[d.paliers.length - 1];
          d.paliers.push({ quantite: last ? last.quantite * 2 : 10, points: last?.points ? last.points * 2 : 10 });
          UI.rerender();
          UI.changed();
        },
      }, '+ Ajouter un palier'),
      h('div', { class: 'row-tools' },
        h('button', { class: 'small', disabled: i === 0, onclick: () => UI.move(list, i, -1) }, '↑ Monter'),
        h('button', { class: 'small danger', onclick: () => UI.remove(list, i, `le défi « ${d.id} »`) }, 'Supprimer le défi')),
    ], false, 'page');
  }

  // Pour les épreuves de rencontre (pnj.js) et le passe (passe.js)
  window.Quetes = { objective, filters, checkObjective, actionOf, ACTIONS, ACTION_KEYS };

  window.Editors = window.Editors || {};
  window.Editors.quetes_tirees = Tirees;
  window.Editors.aventure = Aventure;
  window.Editors.defis = Defis;
})();
