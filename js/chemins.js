// Éditeur des chemins en plus des ligues (ligues_chemins.json) : Team Rocket, Team Plasma… affichés sous les arènes
// d'une région, dans l'appli Ligue. Chaque chemin a ses cases, avec un aperçu du chemin.
(function () {
  const { h } = UI;

  const REGIONS = [['kanto', 'Kanto'], ['johto', 'Johto'], ['hoenn', 'Hoenn'], ['sinnoh', 'Sinnoh'], ['unys_bw1', 'Unys 1'], ['unys_bw2', 'Unys 2']];
  const TYPES = ['Normal', 'Feu', 'Eau', 'Plante', 'Électrik', 'Glace', 'Combat', 'Poison', 'Sol', 'Vol', 'Psy', 'Insecte', 'Roche',
    'Spectre', 'Dragon', 'Ténèbres', 'Acier', 'Fée'];
  const REVEAL = [['precedent', 'quand la case d\'avant est vaincue (la première est visible)'], ['toujours', 'toujours'],
    ['vaincu', 'seulement une fois vaincue']];

  const hex = c => /^#?[0-9a-f]{6}$/i.test(String(c || '')) ? '#' + String(c).replace('#', '') : '#C62828';

  /** Couleur du chemin : pastille + texte hexadécimal, écrite sans « # » (C62828). */
  function color(c, refresh) {
    const text = h('input', { type: 'text', value: c.couleur ?? '', placeholder: 'C62828' });
    const pick = h('input', { type: 'color', value: hex(c.couleur) });
    text.oninput = () => { UI.set(c, 'couleur', text.value.trim().replace('#', '').toUpperCase()); pick.value = hex(text.value.trim()); refresh(); };
    pick.oninput = () => { text.value = pick.value.slice(1).toUpperCase(); UI.set(c, 'couleur', text.value); refresh(); };
    return h('div', { class: 'color-row' }, pick, text);
  }

  /** Aperçu d'un chemin, comme dans l'appli : son titre, puis ses cases reliées. */
  function preview(c) {
    const col = hex(c.couleur);
    const row = h('div', { class: 'path-row' });
    (c.noeuds || []).forEach((n, i) => {
      if (i > 0) row.append(h('span', { class: 'path-link', style: `background:${col}` }));
      row.append(h('div', { class: 'path-node' },
        h('div', { class: 'path-frame', style: `border-color:${col}` }, n.revele === 'toujours' ? '◉' : n.revele === 'vaincu' ? '?' : (i + 1)),
        h('b', {}, n.nom || '???'),
        n.type ? h('small', {}, n.type) : null,
        n.detail ? h('small', { class: 'muted' }, n.detail) : null));
    });
    if (!(c.noeuds || []).length) row.append(h('span', { class: 'muted' }, '(aucune case)'));
    return h('div', { class: 'path-preview' }, h('div', { class: 'path-title', style: `color:${col}` }, c.titre || '(sans titre)'), row);
  }

  /** Ce qui marque la case comme vaincue : un dresseur RCT battu, ou un tag de joueur. */
  /** Choix fait dans le menu, gardé même tant que le champ est vide. */
  const MODE = new WeakMap();

  function victory(n) {
    const by = MODE.get(n) || (n.dresseur ? 'dresseur' : 'tag');
    const input = h('input', {
      type: 'text', value: n[by] ?? '', placeholder: by === 'dresseur' ? 'identifiant RCT (team_rocket_grunt_1…)' : 'nom_du_tag',
      oninput: e => { UI.set(n, by, e.target.value.trim()); },
    });
    const select = h('select', {
      onchange: e => {
        const value = input.value.trim();
        MODE.set(n, e.target.value);
        delete n.dresseur;
        delete n.tag;
        if (value) n[e.target.value] = value;
        UI.rerender();
        UI.changed();
      },
    }, h('option', { value: 'dresseur', selected: by === 'dresseur' }, 'Dresseur RCT battu'), h('option', { value: 'tag', selected: by === 'tag' }, 'Tag de joueur'));
    return h('div', { class: 'grid2' }, UI.field('Vaincue quand…', select,
      'Dresseur : battu avec la commande de combat de ligue (sans récompense). Tag : posé par une quête, un dialogue…'), UI.field(by === 'dresseur' ? 'Dresseur' : 'Tag', input));
  }

  function node(c, n, i, refresh) {
    return h('div', { class: 'card' },
      h('div', { class: 'cond-title' }, `Case ${i + 1}${n.nom ? ' — ' + n.nom : ''}`),
      h('div', { class: 'grid3' },
        UI.field('Nom', h('input', { type: 'text', value: n.nom ?? '', oninput: e => { UI.set(n, 'nom', e.target.value); refresh(); } })),
        UI.field('Type', h('select', { onchange: e => { UI.set(n, 'type', e.target.value); refresh(); } },
          h('option', { value: '' }, '(aucun)'), TYPES.map(t => h('option', { value: t, selected: n.type === t }, t)))),
        UI.field('Sous-titre (rang, lieu…)', h('input', { type: 'text', value: n.detail ?? '', oninput: e => { UI.set(n, 'detail', e.target.value); refresh(); } }))),
      UI.field('Image (texture du pack de ressources)', UI.text(n, 'sprite', { placeholder: 'columbina:textures/quests/kanto/teams/sbire.png' }),
        'Une bande verticale de plusieurs images est animée.'),
      victory(n),
      UI.field('Se révèle', UI.select(n, 'revele', REVEAL, 'precedent')),
      h('div', { class: 'row-tools' },
        h('button', { class: 'icon', title: 'Monter', onclick: () => UI.move(c.noeuds, i, -1) }, '▲'),
        h('button', { class: 'icon', title: 'Descendre', onclick: () => UI.move(c.noeuds, i, 1) }, '▼'),
        h('button', { class: 'icon danger', title: 'Supprimer', onclick: () => UI.remove(c.noeuds, i, 'cette case') }, '✕')));
  }

  function path(m, c, i) {
    c.noeuds = c.noeuds || [];
    const box = h('div', {});
    const refresh = () => box.replaceChildren(preview(c));
    refresh();
    const regionName = (REGIONS.find(([k]) => k === c.region) || [])[1] || c.region || '?';
    return UI.details(`${c.titre || 'Chemin sans titre'} (${regionName}, ${c.noeuds.length} case${c.noeuds.length > 1 ? 's' : ''})`, [
      box,
      h('div', { class: 'grid3' },
        UI.field('Titre', h('input', { type: 'text', value: c.titre ?? '', oninput: e => { UI.set(c, 'titre', e.target.value); refresh(); } })),
        UI.field('Région', h('select', { onchange: e => { UI.set(c, 'region', e.target.value); } },
          REGIONS.map(([k, l]) => h('option', { value: k, selected: c.region === k }, l)),
          c.region && !REGIONS.some(([k]) => k === c.region) ? h('option', { value: c.region, selected: true }, c.region) : null)),
        UI.field('Couleur', color(c, refresh))),
      c.noeuds.map((n, j) => node(c, n, j, refresh)),
      h('div', { class: 'row-tools' },
        h('button', { class: 'small', onclick: () => { c.noeuds.push({ nom: 'Nouvelle case', tag: '', revele: 'precedent' }); UI.rerender(); UI.changed(); } }, '+ Ajouter une case'),
        h('span', { style: 'flex:1' }),
        h('button', { class: 'icon', title: 'Monter', onclick: () => UI.move(m.chemins, i, -1) }, '▲'),
        h('button', { class: 'icon', title: 'Descendre', onclick: () => UI.move(m.chemins, i, 1) }, '▼'),
        h('button', { class: 'icon danger', title: 'Supprimer', onclick: () => UI.remove(m.chemins, i, 'ce chemin') }, '✕ Chemin')),
    ], i === 0);
  }

  const Chemins = {
    kind: 'chemins', label: 'Chemins des ligues (Teams…)', group: 'Combats', format: 'json', defaultId: 'ligues_chemins',
    folder: 'config/columbina/ligues_chemins.json (relu par /columbina ligue recharger)',
    recognize: m => Array.isArray(m.chemins),
    blank: () => ({ chemins: [{ region: 'kanto', titre: 'Team Rocket', couleur: 'C62828', noeuds: [{ nom: 'Sbire Rocket', type: 'Poison', tag: 'rocket_1', revele: 'precedent' }] }] }),
    render(m) {
      m.chemins = m.chemins || [];
      return [
        h('p', { class: 'muted' }, 'Des chemins en plus, affichés sous les arènes d\'une région dans l\'appli Ligue (Team Rocket, Team Plasma…). Un clic sur une case en jeu ouvre sa fiche. Le fichier contient tous les chemins de toutes les régions.'),
        m.chemins.map((c, i) => path(m, c, i)),
        h('button', { class: 'small', onclick: () => { m.chemins.push({ region: 'kanto', titre: 'Nouveau chemin', couleur: 'C62828', noeuds: [] }); UI.rerender(); UI.changed(); } }, '+ Ajouter un chemin'),
      ];
    },
    check(m) {
      const out = [], warn = t => out.push({ level: 'warn', text: t }), err = t => out.push({ level: 'error', text: t });
      (m.chemins || []).forEach((c, i) => {
        const w = `Chemin ${i + 1}${c.titre ? ' « ' + c.titre + ' »' : ''}`;
        if (!c.region) err(`${w} : pas de région.`);
        else if (!REGIONS.some(([k]) => k === c.region)) warn(`${w} : région « ${c.region} » inconnue (kanto, johto, hoenn, sinnoh, unys_bw1, unys_bw2).`);
        if (!c.titre) warn(`${w} : pas de titre.`);
        if (c.couleur && !/^#?[0-9a-f]{6}$/i.test(c.couleur)) err(`${w} : couleur en hexadécimal sur 6 caractères (C62828).`);
        if (!(c.noeuds || []).length) warn(`${w} : aucune case.`);
        (c.noeuds || []).forEach((n, j) => {
          const where = `${w}, case ${j + 1}`;
          if (!n.nom) warn(`${where} : pas de nom.`);
          if (!n.dresseur && !n.tag) err(`${where} : ni dresseur ni tag : elle ne pourra jamais être vaincue.`);
          if (n.tag && !/^[A-Za-z0-9_.+-]+$/.test(n.tag)) err(`${where} : un tag n'a ni espace ni accent.`);
          if (n.type && !TYPES.includes(n.type)) warn(`${where} : type « ${n.type} » inconnu.`);
          if (n.revele && !REVEAL.some(([k]) => k === n.revele)) err(`${where} : « revele » vaut precedent, toujours ou vaincu.`);
        });
      });
      return out;
    },
  };

  window.Editors = window.Editors || {};
  window.Editors.chemins = Chemins;
})();
