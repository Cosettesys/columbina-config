// Éditeur du passe de combat (passe.toml) : saison, XP, sources d'XP et paliers.
(function () {
  const { h } = UI;
  const ID = /^[a-z0-9_]+$/;
  const BONUS = [['quotidienne', 'Quête quotidienne'], ['hebdo', 'Quête hebdomadaire'], ['defi', 'Palier de défi'], ['aventure', 'Aventure terminée'], ['evenement', 'Participation à un événement']];

  const Passe = {
    kind: 'passe', label: 'Passe de combat', group: 'Gacha', defaultId: 'passe',
    folder: 'config/columbina/passe.toml',
    blank: () => ({
      saison: 'saison_1', nom: 'Saison 1', xp_par_palier: 100,
      source: [{ id: 'captures_jour', xp: 30, objectif: { type: 'capturer', quantite: 10 } }],
      palier: [{ objets: ['cobblemon:rare_candy|2'] }],
    }),
    render(m) {
      m.source = m.source || [];
      m.palier = m.palier || [];
      const bonus = m.xp_bonus = m.xp_bonus || {};
      return [
        UI.details('Saison', [
          h('div', { class: 'grid3' },
            UI.field('Actif', UI.check(m, 'actif', true)),
            UI.field('Nom affiché', UI.text(m, 'nom', { placeholder: 'Saison 1' })),
            UI.field('Identifiant de la saison', UI.text(m, 'saison', { placeholder: 'saison_1' }), 'En changer remet l\'XP de tout le monde à zéro ; les cosmétiques gagnés restent.')),
          h('div', { class: 'grid3' },
            UI.field('Début (vide = toujours)', UI.text(m, 'debut', { placeholder: '2026-12-20' })),
            UI.field('Fin (vide = toujours)', UI.text(m, 'fin', { placeholder: '2027-01-20' })),
            UI.field('XP pour passer un palier', UI.number(m, 'xp_par_palier', { min: 1, step: 1, placeholder: '100' }))),
        ], true),
        UI.details('XP en bonus', h('div', { class: 'grid3' }, BONUS.map(([k, l]) => UI.field(l, UI.number(bonus, k, { min: 0, step: 1, placeholder: '0' }))))),
        UI.details(`Sources d'XP (${m.source.length})`, [
          h('p', { class: 'muted' }, 'Des objectifs renouvelés chaque jour ou chaque semaine, dont le joueur récupère l\'XP dans le journal.'),
          m.source.map((s, i) => source(s, i, m.source)),
          h('button', {
            onclick: () => {
              m.source.push({ id: UI.freeId(m.source, 'source'), xp: 20, objectif_: { capturer: 5 } });
              UI.rerender();
              UI.changed();
            },
          }, '+ Ajouter une source'),
        ], true),
        UI.details(`Paliers (${m.palier.length})`, [
          h('p', { class: 'muted' }, 'Donnés dès qu\'ils sont atteints, dans l\'ordre.'),
          m.palier.map((p, i) => UI.details(`Palier ${i + 1}${p.nom || p.cosmetique ? ' · ' + (p.nom || p.cosmetique) : ''}`, [
            h('div', { class: 'grid3' },
              UI.field('Cosmétique (type:id)', UI.text(p, 'cosmetique', { placeholder: 'trainee:petales' })),
              UI.field('Nom affiché', UI.text(p, 'nom', { placeholder: 'vide = automatique' })),
              UI.field('Icône', UI.autoField('objets', p, 'icone', { placeholder: 'vide = le premier objet' }))),
            UI.field('Objets', UI.items(p, 'objets')),
            UI.field('Commandes (serveur ; {joueur} = pseudo)', UI.lines(p, 'commandes')),
            h('div', { class: 'row-tools' },
              h('button', { class: 'small', disabled: i === 0, onclick: () => UI.move(m.palier, i, -1) }, '↑ Monter'),
              h('button', { class: 'small danger', onclick: () => UI.remove(m.palier, i, `le palier ${i + 1}`) }, 'Supprimer')),
          ], false, 'mon')),
          h('button', { onclick: () => { m.palier.push({ objets: [''] }); UI.rerender(); UI.changed(); } }, '+ Ajouter un palier'),
        ], true),
      ];
    },
    check(m, id) {
      const out = [], warn = t => out.push({ level: 'warn', text: t }), err = t => out.push({ level: 'error', text: t });
      const date = d => !d || (/^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)));
      if (!date(m.debut)) err('Début : une date s\'écrit AAAA-MM-JJ.');
      if (!date(m.fin)) err('Fin : une date s\'écrit AAAA-MM-JJ.');
      if (m.debut && m.fin && m.debut > m.fin) err('La fin est avant le début.');
      const seen = new Set();
      (m.source || []).forEach((s, i) => {
        const w = `Source « ${s.id || i + 1} »`;
        if (!ID.test(s.id || '')) err(`${w} : identifiant en minuscules, chiffres et _.`);
        else if (seen.has(s.id)) err(`${w} en double.`);
        seen.add(s.id);
        if (!(s.xp > 0)) warn(`${w} : ne donne pas d'XP.`);
        Quetes.checkObjective(s.objectif_ || {}, w, warn, err);
      });
      if (!(m.palier || []).length) err('Aucun palier.');
      (m.palier || []).forEach((p, i) => {
        const w = `Palier ${i + 1}`;
        if (!p.cosmetique && !(p.objets || []).length && !(p.commandes || []).length) err(`${w} : vide.`);
        if (p.cosmetique && !/^(trainee|aura|capture|teleport|tenue|cadre|grade|intro):[a-z0-9_]+$/.test(p.cosmetique)) err(`${w} : un cosmétique s'écrit type:id (trainee, aura, capture, teleport, tenue, cadre, grade ou intro).`);
        UI.checkItems(p.objets, w, warn);
      });
      if (id !== 'passe') warn('Le fichier doit s\'appeler passe.toml.');
      return out;
    },
    // Dans le fichier, l'objectif est { type, quantite, distinct, filtres } ; dans le formulaire, comme dans une aventure (capturer = 10)
    afterRead(m) {
      for (const s of m.source || []) {
        if (s.objectif_) continue; // brouillon repris
        const { type, quantite, distinct, filtres } = s.objectif || {};
        const { id, ...others } = filtres || {};
        const o = s.objectif_ = { ...others };
        if (type === 'temple') o.temple = others.temple || quantite || 1;
        else if (type) o[type] = id ?? quantite ?? (type === 'manuel' ? true : 1);
        if (distinct) o.especes_differentes = true;
        if (quantite !== undefined && type && o[type] !== quantite) s.quantite_ = quantite;
        delete s.objectif;
      }
      return m;
    },
    beforeWrite(m) {
      const out = JSON.parse(JSON.stringify(m));
      for (const s of out.source || []) {
        const { especes_differentes, ...filtres } = s.objectif_ || {};
        const type = Quetes.actionOf(filtres), value = filtres[type];
        delete filtres[type];
        const objectif = {};
        if (type) objectif.type = type;
        if (typeof value === 'number') objectif.quantite = value;
        else if (s.quantite_ !== undefined) objectif.quantite = s.quantite_;
        if (especes_differentes) objectif.distinct = true;
        if (typeof value === 'string' && value) filtres[type === 'temple' ? 'temple' : 'id'] = value;
        if (Object.keys(filtres).length) objectif.filtres = filtres;
        s.objectif = objectif;
        delete s.objectif_;
        delete s.quantite_;
      }
      return out;
    },
  };

  function source(s, i, list) {
    const o = s.objectif_ = s.objectif_ || {};
    return UI.details(`${s.titre || s.id || '?'} · ${s.xp ?? 0} XP${s.periode === 'semaine' ? ' · semaine' : ''}`, [
      h('div', { class: 'grid2' },
        UI.field('Identifiant', UI.text(s, 'id')),
        UI.field('Titre (vide = écrit tout seul)', UI.text(s, 'titre'))),
      h('div', { class: 'grid2' },
        UI.field('XP', UI.number(s, 'xp', { min: 0, step: 1 })),
        UI.field('Se renouvelle', UI.select(s, 'periode', [['jour', 'chaque jour'], ['semaine', 'chaque semaine']], 'jour'))),
      h('div', { class: 'card' }, Quetes.objective(o, false, null, true), Quetes.filters(o, false)),
      h('div', { class: 'row-tools' },
        h('button', { class: 'small', disabled: i === 0, onclick: () => UI.move(list, i, -1) }, '↑ Monter'),
        h('button', { class: 'small danger', onclick: () => UI.remove(list, i, `la source « ${s.id} »`) }, 'Supprimer')),
    ], false, 'page');
  }

  window.Editors = window.Editors || {};
  window.Editors.passe = Passe;
})();
