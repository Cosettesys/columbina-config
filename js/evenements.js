// Éditeurs des fichiers d'événements (JSON) : barèmes de récompenses, quiz, tournoi, boss rush, raids, donjons.
(function () {
  const { h } = UI;
  const L = () => window.LISTES || {};
  const known = (list, id) => (L()[list] || []).some(e => e.id === id);

  // ---------- Outils communs ----------

  /** Renomme une clé d'un objet en gardant l'ordre. */
  function renameKey(obj, old, now) {
    const entries = Object.entries(obj);
    for (const k of Object.keys(obj)) delete obj[k];
    for (const [k, v] of entries) obj[k === old ? now : k] = v;
  }

  /**
   * Éditeur d'une table « nom → entrée » (barèmes, arènes, règlements, raids…).
   * opts : render(valeur, clé), blank(), addLabel, keyLabel, what (pour les messages), open (ouvert par défaut).
   */
  function keyed(map, opts) {
    const out = [];
    for (const key of Object.keys(map)) {
      const value = map[key];
      out.push(UI.details(opts.title ? opts.title(key, value) : key, [
        UI.field(opts.keyLabel || 'Nom', h('input', {
          type: 'text', class: 'key-input', value: key,
          onchange: e => {
            const now = e.target.value.trim();
            if (!now || now === key) { e.target.value = key; return; }
            if (now in map) { alert(`« ${now} » existe déjà.`); e.target.value = key; return; }
            renameKey(map, key, now);
            UI.rerender();
            UI.changed();
          },
        }), opts.keyHelp),
        opts.render(value, key),
        h('div', { class: 'row-tools' }, h('button', {
          class: 'small danger',
          onclick: () => { if (confirm(`Supprimer ${opts.what || 'cette entrée'} « ${key} » ?`)) { delete map[key]; UI.rerender(); UI.changed(); } },
        }, 'Supprimer')),
      ], !!opts.open, opts.cls || 'page'));
    }
    out.push(h('button', {
      onclick: () => {
        let name = opts.newKey || 'nouveau', n = 2;
        while (`${name}` in map) name = `${opts.newKey || 'nouveau'}_${n++}`;
        map[name] = opts.blank();
        UI.rerender();
        UI.changed();
      },
    }, '+ ' + (opts.addLabel || 'Ajouter')));
    return out;
  }

  /** Position { x, y, z, yaw[, pitch] } ; optional : bouton pour l'ajouter ou la retirer. */
  function position(parent, key, label, withPitch, optional) {
    if (optional && !parent[key]) {
      return UI.field(label, h('button', { class: 'small', onclick: () => { parent[key] = { x: 0.5, y: 64, z: 0.5, yaw: 0 }; UI.rerender(); UI.changed(); } }, '+ Ajouter'));
    }
    const p = parent[key] = parent[key] || {};
    const fields = [['x', 'x'], ['y', 'y'], ['z', 'z'], ['yaw', 'regard (yaw)']];
    if (withPitch) fields.push(['pitch', 'pitch']);
    return UI.field(label, h('div', { class: 'pos' },
      fields.map(([k, l]) => h('label', { class: 'stat' }, h('small', {}, l), UI.number(p, k, { step: 0.5 }))),
      optional ? h('button', { class: 'icon danger', title: 'Retirer', onclick: () => { delete parent[key]; UI.rerender(); UI.changed(); } }, '✕') : null));
  }

  /** Pokémon « espèce propriétés » (eevee level=15 shiny=yes) : espèce avec suggestions, propriétés en texte. */
  function pokemonProps(obj, key, placeholder = 'level=15 shiny=yes') {
    const split = () => {
      const v = String(obj[key] || '').trim();
      const i = v.indexOf(' ');
      return i < 0 ? [v, ''] : [v.slice(0, i), v.slice(i + 1)];
    };
    let [species, props] = split();
    const write = () => { const v = [species, props].filter(Boolean).join(' ').trim(); if (v) obj[key] = v; else delete obj[key]; UI.changed(); };
    return h('div', { class: 'reward-fields' },
      UI.auto('especes', species, v => { species = v; write(); }),
      h('input', { type: 'text', value: props, placeholder, oninput: e => { props = e.target.value.trim(); write(); } }));
  }

  /** Liste d'espèces interdites, écrites « cobblemon:<espèce> ». */
  function speciesList(obj, key) {
    obj[key] = obj[key] || [];
    const list = obj[key];
    const box = h('div', { class: 'lines' });
    const render = () => {
      box.innerHTML = '';
      list.forEach((id, i) => box.append(h('div', { class: 'line' },
        UI.auto('especes', String(id).replace(/^cobblemon:/, ''), v => { list[i] = v ? 'cobblemon:' + v : ''; }),
        h('button', { class: 'icon danger', onclick: () => { list.splice(i, 1); render(); UI.changed(); } }, '✕'))));
      box.append(h('button', { class: 'small', onclick: () => { list.push(''); render(); UI.changed(); } }, '+ Interdire une espèce'));
    };
    render();
    return box;
  }

  /** Règlement d'équipe (tournoi, boss rush, raid, donjon). */
  function rules(parent, key, tournament) {
    const r = parent[key] = parent[key] || {};
    return UI.details('Règlement', [
      h('div', { class: 'grid4' },
        tournament ? UI.field('Format', UI.select(r, 'format', [['simple', 'simple'], ['double', 'double'], ['triple', 'triple']], 'simple')) : null,
        UI.field('Pokémon max', UI.number(r, 'taille_equipe_max', { min: 1, max: 6, step: 1, placeholder: '6' })),
        UI.field('Niveau max (0 = libre)', UI.number(r, 'niveau_max', { min: 0, max: 100, step: 1, placeholder: '0' })),
        tournament ? UI.field('Niveau imposé (0 = réel)', UI.number(r, 'niveau_fixe', { min: 0, max: 100, step: 1, placeholder: '0' })) : null),
      UI.field('Légendaires, fabuleux et Ultra-Chimères interdits', UI.check(r, 'legendaires_interdits', false)),
      UI.field('Espèces interdites', speciesList(r, 'especes_interdites')),
    ]);
  }

  const errors = () => {
    const out = [];
    return { out, warn: t => out.push({ level: 'warn', text: t }), err: t => out.push({ level: 'error', text: t }) };
  };

  // ---------- Récompenses ----------

  const KINDS = [['points', 'Points d\'équipe'], ['item', 'Objet'], ['pokemon', 'Pokémon'], ['titre', 'Titre'], ['commande', 'Commande']];
  const kindOf = r => KINDS.map(k => k[0]).find(k => r && r[k] !== undefined) || 'points';

  /** Une récompense : exactement un de points, item (+ nombre), pokemon, titre, commande. */
  function reward(r) {
    const kind = kindOf(r);
    const fields = h('div', { class: 'reward-fields' });
    if (kind === 'points') fields.append(UI.number(r, 'points', { min: 0, step: 1 }));
    else if (kind === 'item') fields.append(UI.autoField('objets', r, 'item'), h('input', {
      type: 'number', class: 'num', min: 1, value: r.nombre ?? 1, title: 'nombre',
      oninput: e => { const n = Number(e.target.value || 1); if (n > 1) r.nombre = n; else delete r.nombre; UI.changed(); },
    }));
    else if (kind === 'pokemon') fields.append(pokemonProps(r, 'pokemon'));
    else if (kind === 'titre') fields.append(UI.text(r, 'titre', { placeholder: 'id du titre (titres.json)' }));
    else fields.append(UI.text(r, 'commande', { placeholder: 'give {joueur} minecraft:diamond 2' }));
    return h('div', { class: 'reward-edit' }, h('select', {
      onchange: e => {
        for (const [k] of KINDS) delete r[k];
        delete r.nombre;
        const k = e.target.value;
        r[k] = k === 'points' ? 100 : k === 'item' ? 'cobblemon:rare_candy' : k === 'pokemon' ? 'eevee level=15' : '';
        UI.rerender();
        UI.changed();
      },
    }, KINDS.map(([k, l]) => h('option', { value: k, selected: k === kind }, l))), fields);
  }

  function rewardRow(list, i) {
    return h('div', { class: 'reward' }, ...reward(list[i]).childNodes,
      h('button', { class: 'icon danger', onclick: () => { list.splice(i, 1); UI.rerender(); UI.changed(); } }, '✕'));
  }

  /** Un lot : récompenses fixes et tirages au sort. */
  function lot(l) {
    l.fixe = l.fixe || [];
    l.tirages = l.tirages || [];
    return [
      h('div', { class: 'card' },
        h('div', { class: 'cond-title' }, 'Toujours donné'),
        l.fixe.map((_, i) => rewardRow(l.fixe, i)),
        h('button', { class: 'small', onclick: () => { l.fixe.push({ points: 100 }); UI.rerender(); UI.changed(); } }, '+ Ajouter une récompense')),
      l.tirages.map((t, i) => draw(t, i, l.tirages)),
      h('button', { class: 'small', onclick: () => { l.tirages.push({ nombre: 1, choix: [{ poids: 1, recompense: { points: 100 } }] }); UI.rerender(); UI.changed(); } },
        '+ Ajouter un tirage au sort'),
    ];
  }

  /** Un tirage : « nombre » récompenses piochées dans « choix », au poids. */
  function draw(t, i, list) {
    t.choix = t.choix || [];
    const total = t.choix.reduce((a, c) => a + (Number(c.poids) || 0), 0);
    return h('div', { class: 'card choice' },
      h('div', { class: 'cond-title' }, `Tirage au sort ${i + 1}`),
      h('div', { class: 'grid2' },
        UI.field('Nombre de pioches', UI.number(t, 'nombre', { min: 1, step: 1, placeholder: '1' })),
        UI.field('Jamais deux fois la même récompense', UI.check(t, 'differents', false))),
      t.choix.map((c, j) => {
        c.recompense = c.recompense || { points: 100 };
        const pct = total > 0 ? Math.round((Number(c.poids) || 0) * 1000 / total) / 10 : 0;
        return h('div', { class: 'weighted' },
          UI.field('Poids', UI.number(c, 'poids', { min: 1, step: 1, placeholder: '1' })),
          h('div', { class: 'chance' }, pct + ' %'),
          h('div', { class: 'reward' }, ...reward(c.recompense).childNodes,
            h('button', { class: 'icon danger', onclick: () => { t.choix.splice(j, 1); UI.rerender(); UI.changed(); } }, '✕')));
      }),
      h('div', { class: 'row-tools' },
        h('button', { class: 'small', onclick: () => { t.choix.push({ poids: 1, recompense: { points: 100 } }); UI.rerender(); UI.changed(); } }, '+ Ajouter une possibilité'),
        h('button', { class: 'small danger', onclick: () => UI.remove(list, i, 'ce tirage') }, 'Supprimer le tirage')));
  }

  function checkReward(r, where, warn, err) {
    const kinds = KINDS.map(k => k[0]).filter(k => r && r[k] !== undefined);
    if (kinds.length !== 1) { err(`${where} : une récompense doit avoir exactement une sorte.`); return; }
    if (r.item !== undefined && !known('objets', r.item)) warn(`${where} : objet « ${r.item} » absent des listes.`);
    if (r.pokemon !== undefined) {
      const sp = String(r.pokemon).trim().split(/\s+/)[0];
      if (!sp) err(`${where} : Pokémon vide.`);
      else if (!known('especes', sp)) warn(`${where} : espèce « ${sp} » absente des listes.`);
    }
    if (r.titre === '' || r.commande === '') err(`${where} : récompense vide.`);
  }

  function checkLot(l, where, warn, err) {
    (l.fixe || []).forEach((r, i) => checkReward(r, `${where}, récompense ${i + 1}`, warn, err));
    (l.tirages || []).forEach((t, i) => {
      const w = `${where}, tirage ${i + 1}`;
      if (!(t.choix || []).length) err(`${w} : aucune possibilité.`);
      if (t.differents && (t.nombre || 1) > (t.choix || []).length) warn(`${w} : plus de pioches que de possibilités différentes.`);
      (t.choix || []).forEach((c, j) => {
        if (!(c.poids >= 1)) err(`${w}, possibilité ${j + 1} : poids d'au moins 1.`);
        checkReward(c.recompense, `${w}, possibilité ${j + 1}`, warn, err);
      });
    });
  }

  /** Lots lus : liste simple → { fixe } ; ancien « tirage » → un tirage d'une pioche. */
  function normalizeLot(v) {
    if (Array.isArray(v)) return { fixe: v };
    const l = v && typeof v === 'object' ? v : {};
    if (Array.isArray(l.tirage)) {
      l.tirages = [...(l.tirages || []), { nombre: 1, choix: l.tirage }];
      delete l.tirage;
    }
    return l;
  }

  // ---------- Barèmes ----------

  const Baremes = {
    kind: 'baremes', label: 'Barèmes de récompenses', group: 'Événements', format: 'json', defaultId: 'baremes',
    folder: 'config/columbina/evenements/baremes.json',
    recognize: m => Object.values(m).length > 0 && Object.values(m).every(b => b && typeof b === 'object' && ('rangs' in b || 'participation' in b)),
    blank: () => ({ nouveau: { rangs: { 1: { fixe: [{ points: 500 }] }, 2: { fixe: [{ points: 300 }] }, 3: { fixe: [{ points: 150 }] } }, participation: { fixe: [{ points: 25 }] } } }),
    afterRead(m) {
      for (const b of Object.values(m)) {
        b.rangs = b.rangs || {};
        for (const k of Object.keys(b.rangs)) b.rangs[k] = normalizeLot(b.rangs[k]);
        b.participation = normalizeLot(b.participation);
      }
      return m;
    },
    beforeWrite(m) {
      const out = JSON.parse(JSON.stringify(m));
      for (const b of Object.values(out)) {
        for (const k of Object.keys(b.rangs || {})) {
          const l = b.rangs[k];
          if (!(l.tirages || []).length) b.rangs[k] = l.fixe || []; // écriture simple : une liste
        }
      }
      return out;
    },
    render(m) {
      return [
        h('p', { class: 'muted' }, 'Un barème = ce que gagnent les joueurs d\'un événement selon leur place. L\'admin en choisit un au lancement. Les points vont à l\'équipe dès la fin ; le reste attend dans l\'onglet Récompenses de l\'appli Événements, et les tirages y sont révélés.'),
        keyed(m, {
          what: 'le barème', addLabel: 'Ajouter un barème', newKey: 'bareme', open: true, keyLabel: 'Nom du barème (un mot, sans accent)',
          blank: () => ({ rangs: { 1: { fixe: [{ points: 100 }] } }, participation: {} }),
          render: b => {
            b.rangs = b.rangs || {};
            b.participation = b.participation || {};
            return [
              h('h4', {}, 'Par place'),
              keyed(b.rangs, {
                what: 'la place', addLabel: 'Ajouter une place', newKey: String(Object.keys(b.rangs).length + 1), cls: 'mon',
                keyLabel: 'Place : un rang (« 1 ») ou une plage (« 4-8 »)',
                title: k => /-/.test(k) ? `Places ${k.replace('-', ' à ')}` : `${k}${k === '1' ? 're' : 'e'} place`,
                blank: () => ({ fixe: [{ points: 50 }] }),
                render: l => lot(l),
              }),
              UI.details('Participation (tous les classés, si l\'admin la coche)', lot(b.participation)),
            ];
          },
        }),
      ];
    },
    check(m) {
      const { out, warn, err } = errors();
      if (!Object.keys(m).length) err('Aucun barème.');
      for (const [name, b] of Object.entries(m)) {
        if (!/^[a-z0-9_]+$/.test(name)) warn(`Barème « ${name} » : un mot en minuscules, sans espace ni accent, de préférence.`);
        for (const [k, l] of Object.entries(b.rangs || {})) {
          if (!/^\d+(-\d+)?$/.test(k)) err(`Barème « ${name} » : place « ${k} » invalide (« 1 » ou « 4-8 »).`);
          checkLot(l, `Barème « ${name} », place ${k}`, warn, err);
        }
        checkLot(b.participation || {}, `Barème « ${name} », participation`, warn, err);
      }
      return out;
    },
  };

  // ---------- Quiz ----------

  const Quiz = {
    kind: 'quiz', label: 'Quiz (questionnaire)', group: 'Événements', format: 'json', defaultId: 'nouveau_quiz',
    folder: 'config/columbina/evenements/quiz/ (le nom du fichier est le nom du questionnaire)',
    recognize: m => Array.isArray(m.questions),
    blank: () => ({ duree_question: 20, duree_correction: 5, duree_intro: 5, melanger_questions: false,
      questions: [{ question: 'Quel est le starter de type Feu de Kanto ?', reponses: ['Salamèche', 'Bulbizarre', 'Carapuce', 'Pikachu'] }] }),
    render(m) {
      m.questions = m.questions || [];
      return [
        UI.details('Réglages', [
          h('div', { class: 'grid4' },
            UI.field('Secondes pour répondre', UI.number(m, 'duree_question', { min: 3, step: 1, placeholder: '20' })),
            UI.field('Secondes de correction', UI.number(m, 'duree_correction', { min: 1, step: 1, placeholder: '5' })),
            UI.field('Compte à rebours de départ', UI.number(m, 'duree_intro', { min: 0, step: 1, placeholder: '5' })),
            UI.field('Questions dans le désordre', UI.check(m, 'melanger_questions', false))),
        ], true),
        h('p', { class: 'muted' }, 'Coche les bonnes réponses (au moins une). À l\'écran, l\'ordre des réponses est toujours mélangé, et le joueur ne sait pas combien il y en a de bonnes.'),
        m.questions.map((q, i) => question(q, i, m.questions)),
        h('button', { onclick: () => { m.questions.push({ question: '', reponses: ['', ''] }); UI.rerender(); UI.changed(); } }, '+ Ajouter une question'),
      ];
    },
    check(m) {
      const { out, warn, err } = errors();
      if (!(m.questions || []).length) err('Aucune question.');
      (m.questions || []).forEach((q, i) => {
        const w = `Question ${i + 1}`;
        if (!q.question) err(`${w} : pas de texte.`);
        const n = (q.reponses || []).length;
        if (n < 2 || n > 4) err(`${w} : 2 à 4 réponses.`);
        if ((q.reponses || []).some(r => !String(r).trim())) err(`${w} : une réponse est vide.`);
        if ((q.bonnes || 1) >= n) warn(`${w} : toutes les réponses sont bonnes.`);
        if (q.silhouette && !known('especes', String(q.silhouette).split(/\s+/)[0])) warn(`${w} : espèce de la silhouette absente des listes.`);
      });
      return out;
    },
  };

  function question(q, i, list) {
    q.reponses = q.reponses || [];
    const good = q.reponses.map((_, k) => k < (q.bonnes || 1));
    const reorder = () => {
      const g = q.reponses.filter((_, k) => good[k]), b = q.reponses.filter((_, k) => !good[k]);
      q.reponses = [...g, ...b];
      if (g.length > 1) q.bonnes = g.length; else delete q.bonnes;
    };
    return UI.details(`${i + 1}. ${q.question || '(nouvelle question)'}`, [
      UI.field('Question (3 lignes au plus à l\'écran)', UI.area(q, 'question', { rows: 2 })),
      h('div', { class: 'lines' }, q.reponses.map((r, k) => h('div', { class: 'answer' + (good[k] ? ' good' : '') },
        h('label', { class: 'inline', title: 'Bonne réponse' }, h('input', {
          type: 'checkbox', checked: good[k],
          onchange: e => {
            good[k] = e.target.checked;
            if (!good.some(Boolean)) { good[k] = true; e.target.checked = true; return; }
            reorder();
            UI.rerender();
            UI.changed();
          },
        }), 'bonne'),
        h('input', { type: 'text', value: r, oninput: e => { q.reponses[k] = e.target.value; UI.changed(); } }),
        h('button', {
          class: 'icon danger', disabled: q.reponses.length <= 2,
          onclick: () => { good.splice(k, 1); q.reponses.splice(k, 1); if (!good.some(Boolean)) good[0] = true; reorder(); UI.rerender(); UI.changed(); },
        }, '✕'))),
        q.reponses.length < 4 ? h('button', { class: 'small', onclick: () => { q.reponses.push(''); UI.rerender(); UI.changed(); } }, '+ Ajouter une réponse') : null),
      h('div', { class: 'grid2' },
        UI.field('Points', h('select', {
          onchange: e => { const v = e.target.value; if (v === '1') delete q.multiplicateur; else q.multiplicateur = Number(v); UI.changed(); },
        }, [['1', 'normaux'], ['2', 'doubles'], ['3', 'triples'], ['0', 'pour du beurre (aucun point)']]
          .map(([v, l]) => h('option', { value: v, selected: String(q.multiplicateur ?? 1) === v }, l)))),
        UI.field('« Qui est ce Pokémon ? » (silhouette, facultatif)', pokemonProps(q, 'silhouette', 'aspects : alolan, shiny…'))),
      h('div', { class: 'row-tools' },
        h('button', { class: 'small', disabled: i === 0, onclick: () => UI.move(list, i, -1) }, '↑ Monter'),
        h('button', { class: 'small danger', onclick: () => UI.remove(list, i, 'cette question') }, 'Supprimer')),
    ], false, 'page');
  }

  // ---------- Tournoi ----------

  const Tournoi = {
    kind: 'tournoi', label: 'Tournoi (arènes, règlements)', group: 'Événements', format: 'json', defaultId: 'tournoi',
    folder: 'config/columbina/evenements/tournoi.json',
    recognize: m => 'arenes' in m && 'reglements' in m,
    blank: () => ({ arenes: { principale: { dimension: 'columbina:poketopia', joueur1: { x: 0.5, y: 100, z: 10.5, yaw: 180, pitch: 0 }, joueur2: { x: 0.5, y: 100, z: -9.5, yaw: 0, pitch: 0 } } },
      reglements: { standard: { format: 'simple', taille_equipe_max: 6, niveau_max: 0, niveau_fixe: 0, legendaires_interdits: true, especes_interdites: [] } } }),
    render(m) {
      m.arenes = m.arenes || {};
      m.reglements = m.reglements || {};
      return [
        UI.details('Arènes', [
          h('p', { class: 'muted' }, 'Positions relevées en jeu avec F3 (ligne XYZ, et « Facing » pour le regard). Ajouter .5 à x et z pour le centre du bloc.'),
          keyed(m.arenes, {
            what: 'l\'arène', addLabel: 'Ajouter une arène', newKey: 'arene',
            blank: () => ({ dimension: 'columbina:poketopia', joueur1: { x: 0.5, y: 64, z: 0.5, yaw: 180, pitch: 0 }, joueur2: { x: 0.5, y: 64, z: 10.5, yaw: 0, pitch: 0 } }),
            render: a => [
              UI.field('Dimension', UI.text(a, 'dimension', { placeholder: 'columbina:poketopia' })),
              position(a, 'joueur1', 'Joueur 1', true),
              position(a, 'joueur2', 'Joueur 2', true),
              position(a, 'gradins', 'Gradins (facultatif : bouton « Aller aux gradins »)', true, true),
            ],
          }),
        ], true),
        UI.details('Règlements', [
          h('p', { class: 'muted' }, 'Les types imposés (tournoi mono-type) se cochent au lancement, pas ici.'),
          keyed(m.reglements, {
            what: 'le règlement', addLabel: 'Ajouter un règlement', newKey: 'reglement',
            blank: () => ({ format: 'simple', taille_equipe_max: 6, niveau_max: 0, niveau_fixe: 0, legendaires_interdits: true }),
            render: (r, k) => rules(m.reglements, k, true),
          }),
        ], true),
      ];
    },
    check(m) {
      const { out, warn, err } = errors();
      if (!Object.keys(m.arenes || {}).length) err('Aucune arène.');
      if (!Object.keys(m.reglements || {}).length) err('Aucun règlement.');
      for (const [k, a] of Object.entries(m.arenes || {})) {
        if (!a.dimension) err(`Arène « ${k} » : pas de dimension.`);
        if (!a.joueur1 || !a.joueur2) err(`Arène « ${k} » : il faut les positions des deux joueurs.`);
      }
      for (const [k, r] of Object.entries(m.reglements || {})) checkRules(r, `Règlement « ${k} »`, warn, err);
      return out;
    },
  };

  function checkRules(r, where, warn, err) {
    if (!r) return;
    if (r.taille_equipe_max !== undefined && !(r.taille_equipe_max >= 1 && r.taille_equipe_max <= 6)) err(`${where} : 1 à 6 Pokémon.`);
    for (const s of r.especes_interdites || []) {
      if (!s) err(`${where} : une espèce interdite est vide.`);
      else if (!known('especes', String(s).replace(/^cobblemon:/, ''))) warn(`${where} : espèce « ${s} » absente des listes.`);
    }
  }

  // ---------- Boss rush ----------

  const BossRush = {
    kind: 'boss_rush', label: 'Boss rush (parcours)', group: 'Événements', format: 'json', defaultId: 'boss_rush',
    folder: 'config/columbina/evenements/boss_rush.json',
    recognize: m => 'parcours' in m,
    blank: () => ({ parcours: { nouveau: { dresseurs: [], reglement: { taille_equipe_max: 6, niveau_max: 0, legendaires_interdits: true }, objets_max_par_combat: 3, soigner: true, ajuster_niveaux_dresseurs: false } } }),
    render(m) {
      m.parcours = m.parcours || {};
      return [
        h('p', { class: 'muted' }, 'Un parcours = des dresseurs à battre l\'un après l\'autre. Les dresseurs sont des identifiants de dresseurs RCT (ex. leader_brock_019e).'),
        keyed(m.parcours, {
          what: 'le parcours', addLabel: 'Ajouter un parcours', newKey: 'parcours', open: true,
          blank: () => ({ dresseurs: [], objets_max_par_combat: 3, soigner: true }),
          render: (p, k) => [
            UI.field('Dresseurs, dans l\'ordre', UI.lines(p, 'dresseurs', { placeholder: 'leader_brock_019e', addLabel: 'Ajouter un dresseur' })),
            h('div', { class: 'grid3' },
              UI.field('Objets par combat (IA)', UI.number(p, 'objets_max_par_combat', { min: 0, step: 1 })),
              UI.field('Soigner entre les combats', UI.check(p, 'soigner', false)),
              UI.field('Niveaux des dresseurs ajustés', UI.check(p, 'ajuster_niveaux_dresseurs', false))),
            rules(p, 'reglement', false),
          ],
        }),
      ];
    },
    check(m) {
      const { out, warn, err } = errors();
      for (const [k, p] of Object.entries(m.parcours || {})) {
        if (!(p.dresseurs || []).filter(Boolean).length) err(`Parcours « ${k} » : aucun dresseur.`);
        checkRules(p.reglement, `Parcours « ${k} »`, warn, err);
      }
      return out;
    },
  };

  // ---------- Raids ----------

  const Raids = {
    kind: 'raids', label: 'Raids', group: 'Événements', format: 'json', defaultId: 'raids',
    folder: 'config/columbina/evenements/raids.json',
    recognize: m => 'raids' in m,
    blank: () => ({ raids: { nouveau: raidBlank() } }),
    render(m) {
      m.raids = m.raids || {};
      return [
        h('p', { class: 'muted' }, 'Un groupe affronte un boss géant dans une zone construite à la main. Prévoir autant de zones que de groupes en même temps.'),
        keyed(m.raids, { what: 'le raid', addLabel: 'Ajouter un raid', newKey: 'raid', open: true, blank: raidBlank, render: raid }),
      ];
    },
    check(m) {
      const { out, warn, err } = errors();
      for (const [k, r] of Object.entries(m.raids || {})) {
        const w = `Raid « ${k} »`;
        if (!(r.zones || []).length) err(`${w} : aucune zone.`);
        (r.zones || []).forEach((z, i) => { if (!z.dimension || !z.arrivee || !z.boss) err(`${w}, zone ${i + 1} : dimension, arrivée et boss obligatoires.`); });
        const sp = String(r.boss?.pokemon || '').split(/\s+/)[0];
        if (!sp) err(`${w} : pas de Pokémon pour le boss.`);
        else if (!known('especes', sp)) warn(`${w} : espèce du boss « ${sp} » absente des listes.`);
        if (r.boss?.ia !== undefined && !(r.boss.ia >= 1 && r.boss.ia <= 5)) err(`${w} : IA de 1 à 5.`);
        checkRules(r.reglement, w, warn, err);
      }
      return out;
    },
  };

  function raidBlank() {
    return {
      nom: 'Nouveau raid', duree_minutes: 10,
      zones: [{ dimension: 'columbina:raid', arrivee: { x: 0.5, y: 65, z: 0.5, yaw: 180 }, boss: { x: 0.5, y: 65, z: -16.5, yaw: 0 } }],
      boss: { nom: 'Boss', pokemon: 'dragonite level=100', taille: 4, ia: 5, pv_multiplicateur: 30, pv_bonus_par_joueur: 1, attaque: 1, defense: 1, vitesse: 1, immunise_statuts: true, teracristal: false },
      reglement: { taille_equipe_max: 6, niveau_max: 0, legendaires_interdits: true },
      score: { victoire: 1000, par_pourcent_pv: 10, par_seconde_restante: 1 },
    };
  }

  function raid(r) {
    r.zones = r.zones || [];
    const b = r.boss = r.boss || {};
    const s = r.score = r.score || {};
    return [
      h('div', { class: 'grid2' },
        UI.field('Nom affiché', UI.text(r, 'nom')),
        UI.field('Durée (minutes)', UI.number(r, 'duree_minutes', { min: 1, step: 1 }))),
      UI.details(`Zones (${r.zones.length})`, [
        r.zones.map((z, i) => h('div', { class: 'card' },
          h('div', { class: 'cond-title' }, `Zone ${i + 1}`),
          UI.field('Dimension', UI.text(z, 'dimension', { placeholder: 'columbina:raid' })),
          position(z, 'arrivee', 'Arrivée des joueurs', false),
          position(z, 'boss', 'Place du boss', false),
          h('div', { class: 'row-tools' }, h('button', { class: 'icon danger', onclick: () => UI.remove(r.zones, i, 'cette zone') }, '✕')))),
        h('button', { class: 'small', onclick: () => { r.zones.push({ dimension: 'columbina:raid', arrivee: { x: 0.5, y: 65, z: 0.5, yaw: 180 }, boss: { x: 0.5, y: 65, z: -16.5, yaw: 0 } }); UI.rerender(); UI.changed(); } }, '+ Ajouter une zone'),
      ]),
      UI.details('Boss', [
        UI.field('Nom', UI.text(b, 'nom')),
        UI.field('Pokémon (espèce, puis propriétés : level=, shiny=, tera_type=…)', pokemonProps(b, 'pokemon', 'level=100 shiny=yes')),
        h('div', { class: 'grid4' },
          UI.field('Taille (visuel)', UI.number(b, 'taille', { min: 0.5, step: 0.5 })),
          UI.field('IA (1 à 5)', UI.number(b, 'ia', { min: 1, max: 5, step: 1 })),
          UI.field('PV ×', UI.number(b, 'pv_multiplicateur', { min: 1, step: 1 })),
          UI.field('PV en plus par joueur', UI.number(b, 'pv_bonus_par_joueur', { min: 0, step: 0.25 }))),
        h('div', { class: 'grid3' },
          UI.field('Attaque ×', UI.number(b, 'attaque', { min: 0, step: 0.1 })),
          UI.field('Défense ×', UI.number(b, 'defense', { min: 0, step: 0.1 })),
          UI.field('Vitesse ×', UI.number(b, 'vitesse', { min: 0, step: 0.1 }))),
        h('div', { class: 'grid2' },
          UI.field('Insensible aux statuts', UI.check(b, 'immunise_statuts', false)),
          UI.field('Se téracristallise au début', UI.check(b, 'teracristal', false))),
      ], true),
      rules(r, 'reglement', false),
      UI.details('Score', h('div', { class: 'grid3' },
        UI.field('Victoire', UI.number(s, 'victoire', { min: 0, step: 1 })),
        UI.field('Par % de PV retirés', UI.number(s, 'par_pourcent_pv', { min: 0, step: 1 })),
        UI.field('Par seconde restante', UI.number(s, 'par_seconde_restante', { min: 0, step: 1 })))),
      UI.details('Commandes au début et à la fin', h('div', { class: 'grid2' },
        UI.field('Au début', UI.lines(r, 'commandes_debut')),
        UI.field('À la fin', UI.lines(r, 'commandes_fin')))),
    ];
  }

  // ---------- Donjons ----------

  const Donjons = {
    kind: 'donjons', label: 'Donjons', group: 'Événements', format: 'json', defaultId: 'donjons',
    folder: 'config/columbina/evenements/donjons.json',
    recognize: m => 'donjons' in m,
    blank: () => ({ donjons: { nouveau: donjonBlank() } }),
    render(m) {
      m.donjons = m.donjons || {};
      return [
        h('p', { class: 'muted' }, 'Le groupe bat tous les dresseurs, dans l\'ordre qu\'il veut, puis le boss. Les copies de la zone et les PNJ se règlent en jeu (/columbina event dungeon …).'),
        keyed(m.donjons, { what: 'le donjon', addLabel: 'Ajouter un donjon', newKey: 'donjon', open: true, blank: donjonBlank, render: donjon }),
      ];
    },
    check(m) {
      const { out, warn, err } = errors();
      for (const [k, d] of Object.entries(m.donjons || {})) {
        const w = `Donjon « ${k} »`;
        const ids = new Set();
        for (const t of [...(d.dresseurs || []), ...(d.boss ? [d.boss] : [])]) {
          if (!t.id) err(`${w} : un dresseur n'a pas d'id.`);
          else if (ids.has(t.id)) err(`${w} : id « ${t.id} » en double.`);
          ids.add(t.id);
          if (!t.rct) err(`${w}, « ${t.id || '?'} » : pas de dresseur RCT.`);
        }
        if (!d.boss) err(`${w} : pas de boss.`);
        checkRules(d.reglement, w, warn, err);
      }
      return out;
    },
  };

  function donjonBlank() {
    return {
      nom: 'Nouveau donjon', duree_minutes: 30, resistance_bonus_par_joueur: 1,
      dresseurs: [{ id: 'sbire_1', rct: '', nom: '', points: 100 }],
      boss: { id: 'boss', rct: '', nom: '', points: 500, resistance: 2 },
      reglement: { taille_equipe_max: 6, niveau_max: 0, legendaires_interdits: true },
      score: { par_seconde_restante: 1 },
    };
  }

  function trainer(t) {
    return [
      h('div', { class: 'grid3' },
        UI.field('Id (pour « marquer »)', UI.text(t, 'id', { placeholder: 'sbire_1' })),
        UI.field('Dresseur RCT (équipe, IA)', UI.text(t, 'rct', { placeholder: 'team_galactic_grunt_03c3' })),
        UI.field('Nom affiché', UI.text(t, 'nom', { placeholder: 'celui de RCT' }))),
      h('div', { class: 'grid4' },
        UI.field('Points', UI.number(t, 'points', { min: 0, step: 1 })),
        UI.field('Résistance (1 = normal)', UI.number(t, 'resistance', { min: 0.1, step: 0.1, placeholder: '1' })),
        UI.field('Attaque × (1 = normal)', UI.number(t, 'attaque', { min: 0.1, step: 0.1, placeholder: '1' })),
        UI.field('Skin (id RCT, « aucun »)', UI.text(t, 'skin', { placeholder: 'celui du dresseur' }))),
    ];
  }

  function donjon(d) {
    d.dresseurs = d.dresseurs || [];
    d.boss = d.boss || { id: 'boss', rct: '' };
    const s = d.score = d.score || {};
    return [
      h('div', { class: 'grid3' },
        UI.field('Nom affiché', UI.text(d, 'nom')),
        UI.field('Durée (minutes)', UI.number(d, 'duree_minutes', { min: 1, step: 1 })),
        UI.field('Renfort par joueur en plus', UI.number(d, 'resistance_bonus_par_joueur', { min: 0, step: 0.25 }))),
      UI.details(`Dresseurs (${d.dresseurs.length})`, [
        d.dresseurs.map((t, i) => h('div', { class: 'card' }, trainer(t),
          h('div', { class: 'row-tools' }, h('button', { class: 'icon danger', onclick: () => UI.remove(d.dresseurs, i, 'ce dresseur') }, '✕')))),
        h('button', { class: 'small', onclick: () => { d.dresseurs.push({ id: 'dresseur_' + (d.dresseurs.length + 1), rct: '', points: 100 }); UI.rerender(); UI.changed(); } }, '+ Ajouter un dresseur'),
      ], true),
      UI.details('Boss', h('div', { class: 'card choice' }, trainer(d.boss)), true),
      rules(d, 'reglement', false),
      UI.details('Score', UI.field('Par seconde restante (boss battu)', UI.number(s, 'par_seconde_restante', { min: 0, step: 1 }))),
      UI.details('Commandes au début et à la fin', h('div', { class: 'grid2' },
        UI.field('Au début', UI.lines(d, 'commandes_debut')),
        UI.field('À la fin', UI.lines(d, 'commandes_fin')))),
    ];
  }

  window.Editors = window.Editors || {};
  Object.assign(window.Editors, { baremes: Baremes, quiz: Quiz, tournoi: Tournoi, boss_rush: BossRush, raids: Raids, donjons: Donjons });
})();
