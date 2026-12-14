// Éditeur des enquêtes (enquetes/<id>.toml) : indices, déductions (deux indices qui vont ensemble), suspects et coupable.
(function () {
  const { h } = UI;
  const ID = /^[a-z0-9_]+$/;

  /** Identifiant d'un indice ou d'un suspect ; les déductions et le coupable qui le visaient suivent. */
  function idField(o, onRename) {
    return UI.field('Identifiant', h('input', {
      type: 'text', value: o.id ?? '',
      onchange: e => {
        const old = o.id;
        o.id = e.target.value.trim();
        if (onRename) onRename(old, o.id);
        UI.rerender();
        UI.changed();
      },
    }));
  }

  const Enquete = {
    kind: 'enquete', label: 'Enquête', group: 'Quêtes',
    folder: 'config/columbina/enquetes/ (le nom du fichier est l\'identifiant de l\'enquête)',
    blank: () => ({
      titre: 'Nouvelle enquête', description: '', conclusion: '', coupable: 'suspect1',
      indice: [{ id: 'indice1', titre: '', texte: '' }, { id: 'indice2', titre: '', texte: '' }],
      deduction: [{ id: 'deduction1', indices: ['indice1', 'indice2'], texte: '' }],
      suspect: [{ id: 'suspect1', nom: '', texte: '' }, { id: 'suspect2', nom: '', texte: '', erreur: '' }],
    }),
    render(m) {
      m.indice = m.indice || [];
      m.deduction = m.deduction || [];
      m.suspect = m.suspect || [];
      const clues = m.indice.map(c => [c.id, c.titre ? `${c.titre} (${c.id})` : c.id]);
      const clueSelect = (d, k) => h('select', { onchange: e => { d.indices[k] = e.target.value; UI.changed(); } },
        [['', '(choisir)'], ...clues].map(([v, l]) => h('option', { value: v, selected: v === (d.indices[k] ?? '') }, l)));
      return [
        h('p', { class: 'muted' }, 'Le joueur trouve des indices, relie dans son carnet ceux qui vont ensemble, puis accuse un suspect. Une erreur ne coûte rien.'),
        UI.details('Présentation', [
          UI.field('Titre', UI.text(m, 'titre')),
          UI.field('Description (au début)', UI.area(m, 'description', { rows: 3 })),
          UI.field('Conclusion (une fois résolue)', UI.area(m, 'conclusion', { rows: 3 })),
          h('div', { class: 'grid2' },
            UI.field('Carnet', UI.select(m, 'partage', [['personnel', 'chacun le sien'], ['equipe', 'commun à l\'équipe']], 'personnel')),
            UI.field('Coupable', UI.select(m, 'coupable', [['', '(choisir)'], ...m.suspect.map(s => [s.id, s.nom || s.id])], ''))),
          UI.condition(m, 'si', 'S\'ouvre seulement si le joueur'),
        ], true),
        UI.details(`Indices (${m.indice.length})`, [
          h('p', { class: 'muted' }, 'Donnés par un dialogue (action « Noter un indice »), une action de terrain ou une commande. Un indice qui ne sert à aucune déduction est une fausse piste.'),
          UI.cards(m.indice, 'cet indice', 'Ajouter un indice', () => ({ id: UI.freeId(m.indice, 'indice'), titre: '', texte: '' }), c => [
            h('div', { class: 'grid2' },
              idField(c, (old, now) => { for (const d of m.deduction) d.indices = (d.indices || []).map(x => x === old ? now : x); }),
              UI.field('Titre', UI.text(c, 'titre', { placeholder: 'Une odeur de savon' }))),
            UI.field('Texte', UI.area(c, 'texte', { rows: 2 })),
            h('p', { class: 'help' }, `À écrire dans l'action d'un dialogue : ${App.id || 'enquete'}.${c.id || '?'}`),
          ]),
        ], true),
        UI.details(`Déductions (${m.deduction.length})`, [
          h('p', { class: 'muted' }, 'Deux indices que le joueur doit relier. On peut accuser quand elles sont toutes faites (ou tous les indices trouvés, s\'il n\'y en a pas).'),
          UI.cards(m.deduction, 'cette déduction', 'Ajouter une déduction', () => ({ id: UI.freeId(m.deduction, 'deduction'), indices: ['', ''], texte: '' }), d => {
            d.indices = d.indices || ['', ''];
            return [
              h('div', { class: 'grid3' }, idField(d), UI.field('Indice', clueSelect(d, 0)), UI.field('va avec', clueSelect(d, 1))),
              UI.field('Ce que le joueur comprend', UI.area(d, 'texte', { rows: 2 })),
            ];
          }),
        ], true),
        UI.details(`Suspects (${m.suspect.length})`, [
          UI.cards(m.suspect, 'ce suspect', 'Ajouter un suspect', () => ({ id: UI.freeId(m.suspect, 'suspect'), nom: '', texte: '', erreur: '' }), s => [
            h('div', { class: 'grid2' },
              idField(s, (old, now) => { if (m.coupable === old) m.coupable = now; }),
              UI.field('Nom', UI.text(s, 'nom'))),
            UI.field('Texte', UI.area(s, 'texte', { rows: 2 })),
            UI.field('Dit quand on l\'accuse à tort (inutile pour le coupable)', UI.area(s, 'erreur', { rows: 2 })),
          ]),
        ], true),
        UI.details('Récompenses de celui qui trouve', UI.actions(m.fin = m.fin || {})),
      ];
    },
    check(m, id) {
      const out = [], warn = t => out.push({ level: 'warn', text: t }), err = t => out.push({ level: 'error', text: t });
      if (!ID.test(id)) err('Nom du fichier : minuscules, chiffres et _ seulement.');
      if (!m.titre) warn('Pas de titre.');
      if (!m.conclusion) warn('Pas de conclusion.');
      const ids = (list, what) => {
        const seen = new Set();
        (list || []).forEach((x, i) => {
          if (!ID.test(x.id || '')) err(`${what} ${i + 1} : identifiant en minuscules, chiffres et _.`);
          else if (seen.has(x.id)) err(`${what} « ${x.id} » en double.`);
          seen.add(x.id);
        });
        return seen;
      };
      const clues = ids(m.indice, 'Indice'), suspects = ids(m.suspect, 'Suspect');
      ids(m.deduction, 'Déduction');
      if (!clues.size) err('Aucun indice.');
      for (const c of m.indice || []) if (!c.titre) warn(`Indice « ${c.id} » : pas de titre.`);
      for (const d of m.deduction || []) {
        const two = d.indices || [];
        if (two.length !== 2 || two[0] === two[1] || !two.every(x => clues.has(x))) err(`Déduction « ${d.id} » : il faut deux indices différents de cette enquête.`);
      }
      if (!m.coupable || !suspects.has(m.coupable)) err('Le coupable n\'est pas un des suspects.');
      for (const s of m.suspect || []) if (s.id !== m.coupable && !s.erreur) warn(`Suspect « ${s.nom || s.id} » : rien n'est dit quand on l'accuse à tort.`);
      UI.checkItems((m.fin || {}).donner, 'Récompenses', warn);
      return out;
    },
  };

  window.Editors = window.Editors || {};
  window.Editors.enquete = Enquete;
})();
