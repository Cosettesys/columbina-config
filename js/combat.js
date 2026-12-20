// Section [combat] d'un PNJ dresseur de ligue : réglages et équipe ([[combat.pokemon]]).
(function () {
  const { h } = UI;
  const TERA = [['', 'non'], ['normal', 'Normal'], ['fire', 'Feu'], ['water', 'Eau'], ['grass', 'Plante'], ['electric', 'Électrik'], ['ice', 'Glace'],
    ['fighting', 'Combat'], ['poison', 'Poison'], ['ground', 'Sol'], ['flying', 'Vol'], ['psychic', 'Psy'], ['bug', 'Insecte'], ['rock', 'Roche'],
    ['ghost', 'Spectre'], ['dragon', 'Dragon'], ['dark', 'Ténèbres'], ['steel', 'Acier'], ['fairy', 'Fée'], ['stellar', 'Stellaire']];
  const STATS = [['pv', 'PV'], ['attaque', 'Att.'], ['defense', 'Déf.'], ['attaque_spe', 'Att. Spé.'], ['defense_spe', 'Déf. Spé.'], ['vitesse', 'Vit.']];

  const Combat = {};
  window.Combat = Combat;

  Combat.render = function (c) {
    c.pokemon = c.pokemon || [];
    return [
      UI.field('Nom en combat et dans la Ligue (duo ; vide = nom du PNJ)', UI.text(c, 'nom', { placeholder: 'Jumelles Lia & Liz' })),
      h('div', { class: 'grid3' },
        UI.field('Points (1re victoire)', UI.number(c, 'points', { min: 0, step: 1 })),
        UI.field('Badge donné', UI.text(c, 'badge', { placeholder: 'kanto_1 (champions)' })),
        UI.field('Format', UI.select(c, 'format', [['simple', 'simple'], ['double', 'double']], 'simple'))),
      UI.field('Message de défaite', UI.text(c, 'message', { placeholder: '{replique:defaite} = réplique selon le type de l\'arène' })),
      h('div', { class: 'grid2' },
        UI.field('Réplique de l\'intro d\'arène (avant le combat)', UI.text(c, 'intro', { placeholder: 'vide = une réplique de la liste « intro »' })),
        UI.field('Intro faite à la main (id d\'une scène)', UI.text(c, 'intro_scene', { placeholder: 'vide = intro automatique' }))),
      h('div', { class: 'grid2' },
        UI.field('Objets utilisables par l\'IA', UI.number(c, 'objets_utilisables', { min: 0, step: 1, placeholder: '2' })),
        UI.field('Musique du combat', UI.auto('musiques', c.musique, v => UI.set(c, 'musique', v), { placeholder: 'vide = celle de son rôle' }))),
      UI.field('Musique de victoire (dialogue d\'après-combat)', UI.auto('musiques', c.musique_victoire, v => UI.set(c, 'musique_victoire', v), { placeholder: 'vide = celle de son rôle' })),
      UI.details('Sac du dresseur', bag(c)),
      UI.details('Affichage et récompenses en plus', [
        h('div', { class: 'grid2' },
          UI.field('Image (onglet Ligue)', UI.text(c, 'image', { placeholder: 'columbina:textures/…png' })),
          UI.field('Type affiché', UI.text(c, 'type', { placeholder: 'vide = celui de l\'arène' }))),
        UI.field('Tags posés à la 1re victoire', UI.lines(c, 'tags')),
        UI.field('Succès accordés à la 1re victoire', UI.lines(c, 'succes', { placeholder: 'columbina:…' })),
      ]),
      h('h4', {}, `Équipe (${c.pokemon.length} / 6)`),
      c.pokemon.map((p, i) => mon(p, i, c.pokemon)),
      c.pokemon.length < 6 ? h('button', { onclick: () => { c.pokemon.push({ espece: '', niveau: 5 }); UI.rerender(); UI.changed(); } }, '+ Ajouter un Pokémon') : null,
    ];
  };

  /** Sac : « objet|quantité » dans le fichier, objet + quantité dans le formulaire. */
  function bag(c) {
    c.sac = c.sac || [];
    const box = h('div', {});
    const render = () => {
      box.innerHTML = '';
      c.sac.forEach((entry, i) => {
        const [id, n] = String(entry).split('|');
        const update = (newId, newN) => { c.sac[i] = `${newId}|${newN || 1}`; UI.changed(); };
        let cur = { id, n: n || '1' };
        box.append(h('div', { class: 'line' },
          UI.auto('objets', id, v => { cur.id = v; update(cur.id, cur.n); }),
          h('input', { type: 'number', class: 'num', min: 1, value: cur.n, oninput: e => { cur.n = e.target.value; update(cur.id, cur.n); } }),
          h('button', { class: 'icon danger', onclick: () => { c.sac.splice(i, 1); render(); UI.changed(); } }, '✕')));
      });
      box.append(h('button', { class: 'small', onclick: () => { c.sac.push('cobblemon:full_restore|1'); render(); UI.changed(); } }, '+ Ajouter un objet'));
    };
    render();
    return box;
  }

  function stats(p, key, max, label) {
    const obj = p[key] = p[key] || {};
    return h('div', { class: 'stats' },
      h('span', { class: 'label' }, label),
      STATS.map(([k, l]) => h('label', { class: 'stat' }, h('small', {}, l),
        h('input', {
          type: 'number', class: 'num', min: 0, max, value: obj[k] ?? '', placeholder: key === 'iv' ? 'hasard' : '0',
          oninput: e => { if (e.target.value === '') delete obj[k]; else obj[k] = Number(e.target.value); UI.changed(); },
        }))));
  }

  function mon(p, i, list) {
    p.capacites = p.capacites || [];
    const moves = h('div', { class: 'moves' });
    for (let k = 0; k < 4; k++) {
      moves.append(UI.auto('capacites', p.capacites[k], v => {
        while (p.capacites.length <= k) p.capacites.push('');
        p.capacites[k] = v;
        while (p.capacites.length && !p.capacites[p.capacites.length - 1]) p.capacites.pop();
      }, { placeholder: `capacité ${k + 1}` }));
    }
    const title = () => {
      const e = (window.LISTES?.especes || []).find(x => x.id === p.espece);
      return `${i + 1}. ${e ? e.nom : (p.espece || '?')} niv. ${p.niveau ?? '?'}`;
    };
    return UI.details(title(), [
      h('div', { class: 'grid3' },
        UI.field('Espèce', UI.autoField('especes', p, 'espece')),
        UI.field('Niveau', UI.number(p, 'niveau', { min: 1, max: 100, step: 1 })),
        UI.field('Genre', UI.select(p, 'genre', [['', 'au hasard'], ['male', 'mâle'], ['female', 'femelle']], ''))),
      h('div', { class: 'grid3' },
        UI.field('Objet tenu', UI.autoField('objets', p, 'objet')),
        UI.field('Talent', UI.autoField('talents', p, 'talent', { placeholder: 'au hasard' })),
        UI.field('Nature', UI.autoField('natures', p, 'nature', { placeholder: 'au hasard' }))),
      UI.field('Capacités (vide = celles de son niveau)', moves),
      stats(p, 'iv', 31, 'IV (vide = au hasard)'),
      stats(p, 'ev', 252, 'EV'),
      h('div', { class: 'grid2' },
        UI.field('Téracristallisation (type Téra)', UI.select(p, 'tera', TERA, '')),
        UI.field('Peut se Dynamaxer (Gigamax si son espèce en a un)', UI.check(p, 'gigamax', false))),
      UI.field('Propriétés Cobblemon en plus', UI.text(p, 'proprietes', { placeholder: 'shiny=yes, formes…' })),
      h('div', { class: 'row-tools' },
        h('button', { class: 'small', disabled: i === 0, onclick: () => UI.move(list, i, -1) }, '↑ Monter'),
        h('button', { class: 'small danger', onclick: () => UI.remove(list, i, 'ce Pokémon') }, 'Retirer')),
    ], false, 'mon');
  }

  Combat.check = function (c, warn, err) {
    const L = window.LISTES || {};
    const has = (list, id) => !id || (L[list] || []).some(e => e.id === id);
    const team = c.pokemon || [];
    if (!team.length) err('Combat : l\'équipe est vide.');
    if (team.length > 6) err('Combat : plus de 6 Pokémon.');
    team.forEach((p, i) => {
      const w = `Pokémon ${i + 1}`;
      if (!p.espece) err(`${w} : pas d'espèce.`);
      else if (!has('especes', p.espece)) warn(`${w} : espèce « ${p.espece} » absente des listes.`);
      if (!(p.niveau >= 1 && p.niveau <= 100)) err(`${w} : niveau entre 1 et 100.`);
      if (!has('objets', p.objet)) warn(`${w} : objet « ${p.objet} » absent des listes.`);
      if (!has('talents', p.talent)) warn(`${w} : talent « ${p.talent} » absent des listes.`);
      if (!has('natures', p.nature)) warn(`${w} : nature « ${p.nature} » absente des listes.`);
      (p.capacites || []).forEach(m => { if (m && !has('capacites', m)) warn(`${w} : capacité « ${m} » absente des listes.`); });
      if (p.tera && !TERA.some(([k]) => k === p.tera) && !/^[a-zà-ÿ]+$/i.test(p.tera)) warn(`${w} : type Téra « ${p.tera} » inconnu.`);
      const evs = Object.values(p.ev || {}).reduce((a, b) => a + b, 0);
      if (evs > 510) warn(`${w} : ${evs} EV au total (510 au plus dans les jeux).`);
    });
  };
})();
