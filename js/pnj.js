// Éditeur de PNJ : un fichier config/columbina/pnj/<id>.toml.
(function () {
  const { h } = UI;

  const PNJ = {
    kind: 'pnj',
    label: 'PNJ',
    group: 'Personnages',
    folder: 'config/columbina/pnj/ (ou pnj/ligue/ pour un dresseur de ligue)',

    blank() {
      return {
        nom: 'Nouveau personnage',
        lieu: '',
        presentation: '',
        apparence: '',
        page: [{ id: 'bonjour', texte: ['Bonjour !'] }],
      };
    },

    render(m) {
      return [
        identity(m),
        appearance(m),
        dialogue(m),
        bubbles(m),
        life(m),
        friendship(m),
        ambush(m),
        encounter(m),
        notes(m),
        combat(m),
      ];
    },

    check(m, id) {
      const out = [];
      const warn = t => out.push({ level: 'warn', text: t });
      const err = t => out.push({ level: 'error', text: t });
      if (!/^[a-z0-9_]+$/.test(id)) err('Nom du fichier : minuscules, chiffres et _ seulement.');
      if (!m.nom || !String(m.nom).trim()) err('Le PNJ n\'a pas de nom.');
      const pages = m.page || [];
      if (!pages.length && !m.duo) err('Aucune page de dialogue.');
      const ids = new Set();
      pages.forEach((p, i) => {
        if (!p.id) err(`Page ${i + 1} : pas d'identifiant.`);
        else if (p.id === 'fin') err('« fin » est réservé : renommer la page.');
        else if (ids.has(p.id)) err(`Page « ${p.id} » en double.`);
        ids.add(p.id);
      });
      const target = (where, puis) => {
        for (const b of branches(puis)) if (b.page && b.page !== 'fin' && !ids.has(b.page)) err(`${where} : la page « ${b.page} » n'existe pas.`);
      };
      target('Départ', m.debut);
      pages.forEach(p => {
        target(`Page « ${p.id} »`, p.puis);
        (p.choix || []).forEach((c, j) => {
          target(`Page « ${p.id} », choix ${j + 1}`, c.puis);
          if (!c.texte) warn(`Page « ${p.id} », choix ${j + 1} : pas de texte.`);
        });
        if (p.animation && !/^cobblemon:/.test(m.apparence || '') && !['win', 'lose', 'send_out', 'recall', 'punch_left', 'punch_right'].includes(p.animation)) {
          warn(`Page « ${p.id} » : animation « ${p.animation} » inconnue des PNJ humains (win, lose, send_out, recall, punch_left, punch_right).`);
        }
        if (!(p.texte || []).length && !(p.choix || []).length && !p.puis) warn(`Page « ${p.id} » vide (ni texte, ni choix, ni suite).`);
      });
      for (const t of m.tags || []) if (/^pnj_(si|sauf)\.$/.test(t)) err('Qui voit ce PNJ : une règle n\'a pas de tag.');
      (m.bulle || []).forEach((b, i) => { if (!(b.texte || []).some(t => String(t).trim())) warn(`Bulle ${i + 1} : aucune phrase.`); });
      for (const hr of m.horaires || []) {
        if (String(hr).trim() && !/^\s*\d{1,2}\s*-\s*\d{1,2}\s*$/.test(hr)) err(`Horaires : « ${hr} » doit s'écrire début-fin (ex. 8-18).`);
      }
      checkNew(m, warn, err);
      if (m.combat) Combat.check(m.combat, warn, err);
      return out;
    },
  };
  window.Editors = window.Editors || {};
  window.Editors.pnj = PNJ;

  // « puis » / « debut » : un id de page, ou une liste de branches { si, page }.
  function branches(puis) {
    if (!puis) return [];
    if (typeof puis === 'string') return [{ page: puis }];
    return Array.isArray(puis) ? puis : [];
  }

  function pageIds() {
    return (App.model.page || []).map(p => p.id).filter(Boolean);
  }

  /** Éditeur de suite : rien (fin), une page, ou « selon des conditions » (liste de branches). */
  function next(obj, key, label, emptyLabel) {
    const box = h('div', { class: 'next' });
    const render = () => {
      box.innerHTML = '';
      const value = obj[key];
      const conditional = Array.isArray(value);
      const options = [['', emptyLabel], ...pageIds().map(id => [id, 'page « ' + id + ' »']), ['fin', 'fermer le dialogue'], ['?', 'selon des conditions…']];
      const current = conditional ? '?' : (value ?? '');
      box.append(UI.field(label, h('select', {
        onchange: e => {
          const v = e.target.value;
          if (v === '?') obj[key] = [{ page: typeof value === 'string' ? value : '' }];
          else if (!v) delete obj[key];
          else obj[key] = v;
          render();
          UI.changed();
        },
      }, options.map(([v, l]) => h('option', { value: v, selected: v === current }, l)))));
      if (conditional) {
        const list = value;
        box.append(h('p', { class: 'muted' }, 'La première ligne dont la condition est remplie est choisie.'));
        list.forEach((b, i) => {
          box.append(h('div', { class: 'branch' },
            UI.condition(b, 'si', `Si`),
            UI.field('alors', h('select', { onchange: e => { b.page = e.target.value; UI.changed(); } },
              [['', '(choisir)'], ...pageIds().map(id => [id, 'page « ' + id + ' »']), ['fin', 'fermer le dialogue']]
                .map(([v, l]) => h('option', { value: v, selected: v === (b.page ?? '') }, l)))),
            h('div', { class: 'row-tools' },
              h('button', { class: 'icon', disabled: i === 0, onclick: () => { [list[i - 1], list[i]] = [list[i], list[i - 1]]; render(); UI.changed(); } }, '↑'),
              h('button', { class: 'icon danger', onclick: () => { list.splice(i, 1); if (!list.length) delete obj[key]; render(); UI.changed(); } }, '✕'))));
        });
        box.append(h('button', { class: 'small', onclick: () => { list.push({ page: '' }); render(); UI.changed(); } }, '+ Ajouter une ligne'));
      }
    };
    render();
    return box;
  }

  // ---------- Sections ----------

  function identity(m) {
    return UI.details('Identité', [
      h('div', { class: 'grid2' },
        UI.field('Nom affiché', UI.text(m, 'nom')),
        UI.field('Lieu (Wiki, Rencontres)', UI.text(m, 'lieu', { placeholder: 'Bourg Chenity, Wailmart…' }))),
      h('div', { class: 'grid2' },
        UI.field('Nom visible au-dessus de la tête', UI.check(m, 'nom_visible', true)),
        UI.field('Partenaire de duo de (PNJ principal)', UI.text(m, 'duo', { placeholder: 'vide = PNJ ordinaire' }),
          'Les deux sont posés côte à côte ; cliquer sur celui-ci ouvre le dialogue du principal. Il n\'a pas besoin de pages.')),
      UI.field('Présentation (Wiki, à la première personne : carnet du joueur)', UI.area(m, 'presentation', { rows: 2 })),
    ], true);
  }

  function appearance(m) {
    const species = () => (m.apparence || '').startsWith('cobblemon:') ? m.apparence.slice('cobblemon:'.length) : '';
    return UI.details('Apparence et voix', [
      UI.field('Apparence', UI.text(m, 'apparence', { placeholder: 'columbina:<id> (skin du pack) ou cobblemon:<espèce>' }),
        'Vide = columbina:<nom du fichier>. Pour un Pokémon : choisir l\'espèce ci-dessous.'),
      UI.field('… ou un Pokémon', UI.auto('especes', species(), v => { if (v) m.apparence = 'cobblemon:' + v; else if (species()) delete m.apparence; UI.rerender(); })),
      h('div', { class: 'grid2' },
        UI.field('Aspects du modèle', UI.lines(m, 'aspects', { placeholder: 'shiny, alolan…' })),
        UI.field('Taille', UI.number(m, 'taille', { placeholder: '1', min: 0.1, step: 0.1 }), '2 = deux fois plus grand.')),
      h('div', { class: 'grid3' },
        UI.field('Regarde les joueurs', UI.check(m, 'regarde', true)),
        UI.field('Hitbox : largeur', UI.number(m.hitbox = m.hitbox || {}, 'largeur', { placeholder: '0.6', step: 0.1 })),
        UI.field('Hitbox : hauteur', UI.number(m.hitbox, 'hauteur', { placeholder: '1.8', step: 0.1 }))),
      visibility(m),
      UI.field('Horaires de présence (heure du jeu)', UI.lines(m, 'horaires', { placeholder: '8-18', addLabel: 'Ajouter une plage' }),
        'Vide = toujours là. « 8-18 » : de 8 h à 18 h ; « 20-6 » passe minuit. Hors de ces heures, personne ne le voit.'),
      UI.field('Musique pendant tout le dialogue', UI.auto('musiques', m.musique, v => UI.set(m, 'musique', v), { placeholder: 'vide = aucune' }),
        'Coupée à la fermeture. Une page peut en changer (« Musique à partir de cette page »).'),
      UI.details('Voix (cri pendant que le texte s\'écrit)', (() => {
        const cri = m.cri = m.cri || {};
        return [
          UI.field('Sons', UI.lines(cri, 'sons', { placeholder: 'cobblemon:pokemon.pikachu.cry' })),
          h('div', { class: 'grid2' },
            UI.field('Volume (min, max)', UI.text(cri, 'volume_txt', { placeholder: '0.6, 0.8' })),
            UI.field('Hauteur (min, max)', UI.text(cri, 'hauteur_txt', { placeholder: '0.98, 1.02' }))),
        ];
      })()),
    ]);
  }

  /** Tags utilisés dans ce fichier (donnés, retirés, testés), pour les suggérer. */
  function knownTags(m) {
    const tags = new Set();
    const scan = v => {
      if (Array.isArray(v)) v.forEach(scan);
      else if (v && typeof v === 'object') {
        for (const [k, x] of Object.entries(v)) {
          if (['tag', 'retirer_tag', 'sans_tag'].includes(k)) (Array.isArray(x) ? x : [x]).forEach(t => t && tags.add(String(t)));
          else scan(x);
        }
      }
    };
    scan(m);
    return [...tags].sort();
  }

  /**
   * Qui voit ce PNJ : des règles « visible seulement pour… » / « caché pour… » les joueurs qui ont un tag.
   * Dans le fichier : tags = ["pnj_si.<tag>", "pnj_sauf.<tag>"]. Les autres tags de l'entité restent à part.
   */
  function visibility(m) {
    const box = h('div', { class: 'card' });
    const RULES = [['pnj_si.', 'Visible seulement pour les joueurs qui ont le tag'], ['pnj_sauf.', 'Caché pour les joueurs qui ont le tag']];
    const render = () => {
      m.tags = m.tags || [];
      const rules = m.tags.map((t, i) => ({ t, i })).filter(({ t }) => RULES.some(([p]) => t.startsWith(p)));
      const others = m.tags.filter(t => !RULES.some(([p]) => t.startsWith(p)));
      const listId = 'tags-connus';
      box.innerHTML = '';
      box.append(h('div', { class: 'cond-title' }, 'Qui voit ce PNJ ?', rules.length || m.visible_si ? '' : h('span', { class: 'muted' }, ' : tout le monde')),
        UI.condition(m, 'visible_si', 'Le plus simple : visible seulement pour les joueurs qui…'),
        h('p', { class: 'help' }, 'Ex. : « a fini l\x27aventure » legende_flamme, ou « n\x27a jamais reçu l\x27aventure » pour qu\x27il disparaisse ensuite. Les autres joueurs ne le voient pas du tout.'),
        h('div', { class: 'cond-title' }, 'Ou par tags (ancienne façon, marche toujours)'),
        h('datalist', { id: listId }, knownTags(m).map(t => h('option', { value: t }))));
      if (rules.length > 1) box.append(h('p', { class: 'muted' }, 'Toutes les règles doivent être remplies.'));
      for (const { t, i } of rules) {
        const prefix = RULES.find(([p]) => t.startsWith(p))[0];
        const tag = t.slice(prefix.length);
        box.append(h('div', { class: 'cond-row vis-row' },
          h('select', { onchange: e => { m.tags[i] = e.target.value + m.tags[i].slice(m.tags[i].indexOf('.') + 1); UI.changed(); } },
            RULES.map(([p, l]) => h('option', { value: p, selected: p === prefix }, l))),
          h('input', {
            type: 'text', value: tag, list: listId, placeholder: 'quete_pikachu_robert_finie',
            oninput: e => { m.tags[i] = m.tags[i].slice(0, m.tags[i].indexOf('.') + 1) + e.target.value.trim(); UI.changed(); },
          }),
          h('button', { class: 'icon danger', onclick: () => { m.tags.splice(i, 1); render(); UI.changed(); } }, '✕')));
      }
      box.append(h('button', { class: 'small', onclick: () => { m.tags.push('pnj_si.'); render(); UI.changed(); } }, '+ Ajouter une règle'),
        h('p', { class: 'help' }, 'Tags utiles : quete_<aventure> (aventure reçue), quete_<aventure>_<étape> (à cette étape), quete_<aventure>_finie (aventure finie).'));
      if (others.length) {
        box.append(UI.details('Autres tags de l\'entité (avancé)', others.map(t => h('code', { class: 'tag' }, t))));
      }
    };
    render();
    return box;
  }

  /** Bulles : petites phrases au-dessus de la tête quand un joueur passe près du PNJ. */
  function bubbles(m) {
    m.bulle = m.bulle || [];
    return UI.details('Bulles (phrases au-dessus de la tête)', [
      h('p', { class: 'muted' }, 'Quand un joueur passe près du PNJ, la première bulle dont la condition est remplie gagne, et une de ses phrases est tirée au hasard. Mettre les bulles à condition (état d\x27une quête…) avant celles sans condition. Seul ce joueur la voit ; les « ! » et « ? » restent au-dessus.'),
      m.bulle.map((b, i) => h('div', { class: 'card' },
        UI.field(`Bulle ${i + 1} : phrases (une tirée au hasard ; {joueur} = pseudo)`, UI.lines(b, 'texte', { addLabel: 'Ajouter une phrase' })),
        UI.field('Au-dessus de qui', UI.select(b, 'qui', [['pnj', 'le PNJ'], ['pokemon', 'le Pokémon sorti du joueur (il pousse son cri)']], 'pnj')),
        UI.condition(b, 'si', 'Seulement si le joueur'),
        h('div', { class: 'row-tools' },
          h('button', { class: 'icon', disabled: i === 0, onclick: () => UI.move(m.bulle, i, -1) }, '↑'),
          h('button', { class: 'icon danger', onclick: () => UI.remove(m.bulle, i, 'cette bulle') }, '✕')))),
      h('button', { class: 'small', onclick: () => { m.bulle.push({ texte: [''] }); UI.rerender(); UI.changed(); } }, '+ Ajouter une bulle'),
    ]);
  }

  function dialogue(m) {
    m.page = m.page || [];
    const pages = m.page;
    return UI.details('Dialogue', [
      h('p', { class: 'muted' }, 'Chaque page affiche ses lignes de texte (une boîte par ligne), puis ses choix. En la quittant, la page fait ses actions puis passe à sa suite.'),
      UI.details('À l\'ouverture du dialogue (actions)', UI.actions(m.au_debut = m.au_debut || {})),
      h('div', { class: 'card' }, next(m, 'debut', 'Page de départ', '(la première page)')),
      pages.map((p, i) => page(p, i, pages)),
      h('button', {
        onclick: () => {
          let n = pages.length + 1;
          while (pages.some(p => p.id === 'page' + n)) n++;
          pages.push({ id: 'page' + n, texte: [''] });
          UI.rerender();
          UI.changed();
        },
      }, '+ Ajouter une page'),
    ], true);
  }

  function page(p, i, pages) {
    p.choix = p.choix || [];
    const head = h('span', {}, `Page « ${p.id || '?'} »`, p.parle === 'joueur' ? ' (le joueur parle)' : '');
    return UI.details(head, [
      h('div', { class: 'grid2' },
        UI.field('Identifiant', h('input', {
          type: 'text', value: p.id || '',
          onchange: e => {
            const old = p.id, v = e.target.value.trim();
            p.id = v;
            renameTargets(old, v);
            UI.rerender();
            UI.changed();
          },
        }), 'Les renvois vers cette page sont renommés aussi.'),
        speaker(p)),
      UI.field('La vue du joueur se tourne vers', UI.text(p, 'regarder', { placeholder: 'vide = celui qui parle' }), 'Nom du fichier d\'un PNJ proche, une position « x y z », ou « aucun » (la vue ne bouge pas).'),
      UI.field('Musique à partir de cette page', UI.auto([{ id: 'aucune', nom: 'Arrêter la musique' }, ...((window.LISTES && window.LISTES.musiques) || [])],
        p.musique, v => UI.set(p, 'musique', v), { placeholder: 'vide = on garde celle qui joue' })),
      UI.field('Texte (une boîte par ligne ; {joueur} = pseudo, {pokemon} = son Pokémon sorti, {compteur:nom} = valeur d\x27un compteur)', UI.lines(p, 'texte', { multiline: true, addLabel: 'Ajouter une ligne' })),
      next(p, 'puis', 'Suite (sans choix)', '(fin du dialogue)'),
      h('div', { class: 'choices' },
        h('div', { class: 'cond-title' }, 'Choix du joueur'),
        p.choix.map((c, j) => choice(c, j, p.choix)),
        h('button', { class: 'small', onclick: () => { p.choix.push({ texte: '' }); UI.rerender(); UI.changed(); } }, '+ Ajouter un choix')),
      UI.details('Actions en quittant la page (l\x27animation, elle, se joue à l\x27affichage)', UI.actions(p)),
      h('div', { class: 'row-tools' },
        h('button', { class: 'small', disabled: i === 0, onclick: () => UI.move(pages, i, -1) }, '↑ Monter'),
        h('button', { class: 'small', disabled: i === pages.length - 1, onclick: () => UI.move(pages, i, 1) }, '↓ Descendre'),
        h('button', { class: 'small danger', onclick: () => UI.remove(pages, i, `la page « ${p.id} »`) }, 'Supprimer la page')),
    ], false, 'page');
  }

  /** Qui dit la page : le PNJ, le joueur, les deux PNJ d'un duo, ou un autre PNJ posé à côté. */
  function speaker(p) {
    const known = ['pnj', 'joueur', 'ensemble'], value = p.parle ?? 'pnj';
    const other = !known.includes(value);
    return h('div', {},
      UI.field('Qui parle', h('select', {
        onchange: e => {
          const v = e.target.value;
          if (v === 'pnj') delete p.parle; else p.parle = v === 'autre' ? '' : v;
          UI.rerender();
          UI.changed();
        },
      }, [['pnj', 'le PNJ'], ['joueur', 'le joueur'], ['ensemble', 'ensemble (duo)'], ['autre', 'un autre PNJ posé à côté…']]
        .map(([v, l]) => h('option', { value: v, selected: v === (other ? 'autre' : value) }, l)))),
      other ? h('input', { type: 'text', value, placeholder: 'nom de son fichier (liz)', oninput: e => { p.parle = e.target.value.trim(); UI.changed(); } }) : null);
  }

  // ---------- Vie, amitié, interpellation, rencontre ----------

  const HUMAN = ['win', 'lose', 'send_out', 'recall', 'punch_left', 'punch_right'];

  function life(m) {
    m.journee = m.journee || [];
    m.discussion = m.discussion || [];
    return UI.details('Vie de tous les jours (promenade, journée, discussions)', [
      UI.field('Se promène autour de chez lui (blocs)', UI.number(m, 'flane', { min: 0, max: 32, placeholder: '0 = reste sur place' })),
      h('div', { class: 'cond-title' }, 'Sa journée'),
      h('p', { class: 'muted' }, 'Le premier moment dont l\'heure convient gagne ; en dehors, il est chez lui, là où il a été posé. Les lieux se posent en jeu : /columbina npc spot set <lieu>.'),
      UI.cards(m.journee, 'ce moment', 'Ajouter un moment', () => ({ heures: '8-12', lieu: '' }), a => [
        h('div', { class: 'grid2' },
          UI.field('Heures du jeu', UI.listText(a, 'heures', '8-12, ou 8-12, 14-18')),
          UI.field('Lieu (vide = chez lui)', UI.text(a, 'lieu', { placeholder: 'taverne_marcel' }))),
        h('div', { class: 'grid2' },
          UI.field('S\'y promène (blocs)', UI.number(a, 'flane', { min: 0, max: 32, placeholder: '0' })),
          UI.field('Animation en arrivant', UI.suggest(a, 'animation', [...HUMAN, 'cry'], 'win'))),
      ]),
      h('div', { class: 'cond-title' }, 'Discussions avec un autre PNJ'),
      h('p', { class: 'muted' }, 'En bulles, quand les deux sont côte à côte (5 blocs) et qu\'un joueur passe. Les phrases alternent, en commençant par ce PNJ. {joueur} = pseudo.'),
      UI.cards(m.discussion, 'cette discussion', 'Ajouter une discussion', () => ({ avec: '', phrases: ['', ''] }), d => [
        UI.field('Avec (nom du fichier de l\'autre PNJ)', UI.text(d, 'avec', { placeholder: 'elise' })),
        UI.field('Phrases (chacun son tour)', UI.lines(d, 'phrases', { addLabel: 'Ajouter une phrase' })),
        UI.condition(d, 'si', 'Seulement si le joueur'),
      ]),
    ]);
  }

  function friendship(m) {
    return UI.details('Amitié et cadeaux', UI.section(m, 'amitie', 'Le joueur peut devenir son ami', () => ({ aime: [], adore: [] }), f => {
      f.coeur = f.coeur || [];
      const gifts = { placeholder: 'minecraft:cake ou #minecraft:flowers', addLabel: 'Ajouter un objet' };
      return [
        h('p', { class: 'muted' }, 'Le joueur lui parle (1 point par jour) ou lui offre un objet en s\'accroupissant et en cliquant (un cadeau par jour : 3 points s\'il l\'aime, 5 s\'il l\'adore).'),
        h('div', { class: 'grid2' },
          UI.field('Il aime', UI.lines(f, 'aime', gifts)),
          UI.field('Il adore', UI.lines(f, 'adore', gifts))),
        h('div', { class: 'grid2' },
          UI.field('Merci (une phrase au hasard)', UI.lines(f, 'merci', { addLabel: 'Ajouter une phrase' })),
          UI.field('Merci pour un cadeau adoré', UI.lines(f, 'merci_adore', { addLabel: 'Ajouter une phrase' }))),
        UI.field('Déjà reçu un cadeau aujourd\'hui', UI.lines(f, 'assez', { addLabel: 'Ajouter une phrase' })),
        h('div', { class: 'cond-title' }, 'Ce que donne un cœur (une seule fois par joueur)'),
        UI.cards(f.coeur, 'ce cœur', 'Ajouter un cœur', () => ({ niveau: f.coeur.length + 1 }), c => [
          UI.field('Au cœur n°', UI.number(c, 'niveau', { min: 1, max: 5, step: 1 })),
          UI.field('Ce qu\'il débloque, en quelques mots (Wiki, onglet Rencontres ; « ??? » avant)', UI.text(c, 'texte', { placeholder: 'Une demande personnelle' })),
          UI.field('Confidence : page dite une fois en atteignant ce cœur (id), puis son dialogue habituel', UI.text(c, 'page', { placeholder: 'confidence' })),
          UI.details(`Récompenses du cœur ${c.niveau ?? ''}`, UI.actions(c)),
        ]),
      ];
    }), !!m.amitie);
  }

  function ambush(m) {
    return UI.details('Interpelle les joueurs qui passent', UI.section(m, 'interpelle', 'Ce PNJ arrête les joueurs qui entrent dans son champ', () => ({ distance: 8 }), a => {
      const battle = a.action === 'combat';
      return [
        h('p', { class: 'muted' }, 'Comme les dresseurs des jeux : un signe apparaît, il vient vers le joueur, puis le dialogue s\'ouvre ou le combat commence. Rien ne se passe en créatif.'),
        UI.field('Ensuite', h('select', {
          onchange: e => { UI.set(a, 'action', e.target.value === 'combat' ? 'combat' : ''); UI.rerender(); },
        }, [['dialogue', 'son dialogue s\'ouvre'], ['combat', 'le combat commence']].map(([v, l]) => h('option', { value: v, selected: (v === 'combat') === battle }, l)))),
        h('div', { class: 'grid3' },
          UI.field('Distance (blocs)', UI.number(a, 'distance', { min: 1, max: 48, placeholder: '6' })),
          UI.field('Champ de vision (degrés)', UI.number(a, 'angle', { min: 0, max: 360, placeholder: '0 = la ligne devant lui' }), 'Dans la direction où il a été posé. Vide ou 0 = seulement la ligne droite devant lui ; 90 = en éventail ; 360 = tout autour.'),
          UI.field('Écart de hauteur (blocs)', UI.number(a, 'hauteur', { min: 1, max: 48, placeholder: '3' }))),
        UI.field('Largeur de la ligne (blocs)', UI.number(a, 'largeur', { min: 0.1, max: 16, step: 0.5, placeholder: '1' }), 'Seulement quand il regarde en ligne droite.'),
        h('div', { class: 'grid3' },
          UI.field('Combien de fois', UI.select(a, 'repetition', [['une_fois', battle ? 'jusqu\'à la victoire' : 'une seule fois'], ['jour', 'une fois par jour'], ['toujours', 'à chaque passage']], 'une_fois')),
          UI.field('Attente entre deux (secondes)', UI.number(a, 'delai_secondes', { min: 0, step: 1, placeholder: 'réglage commun' })),
          UI.field('Voit à travers les murs', UI.check(a, 'a_travers_murs', false))),
        battle ? [
          UI.field('Ce qu\'il dit avant (une boîte par phrase ; vide = combat tout de suite)', UI.lines(a, 'phrases', { placeholder: 'Nos regards se sont croisés ! (ou {replique:defi})', addLabel: 'Ajouter une phrase' })),
          UI.field('Dresseur à affronter', UI.text(a, 'dresseur', { placeholder: 'vide = ce PNJ, avec son équipe' })),
        ] : h('div', { class: 'grid2' },
          UI.field('Page de départ', UI.select(a, 'page', [['', '(les règles habituelles)'], ...pageIds().map(id => [id, 'page « ' + id + ' »'])], '')),
          UI.field('Échap peut le fermer', UI.check(a, 'fermable', false))),
        h('div', { class: 'grid2' },
          UI.field('Il marche jusqu\'au joueur', UI.check(a, 'approche', true)),
          UI.field('Regarde droit devant lui, sans suivre les joueurs', UI.check(a, 'regard_fixe', true)),
          UI.field('Scène jouée à la place du dialogue ou du combat', UI.text(a, 'scene', { placeholder: 'id de la scène (facultatif)' }))),
        h('div', { class: 'grid2' },
          UI.field('Signe au-dessus de sa tête', h('input', { type: 'text', value: a.signe ?? '!', placeholder: 'vide = aucun signe',
            oninput: e => { if (e.target.value === '!') delete a.signe; else a.signe = e.target.value; UI.changed(); } })),
          UI.field('Son', UI.text(a, 'son', { placeholder: 'vide = le son habituel ; aucun = silence' }))),
        UI.condition(a, 'si', 'Seulement si le joueur'),
      ];
    }), !!m.interpelle);
  }

  function encounter(m) {
    return UI.details('Petite rencontre dans la nature', UI.section(m, 'rencontre', 'Ce PNJ est de passage : il apparaît parfois près d\'un joueur', () => ({ poids: 10, appel: ['Hé ! Par ici !'] }), r => {
      return [
        h('p', { class: 'muted' }, 'Fichier à mettre dans pnj/rencontres/. Tout le monde le voit, le premier qui lui parle s\'en occupe. Une page ou un choix doit avoir l\'action « il s\'en va ».'),
        h('div', { class: 'grid2' },
          UI.field('Poids (chance d\'être tiré)', UI.number(r, 'poids', { min: 0, step: 1, placeholder: '10' })),
          UI.field('Reste (minutes)', UI.number(r, 'minutes', { min: 0, step: 1, placeholder: 'réglage commun' }))),
        h('div', { class: 'grid2' },
          UI.field('Biomes (vide = partout)', UI.lines(r, 'biomes', { placeholder: '#cobblemon:is_forest ou minecraft:plains', addLabel: 'Ajouter un biome' })),
          UI.field('Il appelle (bulles, une au hasard)', UI.lines(r, 'appel', { placeholder: 'Psst…', addLabel: 'Ajouter une phrase' }))),
        UI.condition(r, 'si', 'Seulement si le joueur'),
        h('div', { class: 'card' }, UI.section(r, 'epreuve', 'Il demande quelque chose à faire (épreuve)', () => ({ texte: '', defendre: 3, vague: { pokemon: [''] } }), e => [
          h('p', { class: 'muted' }, 'Elle commence avec l\'action « son épreuve commence ». Pendant l\'épreuve, le joueur a le tag rencontre_epreuve ; une fois réussie, rencontre_reussie : mets-les dans la « Page de départ » pour choisir ce qu\'il dit.'),
          UI.field('Texte (ce que le joueur doit faire)', UI.text(e, 'texte', { placeholder: 'Repousse 3 Pokémon sauvages.' })),
          Quetes.objective(e, false, null), Quetes.filters(e, false),
        ])),
      ];
    }), !!m.rencontre);
  }

  /** Toutes les actions du dialogue (pages, choix, ouverture, cœurs). */
  function allActions(m) {
    const out = [['Ouverture', m.au_debut || {}]];
    for (const p of m.page || []) {
      out.push([`Page « ${p.id} »`, p]);
      (p.choix || []).forEach((c, j) => out.push([`Page « ${p.id} », choix ${j + 1}`, c]));
    }
    for (const c of (m.amitie && m.amitie.coeur) || []) out.push([`Cœur ${c.niveau}`, c]);
    return out;
  }

  function checkNew(m, warn, err) {
    (m.page || []).forEach(p => {
      if (p.parle === '') err(`Page « ${p.id} » : nom du PNJ qui parle non indiqué.`);
      if (p.regarder && !/^[a-z0-9_]+$/.test(p.regarder) && !/^-?[\d.]+\s+-?[\d.]+\s+-?[\d.]+$/.test(p.regarder.trim())) err(`Page « ${p.id} » : « se tourne vers » : un PNJ, « x y z » ou « aucun ».`);
    });
    (m.journee || []).forEach((a, i) => {
      if (!a.heures) err(`Journée, moment ${i + 1} : heures manquantes (8-12).`);
      for (const x of UI.badHours(a.heures)) err(`Journée, moment ${i + 1} : « ${x} » doit s'écrire début-fin (ex. 8-18).`);
    });
    (m.discussion || []).forEach((d, i) => {
      if (!d.avec) err(`Discussion ${i + 1} : avec quel PNJ ?`);
      if (!(d.phrases || []).some(t => String(t).trim())) err(`Discussion ${i + 1} : aucune phrase.`);
    });
    if (m.amitie) {
      UI.checkItems([...(m.amitie.aime || []), ...(m.amitie.adore || [])].filter(x => String(x).trim()), 'Amitié', warn, true);
      for (const c of m.amitie.coeur || []) if (!(c.niveau >= 1)) err('Amitié : un cœur n\'a pas de numéro.');
    }
    const a = m.interpelle;
    if (a) {
      if (a.page && !(m.page || []).some(p => p.id === a.page)) err(`Interpelle : la page « ${a.page} » n'existe pas.`);
      if (a.action === 'combat' && !a.dresseur && !a.scene && !m.combat) err('Interpelle : pour un combat, il faut une équipe (« Dresseur de ligue ») ou un autre dresseur.');
      if (m.duo) warn('Interpelle : à mettre sur le PNJ principal du duo.');
    }
    const actions = allActions(m);
    const uses = k => actions.filter(([, x]) => x[k] === true);
    const r = m.rencontre;
    if (r) {
      if (!uses('partir').length) warn('Rencontre : aucune page ni choix n\'a l\'action « il s\'en va ».');
      if (r.epreuve) {
        Quetes.checkObjective(r.epreuve, 'Épreuve', warn, err);
        if (!r.epreuve.texte) warn('Épreuve : pas de texte.');
        if (!uses('epreuve').length) warn('Épreuve : aucune page ni choix ne la commence.');
      } else if (uses('epreuve').length) err('« Son épreuve commence » : ce PNJ n\'a pas d\'épreuve.');
    } else if (uses('partir').length || uses('epreuve').length) warn('« Il s\'en va » et « son épreuve commence » ne servent qu\'aux petites rencontres.');
    for (const [where, x] of actions) {
      UI.checkItems(x.donner, where + ', donner', warn);
      UI.checkItems(x.prendre, where + ', reprendre', warn, true);
      if (x.indice && !/^[a-z0-9_]+\.[a-z0-9_]+$/.test(x.indice)) err(`${where} : un indice s'écrit enquete.indice.`);
      if (x.amitie && !m.amitie) warn(`${where} : amitié gagnée, mais la section « Amitié et cadeaux » est absente.`);
    }
  }

  function choice(c, j, list) {
    return h('div', { class: 'card choice' },
      UI.field(`Choix ${j + 1}`, UI.text(c, 'texte', { keepEmpty: true })),
      UI.condition(c, 'si', 'Visible si'),
      next(c, 'puis', 'Puis', '(fin du dialogue)'),
      UI.details('Actions du choix', UI.actions(c)),
      h('div', { class: 'row-tools' },
        h('button', { class: 'icon', disabled: j === 0, onclick: () => UI.move(list, j, -1) }, '↑'),
        h('button', { class: 'icon danger', onclick: () => UI.remove(list, j, 'ce choix') }, '✕')));
  }

  /** Une page renommée : les « puis » et « debut » qui la visaient suivent. */
  function renameTargets(old, now) {
    if (!old || old === now) return;
    const fix = (obj, key) => {
      const v = obj[key];
      if (v === old) obj[key] = now;
      else if (Array.isArray(v)) v.forEach(b => { if (b.page === old) b.page = now; });
    };
    const m = App.model;
    fix(m, 'debut');
    for (const p of m.page || []) {
      fix(p, 'puis');
      for (const c of p.choix || []) fix(c, 'puis');
    }
  }

  function notes(m) {
    m.note = m.note || [];
    return UI.details('Notes du Wiki (onglet Rencontres)', [
      h('p', { class: 'muted' }, 'À la première personne, comme un carnet. Toutes les notes dont la condition est remplie s\'affichent, dans l\'ordre.'),
      m.note.map((n, i) => h('div', { class: 'card' },
        UI.field(`Note ${i + 1}`, UI.area(n, 'texte', { rows: 2 })),
        UI.condition(n, 'si', 'Visible si'),
        h('div', { class: 'row-tools' }, h('button', { class: 'icon danger', onclick: () => UI.remove(m.note, i, 'cette note') }, '✕')))),
      h('button', { class: 'small', onclick: () => { m.note.push({ texte: '' }); UI.rerender(); UI.changed(); } }, '+ Ajouter une note'),
    ]);
  }

  function combat(m) {
    const on = !!m.combat;
    return UI.details('Dresseur de ligue (combat)', [
      UI.field('Ce PNJ est un dresseur de ligue', h('input', {
        type: 'checkbox', checked: on,
        onchange: e => {
          if (e.target.checked) m.combat = { points: 100, format: 'simple', objets_utilisables: 2, pokemon: [] };
          else if (confirm('Retirer toute la section combat (équipe comprise) ?')) delete m.combat;
          else e.target.checked = true;
          UI.rerender();
          UI.changed();
        },
      })),
      on ? Combat.render(m.combat) : null,
    ], on);
  }

  // Les volumes et hauteurs de voix s'écrivent « 0.6, 0.8 » dans le formulaire, en listes dans le fichier.
  PNJ.beforeWrite = function (m) {
    const out = JSON.parse(JSON.stringify(m));
    if (Array.isArray(out.horaires)) {
      const hours = out.horaires.map(s => String(s).trim()).filter(Boolean);
      if (hours.length === 1) out.horaires = hours[0]; else if (!hours.length) delete out.horaires; else out.horaires = hours;
    }
    if (out.cri) {
      for (const k of ['volume', 'hauteur']) {
        const txt = out.cri[k + '_txt'];
        delete out.cri[k + '_txt'];
        if (txt !== undefined) {
          const nums = String(txt).split(',').map(s => Number(s.trim())).filter(n => !Number.isNaN(n));
          if (nums.length) out.cri[k] = nums; else delete out.cri[k];
        }
      }
    }
    return out;
  };
  PNJ.afterRead = function (m) {
    if (typeof m.horaires === 'string') m.horaires = [m.horaires];
    if (m.cri) {
      if (Array.isArray(m.cri.volume)) { m.cri.volume_txt = m.cri.volume.join(', '); delete m.cri.volume; }
      if (Array.isArray(m.cri.hauteur)) { m.cri.hauteur_txt = m.cri.hauteur.join(', '); delete m.cri.hauteur; }
    }
    return m;
  };
})();
