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
      if (!pages.length) err('Aucune page de dialogue.');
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
      UI.field('Nom visible au-dessus de la tête', UI.check(m, 'nom_visible', true)),
      UI.field('Présentation (Wiki, à la première personne : carnet du joueur)', UI.area(m, 'presentation', { rows: 2 })),
    ], true);
  }

  function appearance(m) {
    const species = () => (m.apparence || '').startsWith('cobblemon:') ? m.apparence.slice('cobblemon:'.length) : '';
    return UI.details('Apparence et voix', [
      UI.field('Apparence', UI.text(m, 'apparence', { placeholder: 'columbina:<id> (skin du pack) ou cobblemon:<espèce>' }),
        'Vide = columbina:<nom du fichier>. Pour un Pokémon : choisir l\'espèce ci-dessous.'),
      UI.field('… ou un Pokémon', UI.auto('especes', species(), v => { if (v) m.apparence = 'cobblemon:' + v; else if (species()) delete m.apparence; UI.rerender(); })),
      UI.field('Aspects du modèle', UI.lines(m, 'aspects', { placeholder: 'shiny, alolan…' })),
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
        UI.field('Qui parle', UI.select(p, 'parle', [['pnj', 'le PNJ'], ['joueur', 'le joueur']], 'pnj'))),
      UI.field('Musique à partir de cette page', UI.auto([{ id: 'aucune', nom: 'Arrêter la musique' }, ...((window.LISTES && window.LISTES.musiques) || [])],
        p.musique, v => UI.set(p, 'musique', v), { placeholder: 'vide = on garde celle qui joue' })),
      UI.field('Texte (une boîte par ligne ; {joueur} = pseudo, {compteur:nom} = valeur d\x27un compteur)', UI.lines(p, 'texte', { multiline: true, addLabel: 'Ajouter une ligne' })),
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
