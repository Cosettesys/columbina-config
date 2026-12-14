// Éditeur des actions de terrain (terrain.json) : les endroits qu'un Pokémon sorti de sa Ball peut flairer et activer.
(function () {
  const { h } = UI;
  const ANIMATIONS = ['physique', 'speciale', 'statut', 'cri'];
  const PARTICULES = ['minecraft:happy_villager', 'minecraft:flame', 'minecraft:cloud', 'minecraft:splash', 'minecraft:electric_spark', 'minecraft:snowflake',
    'minecraft:soul_fire_flame', 'minecraft:heart', 'minecraft:end_rod', 'minecraft:poof', 'minecraft:glow'];
  const DIMENSIONS = ['columbina:poketopia', 'minecraft:overworld', 'minecraft:the_nether', 'minecraft:the_end', 'columbina:expedition'];

  /** Liste d'identifiants avec suggestions (espèces, attaques). */
  function autoLines(o, key, listName, addLabel) {
    const list = o[key] = Array.isArray(o[key]) ? o[key] : [];
    const box = h('div', { class: 'lines' });
    const render = () => {
      box.innerHTML = '';
      list.forEach((v, i) => box.append(h('div', { class: 'line' },
        UI.auto(listName, v, x => { list[i] = x; UI.changed(); }),
        h('button', { class: 'icon danger', title: 'Retirer', onclick: () => { list.splice(i, 1); render(); UI.changed(); } }, '✕'))));
      box.append(h('button', { class: 'small', onclick: () => { list.push(''); render(); UI.changed(); } }, '+ ' + addLabel));
    };
    render();
    return box;
  }

  function point(p, i, list) {
    return UI.details(`« ${p.id || '?'} »${p.invite ? ' · ' + p.invite : ''}${p.actif === false ? ' · coupé' : ''}`, [
      h('div', { class: 'grid3' },
        UI.field('Identifiant', UI.text(p, 'id')),
        UI.field('Position : x y z', UI.position(p), 'Posée en jeu par /columbina field place <id>. On peut aussi coller des coordonnées.'),
        UI.field('Dimension', UI.suggest(p, 'dimension', DIMENSIONS, 'minecraft:overworld'))),
      h('div', { class: 'grid3' },
        UI.field('Actif', UI.check(p, 'actif', true)),
        UI.field('Combien de fois par joueur', UI.select(p, 'repetition', [['une_fois', 'une seule fois'], ['jour', 'une fois par jour'], ['toujours', 'sans limite']], 'une_fois')),
        UI.field('Agit tout seul (sans appuyer sur N)', UI.check(p, 'auto', false))),
      UI.details('Quel Pokémon (tout vide = n\'importe lequel)', [
        h('p', { class: 'muted' }, 'Dans chaque liste remplie, une seule valeur suffit.'),
        UI.field('Types', UI.types(p, 'types')),
        h('div', { class: 'grid2' },
          UI.field('Espèces', autoLines(p, 'especes', 'especes', 'Ajouter une espèce')),
          UI.field('Attaques connues', autoLines(p, 'attaques', 'capacites', 'Ajouter une attaque'))),
        h('div', { class: 'grid3' },
          UI.field('Compagnes de l\'histoire', UI.lines(p, 'compagnons', { placeholder: 'spica ou shaula' })),
          UI.field('Niveau minimum', UI.number(p, 'niveau_min', { min: 0, max: 100, step: 1, placeholder: '0' })),
          UI.field('Amitié minimum (0 à 255)', UI.number(p, 'amitie_min', { min: 0, max: 255, step: 1, placeholder: '0' }))),
        UI.condition(p, 'condition', 'Seulement si le joueur'),
      ]),
      UI.details('Ce que voit le joueur', [
        h('div', { class: 'grid2' },
          UI.field('Invite (avec la touche)', UI.text(p, 'invite', { placeholder: 'Examiner' })),
          UI.field('Indice, si aucun Pokémon ne convient', UI.text(p, 'indice', { placeholder: 'vide = l\'endroit reste secret' }))),
        UI.field('Message quand c\'est fait ({pokemon}, {joueur})', UI.text(p, 'message')),
        h('div', { class: 'grid3' },
          UI.field('Animation du Pokémon', UI.suggest(p, 'animation', ANIMATIONS, 'physique')),
          UI.field('Son', UI.text(p, 'son', { placeholder: 'minecraft:…' })),
          UI.field('Particule', UI.suggest(p, 'particule', PARTICULES, 'minecraft:happy_villager'))),
        h('div', { class: 'grid3' },
          UI.field('Flairé à (blocs)', UI.number(p, 'flair', { min: -1, max: 64, placeholder: '-1 = réglage commun' }), '0 = jamais flairé.'),
          UI.field('Activable à (blocs)', UI.number(p, 'rayon', { min: 1, max: 24, placeholder: '8' })),
          UI.field('Reste lumineux une fois révélé', UI.check(p, 'scintille', true))),
      ]),
      UI.details('Ce qui se passe', [
        UI.field('Objets trouvés', UI.items(p, 'objets')),
        h('div', { class: 'grid3' },
          UI.field('Faire avancer une quête', UI.text(p, 'avancer', { placeholder: 'aventure.etape' })),
          UI.field('Indice d\'enquête', UI.text(p, 'indice_enquete', { placeholder: 'enquete.indice' })),
          UI.field('Tag donné', UI.text(p, 'tag'))),
        h('div', { class: 'grid2' },
          UI.field('Ouvrir le dialogue du PNJ', UI.text(p, 'pnj', { placeholder: 'posé à moins de 32 blocs' })),
          UI.field('À la page', UI.text(p, 'page', { placeholder: 'vide = la page de départ' }))),
        UI.field('Commandes (serveur ; {joueur} = pseudo)', UI.lines(p, 'commandes', { placeholder: 'columbina scene play {joueur} arrivee' })),
        h('div', { class: 'card' }, UI.section(p, 'passage', 'Ouvre un passage (des blocs disparaissent un moment)', () => ({ duree: 20 }), g => h('div', { class: 'grid3' },
          UI.field('Premier coin : x y z', UI.numbers(g, 'de', [3], '10 64 10')),
          UI.field('Coin opposé : x y z', UI.numbers(g, 'a', [3], '12 66 10')),
          UI.field('Pendant (secondes)', UI.number(g, 'duree', { min: 3, step: 1, placeholder: '20' }))))),
        h('div', { class: 'grid2' },
          UI.field('Portes, trappes, leviers et boutons actionnés (x y z, un par ligne)', UI.numberRows(p, 'portes', 3, '10 64 10')),
          UI.field('Se referment après (secondes ; 0 = jamais)', UI.number(p, 'portes_secondes', { min: 0, step: 1, placeholder: '20' }))),
      ]),
      h('div', { class: 'row-tools' },
        h('button', { class: 'small', disabled: i === 0, onclick: () => UI.move(list, i, -1) }, '↑ Monter'),
        h('button', { class: 'small danger', onclick: () => UI.remove(list, i, `« ${p.id} »`) }, 'Supprimer')),
    ], false, 'page');
  }

  const Terrain = {
    kind: 'terrain', label: 'Actions de terrain des Pokémon', group: 'Personnages', format: 'json', defaultId: 'terrain',
    folder: 'config/columbina/terrain.json',
    recognize: m => Array.isArray(m.points),
    blank: () => ({ points: [{ id: 'point1', dimension: 'columbina:poketopia', invite: 'Creuser ici', objets: ['cobblemon:oran_berry|3'] }] }),
    render(m) {
      m.points = m.points || [];
      return [
        h('p', { class: 'muted' }, 'Le joueur se promène avec un Pokémon sorti : celui-ci renifle, une onde révèle l\'endroit, il y court, et la touche N le fait agir. Le plus simple est de poser les endroits en jeu, puis d\'ouvrir ici le fichier du serveur pour les régler : il contient tous les endroits.'),
        m.points.map((p, i) => point(p, i, m.points)),
        h('button', { onclick: () => { m.points.push({ id: UI.freeId(m.points, 'point'), dimension: 'columbina:poketopia' }); UI.rerender(); UI.changed(); } }, '+ Ajouter un endroit'),
      ];
    },
    check(m, id) {
      const out = [], warn = t => out.push({ level: 'warn', text: t }), err = t => out.push({ level: 'error', text: t });
      const seen = new Set();
      (m.points || []).forEach((p, i) => {
        const w = `Endroit « ${p.id || i + 1} »`;
        if (!/^[a-z0-9_]+$/.test(p.id || '')) err(`${w} : identifiant en minuscules, chiffres et _.`);
        else if (seen.has(p.id)) err(`${w} en double.`);
        seen.add(p.id);
        if (p.x === undefined) err(`${w} : pas de position.`);
        UI.checkItems(p.objets, w, warn);
        for (const c of p.compagnons || []) if (!['spica', 'shaula'].includes(c.trim())) err(`${w} : compagne « ${c} » (spica ou shaula).`);
        if (p.indice_enquete && !/^[a-z0-9_]+\.[a-z0-9_]+$/.test(p.indice_enquete)) err(`${w} : un indice s'écrit enquete.indice.`);
        if (p.passage && !(p.passage.de && p.passage.a)) err(`${w} : le passage a besoin de ses deux coins.`);
        if (p.page && !p.pnj) warn(`${w} : une page, mais pas de PNJ.`);
        if (p.repetition === 'toujours' && (p.objets || []).length) warn(`${w} : donne des objets sans limite.`);
      });
      if (id !== 'terrain') warn('Le fichier doit s\'appeler terrain.json.');
      return out;
    },
  };

  window.Editors = window.Editors || {};
  window.Editors.terrain = Terrain;
})();
