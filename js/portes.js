// Éditeur des portes personnelles (portes.toml) : une autre façon d'ouvrir une porte, son message et son son.
(function () {
  const { h } = UI;
  const ID = /^[a-z0-9_]+$/;

  const Portes = {
    kind: 'portes', label: 'Portes personnelles', group: 'Quêtes',
    folder: 'config/columbina/ (fichier portes.toml)',
    defaultId: 'portes',
    blank: () => ({ porte: [{ id: 'ma_porte', message: 'La porte est verrouillée.', son: 'minecraft:block.iron_door.open' }] }),
    render(m) {
      m.porte = m.porte || [];
      return [
        h('p', { class: 'muted' }, 'Une porte personnelle est un mur qui s\'ouvre joueur par joueur : celui qui l\'a ouverte passe, les autres voient toujours le mur. '
          + 'Elle s\'ouvre pour un joueur qui a le tag « porte.<identifiant> » (donné par un dialogue, une quête…). Ce fichier est facultatif : il ajoute une condition qui ouvre aussi la porte, un message et un son.'),
        UI.details(`Portes (${m.porte.length})`, [
          UI.cards(m.porte, 'cette porte', 'Ajouter une porte', () => ({ id: UI.freeId(m.porte, 'porte_') }), p => [
            h('div', { class: 'grid2' },
              UI.field('Identifiant', UI.text(p, 'id', { placeholder: 'auguste_1' }), 'Celui donné à la pose : /columbina decor door give <identifiant>'),
              UI.field('Son à l\'ouverture', UI.text(p, 'son', { placeholder: 'minecraft:block.iron_door.open' }))),
            UI.field('Message quand on clique sur la porte fermée', UI.text(p, 'message')),
            UI.condition(p, 'si', 'S\'ouvre aussi si le joueur'),
            h('p', { class: 'help' }, `Tag qui l'ouvre, à donner dans un dialogue : porte.${p.id || '?'}`),
          ]),
        ], true),
      ];
    },
    check(m, id) {
      const out = [], warn = t => out.push({ level: 'warn', text: t }), err = t => out.push({ level: 'error', text: t });
      if (id !== 'portes') warn('Le serveur ne lit que le fichier « portes.toml ».');
      const seen = new Set();
      (m.porte || []).forEach((p, i) => {
        if (!ID.test(p.id || '')) err(`Porte ${i + 1} : identifiant en minuscules, chiffres et _.`);
        else if (seen.has(p.id)) err(`Porte « ${p.id} » en double.`);
        seen.add(p.id);
        if (p.son && !/^[a-z0-9_.-]+:[a-z0-9_./-]+$/.test(p.son)) warn(`Porte « ${p.id} » : son mal écrit (mod:nom).`);
      });
      if (!(m.porte || []).length) warn('Aucune porte.');
      return out;
    },
  };

  window.Editors = window.Editors || {};
  window.Editors.portes = Portes;
})();
