// Éditeurs du gacha : une machine de tirage (gacha/<id>.toml, avec l'aperçu de sa roue) et les capsules (capsules.toml).
(function () {
  const { h } = UI;
  const SVG = 'http://www.w3.org/2000/svg';

  const hexOk = c => /^#[0-9a-f]{6}$/i.test(c || '');

  /** Couleur : pastille + texte #RRGGBB. */
  function color(obj, key, def) {
    const text = h('input', { type: 'text', value: obj[key] ?? '', placeholder: def });
    const pick = h('input', { type: 'color', value: hexOk(obj[key]) ? obj[key] : def });
    text.oninput = () => { UI.set(obj, key, text.value.trim()); if (hexOk(text.value.trim())) pick.value = text.value.trim(); };
    pick.oninput = () => { text.value = pick.value.toUpperCase(); UI.set(obj, key, text.value); };
    return h('div', { class: 'color-row' }, pick, text);
  }

  /** « objet|quantité » éditable en deux champs (objet avec autocomplétion). */
  function priceLine(list, i) {
    const [id, n] = String(list[i] || '').split('|');
    const cur = { id: (id || '').trim(), n: Number((n || '1').trim()) || 1 };
    const write = () => { list[i] = cur.n > 1 ? `${cur.id}|${cur.n}` : cur.id; UI.changed(); };
    return h('div', { class: 'line' },
      UI.auto('objets', cur.id, v => { cur.id = v; write(); }, { placeholder: 'columbina:ticket_tirage' }),
      h('input', { type: 'number', class: 'num', min: 1, value: cur.n, oninput: e => { cur.n = Math.max(1, Number(e.target.value || 1)); write(); } }),
      h('button', { class: 'icon danger', onclick: () => { list.splice(i, 1); UI.rerender(); UI.changed(); } }, '✕'));
  }

  // ---------- Aperçu de la roue ----------

  let wheelBox = null;

  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    const c = x => Math.round(((n >> x) & 255) * f).toString(16).padStart(2, '0');
    return '#' + c(16) + c(8) + c(0);
  }

  /** La roue telle qu'au repos dans le jeu : une part par lot, proportionnelle au poids, couleur de la rareté. */
  function drawWheel(m) {
    if (!wheelBox) return;
    const lots = (m.lot || []).filter(l => Number(l.poids ?? 1) > 0);
    const total = lots.reduce((s, l) => s + Number(l.poids ?? 1), 0);
    const rarities = new Map((m.rarete || []).map(r => [r.id, r]));
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('viewBox', '-110 -120 220 230');
    svg.setAttribute('class', 'wheel-svg');
    const el = (tag, attrs) => {
      const e = document.createElementNS(SVG, tag);
      for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
      svg.append(e);
      return e;
    };
    el('circle', { cx: 0, cy: 0, r: 104, fill: '#D9A93A' });
    const legend = h('table', { class: 'wheel-legend' });
    if (total > 0) {
      // Comme dans le jeu : départ à droite, sens trigonométrique (vers le haut), pointeur en haut
      let from = 0;
      lots.forEach((l, i) => {
        const span = Number(l.poids ?? 1) / total * 360;
        const r = rarities.get(l.rarete);
        const base = r && hexOk(r.couleur) ? r.couleur : '#AAAAAA';
        const fill = i % 2 ? shade(base, 0.82) : base;
        const a0 = from * Math.PI / 180, a1 = (from + span) * Math.PI / 180;
        const p = (a, rad) => `${(Math.cos(a) * rad).toFixed(2)} ${(-Math.sin(a) * rad).toFixed(2)}`;
        if (span >= 359.99) el('circle', { cx: 0, cy: 0, r: 100, fill });
        else el('path', { d: `M0 0 L${p(a0, 100)} A100 100 0 ${span > 180 ? 1 : 0} 0 ${p(a1, 100)} Z`, fill, stroke: '#2A1C0C', 'stroke-width': 1 });
        if (span >= 9) {
          const mid = (from + span / 2) * Math.PI / 180;
          const t = el('text', { x: (Math.cos(mid) * 64).toFixed(1), y: (-Math.sin(mid) * 64 + 3).toFixed(1), 'text-anchor': 'middle', class: 'wheel-num' });
          t.textContent = String(i + 1);
        }
        legend.append(h('tr', {},
          h('td', {}, h('span', { class: 'swatch', style: `background:${fill}` })),
          h('td', {}, String(i + 1)),
          h('td', {}, l.nom || l.objet || l.pokemon || l.icone || l.id || '?'),
          h('td', { class: 'muted' }, r ? r.nom || r.id : (l.rarete || '?')),
          h('td', { class: 'num-cell' }, (Number(l.poids ?? 1) / total * 100).toFixed(1).replace('.0', '') + ' %')));
        from += span;
      });
    }
    el('circle', { cx: 0, cy: 0, r: 14, fill: '#D9A93A' });
    el('circle', { cx: 0, cy: 0, r: 8, fill: '#6B4A12' });
    el('path', { d: 'M0 -90 L-11 -118 L11 -118 Z', fill: '#E8463A', stroke: '#6B4A12', 'stroke-width': 2 });
    wheelBox.replaceChildren(h('div', { class: 'wheel-wrap' }, svg, legend),
      h('p', { class: 'help' }, 'Roue au repos (tous les lots). Dans le jeu, chaque joueur ne voit que les lots dont la condition est remplie : les chances se recalculent sans les autres.'));
  }

  // ---------- Machine ----------

  function general(m) {
    m.limite = m.limite || {};
    m.garantie = m.garantie || {};
    m.prix = Array.isArray(m.prix) ? m.prix : (m.prix ? [m.prix] : []);
    return UI.details('Machine', [
      h('div', { class: 'grid2' },
        UI.field('Nom', UI.text(m, 'nom')),
        UI.field('Couleur', color(m, 'couleur', '#E0B040'))),
      UI.field('Description', UI.text(m, 'description')),
      UI.field('Prix d\'un tirage (tous demandés)', h('div', { class: 'lines' },
        m.prix.map((_, i) => priceLine(m.prix, i)),
        h('button', { class: 'small', onclick: () => { m.prix.push('columbina:ticket_tirage'); UI.rerender(); UI.changed(); } }, '+ Ajouter un prix'))),
      UI.field('Durée d\'un tour de roue (secondes)', UI.number(m, 'duree_roue', { placeholder: '6', min: 1, step: 0.5 })),
      h('div', { class: 'grid2' },
        UI.field('Tirages permis par joueur (0 = sans limite)', UI.number(m.limite, 'tirages', { placeholder: '0', min: 0 })),
        UI.field('… par', UI.select(m.limite, 'periode', [['jour', 'jour'], ['semaine', 'semaine'], ['total', 'en tout']], 'jour'))),
      h('div', { class: 'grid2' },
        UI.field('Garantie : au plus tard au tirage n° (0 = aucune)', UI.number(m.garantie, 'tirages', { placeholder: '0', min: 0 })),
        UI.field('… un lot de cette rareté ou plus rare', h('select', { onchange: e => { UI.set(m.garantie, 'rarete', e.target.value); } },
          h('option', { value: '' }, '(choisir)'), (m.rarete || []).map(r => h('option', { value: r.id, selected: r.id === m.garantie.rarete }, r.nom || r.id))))),
      h('div', { class: 'grid2' },
        UI.field('… ou ce lot précis (prioritaire)', h('select', { onchange: e => { UI.set(m.garantie, 'lot', e.target.value); } },
          h('option', { value: '' }, '(aucun)'), (m.lot || []).map(l => h('option', { value: l.id, selected: l.id === m.garantie.lot }, l.id)))),
        UI.field('Compteur remis à zéro si la rareté tombe avant', UI.check(m.garantie, 'remise_si_obtenue', true))),
      UI.condition(m, 'condition', 'Machine ouverte seulement pour les joueurs qui'),
    ], true);
  }

  function rarities(m) {
    m.rarete = m.rarete || [];
    return UI.details('Raretés (de la plus commune à la plus rare)', [
      m.rarete.map((r, i) => h('div', { class: 'card' },
        h('div', { class: 'grid3' },
          UI.field('Identifiant', UI.text(r, 'id', { placeholder: 'commun' })),
          UI.field('Nom', UI.text(r, 'nom', { placeholder: 'Commun' })),
          UI.field('Couleur (parts de la roue)', color(r, 'couleur', '#AAAAAA'))),
        h('div', { class: 'row-tools' },
          h('button', { class: 'icon', disabled: i === 0, onclick: () => UI.move(m.rarete, i, -1) }, '↑'),
          h('button', { class: 'icon danger', onclick: () => UI.remove(m.rarete, i, `la rareté « ${r.id} »`) }, '✕')))),
      h('button', { class: 'small', onclick: () => { m.rarete.push({ id: 'rarete' + (m.rarete.length + 1), nom: '', couleur: '#AAAAAA' }); UI.rerender(); UI.changed(); } }, '+ Ajouter une rareté'),
    ]);
  }

  function lotKind(l) {
    if (l.pokemon) return 'pokemon';
    if (l.objet) return 'objet';
    return 'commandes';
  }

  function lot(l, i, list, m) {
    const kind = lotKind(l);
    const title = h('span', {}, `Lot ${i + 1} : ${l.nom || l.objet || l.pokemon || l.id || '?'}`);
    return UI.details(title, [
      h('div', { class: 'grid3' },
        UI.field('Identifiant', UI.text(l, 'id')),
        UI.field('Rareté', h('select', { onchange: e => { UI.set(l, 'rarete', e.target.value); UI.rerender(); } },
          h('option', { value: '' }, '(choisir)'), (m.rarete || []).map(r => h('option', { value: r.id, selected: r.id === l.rarete }, r.nom || r.id)))),
        UI.field('Poids (taille de la part)', UI.number(l, 'poids', { placeholder: '1', min: 0, step: 0.5 }))),
      UI.field('Ce que gagne le joueur', h('select', {
        onchange: e => {
          delete l.objet; delete l.pokemon; delete l.quantite; delete l.quantite_max;
          if (e.target.value === 'objet') l.objet = '';
          if (e.target.value === 'pokemon') l.pokemon = 'eevee level=10';
          if (e.target.value === 'commandes') l.commandes = l.commandes || [''];
          UI.rerender(); UI.changed();
        },
      }, [['objet', 'un objet'], ['pokemon', 'un Pokémon'], ['commandes', 'des commandes seulement (capsule, titre…)']]
        .map(([v, t]) => h('option', { value: v, selected: v === kind }, t)))),
      kind === 'objet' ? [
        UI.field('Objet', UI.autoField('objets', l, 'objet')),
        h('div', { class: 'grid2' },
          UI.field('Quantité', UI.number(l, 'quantite', { placeholder: '1', min: 1 })),
          UI.field('Quantité max (au hasard entre les deux ; vide = toujours la même)', UI.number(l, 'quantite_max', { min: 1 }))),
      ] : null,
      kind === 'pokemon' ? UI.field('Pokémon (propriétés comme /pokegive)', UI.text(l, 'pokemon', { placeholder: 'eevee level=10 shiny=yes' })) : null,
      h('div', { class: 'grid2' },
        UI.field('Nom affiché (vide = celui de l\'objet ou de l\'espèce)', UI.text(l, 'nom')),
        UI.field('Icône (lot à commandes)', UI.autoField('objets', l, 'icone', { placeholder: 'minecraft:clock' }))),
      UI.field('Commandes (en plus ; {joueur} = pseudo)', UI.lines(l, 'commandes', { placeholder: 'columbina cosmetic capsule give {joueur} monde_fige' })),
      UI.condition(l, 'si', 'Dans la machine seulement si le joueur'),
      h('p', { class: 'help' }, 'Capsule : condition « n\'a pas la capsule » pour qu\'elle ne ressorte jamais une fois obtenue. Cosmétique de la Garde-robe : commande « columbina cosmetic wardrobe give {joueur} trainee petales » et condition « n\'a pas le cosmétique » trainee:petales.'),
      h('div', { class: 'row-tools' },
        h('button', { class: 'small', disabled: i === 0, onclick: () => UI.move(list, i, -1) }, '↑ Monter'),
        h('button', { class: 'small danger', onclick: () => UI.remove(list, i, `le lot « ${l.id} »`) }, 'Supprimer le lot')),
    ]);
  }

  function lots(m) {
    m.lot = m.lot || [];
    return UI.details('Lots', [
      m.lot.map((l, i) => lot(l, i, m.lot, m)),
      h('div', { class: 'row-tools' },
        h('button', { onclick: () => { m.lot.push({ id: 'lot' + (m.lot.length + 1), objet: '', rarete: (m.rarete[0] || {}).id || '', poids: 10 }); UI.rerender(); UI.changed(); } }, '+ Ajouter un lot'),
        h('button', {
          class: 'small', onclick: () => {
            for (const [id, nom, icone, rarete, poids] of [
              ['capsule_tourbillon', 'Capsule Tourbillon', 'minecraft:cherry_leaves', 'tourbillon', 4],
              ['capsule_etoiles', 'Capsule Pluie d\'étoiles', 'minecraft:nether_star', 'pluie_etoiles', 4],
              ['capsule_monde_fige', 'Capsule Monde figé', 'minecraft:clock', 'monde_fige', 2]]) {
              if (m.lot.some(l => l.id === id)) continue;
              m.lot.push({ id, nom, icone, commandes: [`columbina cosmetic capsule give {joueur} ${rarete}`], si: { sans_capsule: rarete },
                rarete: (m.rarete[Math.min(m.rarete.length - 1, poids > 2 ? m.rarete.length - 2 : m.rarete.length - 1)] || {}).id || '', poids });
            }
            UI.rerender(); UI.changed();
          },
        }, '+ Ajouter les 3 capsules')),
    ], true);
  }

  const Gacha = {
    kind: 'gacha', label: 'Machine de tirage (roue)', group: 'Gacha', defaultId: 'grande_roue',
    folder: 'config/columbina/gacha/<id>.toml',
    blank: () => ({
      nom: 'Grande roue', description: 'Un ticket, un tour. Bonne chance !', couleur: '#E0B040', prix: ['columbina:ticket_tirage'], duree_roue: 6,
      limite: { tirages: 10, periode: 'jour' }, garantie: { tirages: 20, rarete: 'rare' },
      rarete: [{ id: 'commun', nom: 'Commun', couleur: '#7FB069' }, { id: 'rare', nom: 'Rare', couleur: '#9B59B6' }, { id: 'legendaire', nom: 'Légendaire', couleur: '#F5A623' }],
      lot: [{ id: 'poke_balls', objet: 'cobblemon:poke_ball', quantite: 5, rarete: 'commun', poids: 60 },
        { id: 'super_bonbon', objet: 'cobblemon:rare_candy', rarete: 'rare', poids: 30 },
        { id: 'evoli_chromatique', pokemon: 'eevee level=10 shiny=yes', nom: 'Évoli chromatique', rarete: 'legendaire', poids: 10 }],
    }),
    render(m) {
      wheelBox = h('div', {});
      return [
        h('div', { class: 'card' }, h('div', { class: 'cond-title' }, 'Aperçu de la roue'), wheelBox),
        general(m), rarities(m), lots(m),
        h('p', { class: 'help' }, 'Dans le jeu : /columbina gacha wheel place <id> pour poser la roue, et dans le dialogue du PNJ : commandes = ["columbina gacha spin {joueur} <id>"].'),
      ];
    },
    check(m, id) {
      drawWheel(m);
      const out = [];
      const warn = t => out.push({ level: 'warn', text: t });
      const err = t => out.push({ level: 'error', text: t });
      if (!/^[a-z0-9_]+$/.test(id)) err('Nom du fichier : minuscules, chiffres et _ seulement.');
      const rids = new Set();
      (m.rarete || []).forEach((r, i) => {
        if (!r.id) err(`Rareté ${i + 1} : pas d'identifiant.`);
        else if (rids.has(r.id)) err(`Rareté « ${r.id} » en double.`);
        rids.add(r.id);
        if (r.couleur && !hexOk(r.couleur)) warn(`Rareté « ${r.id} » : couleur à écrire #RRGGBB.`);
      });
      if (!rids.size) err('Aucune rareté.');
      const lids = new Set();
      (m.lot || []).forEach((l, i) => {
        const name = `Lot ${i + 1}${l.id ? ' (' + l.id + ')' : ''}`;
        if (!l.id) err(`${name} : pas d'identifiant.`);
        else if (lids.has(l.id)) err(`Lot « ${l.id} » en double.`);
        lids.add(l.id);
        if (!rids.has(l.rarete)) err(`${name} : rareté « ${l.rarete || ''} » inconnue.`);
        if (lotKind(l) === 'objet' && !l.objet) err(`${name} : pas d'objet.`);
        if (lotKind(l) === 'commandes' && !(l.commandes || []).some(c => String(c).trim())) err(`${name} : ni objet, ni Pokémon, ni commande.`);
        if (Number(l.poids ?? 1) <= 0) warn(`${name} : poids 0, il ne sortira jamais.`);
        if (l.quantite_max && l.quantite && l.quantite_max < l.quantite) warn(`${name} : quantité max plus petite que la quantité.`);
      });
      if (!lids.size) err('Aucun lot.');
      const total = (m.lot || []).reduce((s, l) => s + Number(l.poids ?? 1), 0);
      for (const l of m.lot || []) {
        if (total > 0 && Number(l.poids ?? 1) / total < 0.01) warn(`Lot « ${l.id} » : moins de 1 %, sa part sera presque invisible sur la roue.`);
      }
      if (m.garantie && m.garantie.tirages > 0 && !m.garantie.rarete && !m.garantie.lot) err('Garantie : choisir une rareté ou un lot.');
      return out;
    },
  };

  // ---------- Capsules ----------

  const EFFECTS = [['monde_fige', 'Monde figé (bulle inversée puis grise)'], ['tourbillon', 'Tourbillon (vent et feuilles)'], ['etoiles', 'Pluie d\'étoiles']];

  const Capsules = {
    kind: 'capsules', label: 'Capsules', group: 'Gacha', defaultId: 'capsules',
    folder: 'config/columbina/capsules.toml',
    blank: () => ({ capsule: [{ id: 'nouvelle_capsule', nom: 'Nouvelle capsule', description: '', effet: 'etoiles', couleur: '#FFE27A', icone: 'minecraft:nether_star' }] }),
    render(m) {
      m.capsule = m.capsule || [];
      return [
        h('p', { class: 'muted' }, 'Effet joué quand un Pokémon qui porte la capsule sort de sa Ball. Débloquer : /columbina cosmetic capsule give <joueurs> <id> (par exemple dans les commandes d\'un lot de gacha).'),
        m.capsule.map((c, i) => UI.details(`Capsule « ${c.nom || c.id || '?'} »`, [
          h('div', { class: 'grid2' },
            UI.field('Identifiant', UI.text(c, 'id')),
            UI.field('Nom', UI.text(c, 'nom'))),
          UI.field('Description (appli Capsules)', UI.text(c, 'description')),
          h('div', { class: 'grid3' },
            UI.field('Effet', UI.select(c, 'effet', EFFECTS, '')),
            UI.field('Couleur de l\'effet', color(c, 'couleur', '#FFFFFF')),
            UI.field('Icône', UI.autoField('objets', c, 'icone', { placeholder: 'minecraft:clock' }))),
          h('div', { class: 'row-tools' },
            h('button', { class: 'small', disabled: i === 0, onclick: () => UI.move(m.capsule, i, -1) }, '↑ Monter'),
            h('button', { class: 'small danger', onclick: () => UI.remove(m.capsule, i, `la capsule « ${c.id} »`) }, 'Supprimer')),
        ], true)),
        h('button', { onclick: () => { m.capsule.push({ id: 'capsule' + (m.capsule.length + 1), nom: '', effet: 'etoiles', couleur: '#FFFFFF' }); UI.rerender(); UI.changed(); } }, '+ Ajouter une capsule'),
      ];
    },
    check(m, id) {
      const out = [];
      const ids = new Set();
      (m.capsule || []).forEach((c, i) => {
        if (!/^[a-z0-9_]+$/.test(c.id || '')) out.push({ level: 'error', text: `Capsule ${i + 1} : identifiant en minuscules, chiffres et _.` });
        else if (ids.has(c.id)) out.push({ level: 'error', text: `Capsule « ${c.id} » en double.` });
        ids.add(c.id);
        if (!EFFECTS.some(([k]) => k === c.effet)) out.push({ level: 'error', text: `Capsule « ${c.id} » : choisir un effet.` });
        if (c.couleur && !hexOk(c.couleur)) out.push({ level: 'warn', text: `Capsule « ${c.id} » : couleur à écrire #RRGGBB.` });
      });
      if (id !== 'capsules') out.push({ level: 'warn', text: 'Le fichier doit s\'appeler capsules.toml.' });
      return out;
    },
  };

  window.Editors = window.Editors || {};
  window.Editors.gacha = Gacha;
  window.Editors.capsules = Capsules;
})();
