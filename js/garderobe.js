// Éditeur de la Garde-robe (garde_robe.toml) : traînées, auras, sons de capture, téléportations, tenues, cadres, grades et intros de combat.
(function () {
  const { h } = UI;

  const hexOk = c => /^#[0-9a-f]{6}$/i.test(c || '');

  /** Couleur : pastille + texte #RRGGBB. */
  function color(obj, key, def) {
    const text = h('input', { type: 'text', value: obj[key] ?? '', placeholder: def });
    const pick = h('input', { type: 'color', value: hexOk(obj[key]) ? obj[key] : def });
    text.oninput = () => { UI.set(obj, key, text.value.trim()); if (hexOk(text.value.trim())) pick.value = text.value.trim(); };
    pick.oninput = () => { text.value = pick.value.toUpperCase(); UI.set(obj, key, text.value); };
    return h('div', { class: 'color-row' }, pick, text);
  }

  const argbOk = c => /^#([0-9a-f]{2})?[0-9a-f]{6}$/i.test(c || '');

  /** Couleur avec transparence facultative (#AARRGGBB) : la pastille change la couleur et garde la transparence. */
  function alphaColor(obj, key, def) {
    const text = h('input', { type: 'text', value: obj[key] ?? '', placeholder: def });
    const solid = c => '#' + c.slice(-6);
    const pick = h('input', { type: 'color', value: solid(argbOk(obj[key]) ? obj[key] : def) });
    text.oninput = () => { const v = text.value.trim(); UI.set(obj, key, v); if (argbOk(v)) pick.value = solid(v); };
    pick.oninput = () => {
      const alpha = argbOk(obj[key]) && obj[key].length === 9 ? obj[key].slice(1, 3) : '';
      text.value = '#' + alpha.toUpperCase() + pick.value.slice(1).toUpperCase();
      UI.set(obj, key, text.value);
    };
    return h('div', { class: 'color-row' }, pick, text);
  }

  // Type, titre, explication, et ce que le type utilise (particules en continu, son)
  const TYPES = [
    ['trainee', 'Traînées', 'Particules sous les pieds quand le joueur marche.', { densite: true, son: false }],
    ['aura', 'Auras', 'Particules autour de ses Pokémon sortis.', { densite: true, son: false }],
    ['capture', 'Sons de capture', 'Son d\'une capture réussie (remplace celui de la Ball), avec un éclat de particules facultatif.', { densite: false, son: true }],
    ['teleport', 'Effets de téléportation', 'Particules et son au départ et à l\'arrivée d\'une téléportation (/tp, Waystone, Perle de l\'Ender…), sauf pendant une animation de vol.', { densite: false, son: true }],
    ['tenue', 'Tenues', 'Objets en 3D portés sur le corps (ailes, bonnets…). Leurs modèles doivent être dans le pack de ressources.', { form: outfit, make: () => ({ emplacements: ['tete'], os: 'tete', modeles: [''] }) }],
    ['cadre', 'Cadres du pseudo', 'Fond de la plaque au-dessus de la tête : une image, ou un fond et une bordure de couleur.', { form: frame, make: () => ({ fond: '#C0102A40', bordure: '#4FC3F7' }) }],
    ['grade', 'Grades', 'Petite étiquette devant le pseudo, dans le chat et la liste des joueurs.', { form: grade, make: () => ({ texte: 'VIP', couleur: '#FFC83D', ordre: 5 }) }],
    ['intro', 'Intros de combat', 'Volet « VS » au début d\'un combat contre un dresseur, un PNJ ou un joueur.', { form: intro, make: () => ({ couleur: '#1E6B45', couleur2: '#6BE39A' }) }],
  ];

  const SLOTS = [['tete', 'tête'], ['torse', 'torse'], ['jambes', 'jambes'], ['pieds', 'pieds'], ['mains', 'mains'], ['epaules', 'épaules'], ['dos', 'dos']];
  const BONES = [['tete', 'tête'], ['corps', 'corps'], ['bras_gauche', 'bras gauche'], ['bras_droit', 'bras droit'], ['jambe_gauche', 'jambe gauche'], ['jambe_droite', 'jambe droite']];
  const GRADES = ['dresseur', 'as', 'elite', 'maitre', 'bras_droit', 'modo', 'admin'];
  const bone = (o, key) => UI.select(o, key, [['', '(choisir)'], ...BONES], '');

  function outfit(c) {
    c.morceaux = c.morceaux || [];
    const slots = () => Array.isArray(c.emplacements) ? c.emplacements : [];
    return [
      UI.field('Emplacements occupés (une seule tenue par emplacement)', h('div', { class: 'checks' }, SLOTS.map(([k, l]) => h('label', {}, h('input', {
        type: 'checkbox', checked: slots().includes(k),
        onchange: e => UI.set(c, 'emplacements', e.target.checked ? [...slots(), k] : slots().filter(x => x !== k)),
      }), ' ' + l)))),
      h('div', { class: 'grid2' },
        UI.field('Modèle de l\'icône', UI.text(c, 'modele_icone', { placeholder: 'bidoof_beanie/icone' })),
        UI.field('Cache les cheveux (couche « chapeau » du skin)', UI.check(c, 'cacher_chapeau', false))),
      h('div', { class: 'grid2' },
        UI.field('Accrochée à', bone(c, 'os')),
        UI.field('Modèles', UI.lines(c, 'modeles', { placeholder: 'bidoof_beanie/calotte', addLabel: 'Ajouter un modèle' }))),
      UI.details(`Morceaux accrochés à plusieurs endroits (${c.morceaux.length})`, UI.cards(c.morceaux, 'ce morceau', 'Ajouter un morceau', () => ({ os: 'corps', modele: '' }), p => h('div', { class: 'grid3' },
        UI.field('Accroché à', bone(p, 'os')),
        UI.field('Modèle', UI.text(p, 'modele', { placeholder: 'disciple_robe/left_arm' })),
        UI.field('Modèle pour les bras fins', UI.text(p, 'modele_fin', { placeholder: 'facultatif' }))))),
    ];
  }

  function frame(c) {
    return [
      UI.field('Image (vide = couleurs ci-dessous)', UI.suggest(c, 'image', ['feuillage'], 'feuillage')),
      h('div', { class: 'grid2' },
        UI.field('Fond', alphaColor(c, 'fond', '#000000'), '#AARRGGBB pour la transparence (C0 devant = un peu transparent).'),
        UI.field('Bordure', alphaColor(c, 'bordure', '#FFFFFF'))),
    ];
  }

  function grade(c) {
    return [
      h('div', { class: 'grid3' },
        UI.field('Image', UI.suggest(c, 'image', GRADES, 'vide = le texte ci-contre')),
        UI.field('Ou texte', UI.text(c, 'texte', { placeholder: 'VIP' })),
        UI.field('Couleur du texte', color(c, 'couleur', '#FFFFFF'))),
      UI.field('Ordre', UI.number(c, 'ordre', { step: 1, placeholder: '0' }), 'Au choix « Automatique », le joueur porte son grade d\'ordre le plus haut.'),
    ];
  }

  function intro(c) {
    return h('div', { class: 'grid3' },
      UI.field('Fond', color(c, 'couleur', '#FFFFFF')),
      UI.field('Bandes', color(c, 'couleur2', '#FFFFFF')),
      UI.field('Motif (facultatif)', UI.suggest(c, 'image', ['flammes', 'etoiles', 'chevrons'], 'aucun')));
  }

  const PARTICULES = ['poussiere', 'minecraft:cherry_leaves', 'minecraft:electric_spark', 'minecraft:snowflake', 'minecraft:end_rod',
    'minecraft:soul_fire_flame', 'minecraft:note', 'minecraft:heart', 'minecraft:totem_of_undying', 'minecraft:happy_villager',
    'minecraft:portal', 'minecraft:firework', 'minecraft:cloud', 'minecraft:flame', 'minecraft:glow', 'minecraft:wax_on',
    'minecraft:enchant', 'minecraft:bubble', 'minecraft:spore_blossom_air', 'minecraft:falling_water'];

  function item(type, opts, c, i, list) {
    const dust = (c.particule ?? 'poussiere') === 'poussiere';
    return UI.details(`« ${c.nom || c.id || '?'} »`, [
      h('div', { class: 'grid2' },
        UI.field('Identifiant', UI.text(c, 'id'), `Pour le donner : /columbina cosmetic wardrobe give <joueurs> ${type} ${c.id || '<id>'}`),
        UI.field('Nom', UI.text(c, 'nom'))),
      UI.field('Description (appli Garde-robe)', UI.text(c, 'description')),
      h('div', { class: 'grid2' },
        UI.field('Icône', UI.autoField('objets', c, 'icone', { placeholder: 'minecraft:feather' })),
        UI.field('Débloqué pour tout le monde', UI.check(c, 'defaut', false))),
      opts.form ? opts.form(c) : h('div', { class: 'grid3' },
        UI.field(opts.son ? 'Particule (facultative pour une capture)' : 'Particule',
          h('span', {},
            h('input', { type: 'text', list: 'particules-connues', value: c.particule ?? '', placeholder: 'poussiere',
              oninput: e => { UI.set(c, 'particule', e.target.value.trim()); }, onchange: () => UI.rerender() }),
            h('datalist', { id: 'particules-connues' }, PARTICULES.map(p => h('option', { value: p })))),
          '« poussiere » = poussière de la couleur ci-contre ; sinon une particule simple de Minecraft.'),
        dust ? UI.field('Couleur de la poussière', color(c, 'couleur', '#FFFFFF')) : null,
        opts.densite ? UI.field('Densité (particules par tick)', UI.number(c, 'densite', { placeholder: '1', min: 0, step: 0.05 }), '0.5 = une tous les 2 ticks.') : null),
      opts.son ? h('div', { class: 'grid3' },
        UI.field('Son', UI.text(c, 'son', { placeholder: 'minecraft:entity.player.levelup' })),
        UI.field('Volume (0.1 à 2)', UI.number(c, 'volume', { placeholder: '1', min: 0.1, max: 2, step: 0.1 })),
        UI.field('Hauteur (0.5 grave à 2 aigu)', UI.number(c, 'hauteur', { placeholder: '1', min: 0.5, max: 2, step: 0.1 }))) : null,
      h('div', { class: 'row-tools' },
        h('button', { class: 'small', disabled: i === 0, onclick: () => UI.move(list, i, -1) }, '↑ Monter'),
        h('button', { class: 'small danger', onclick: () => UI.remove(list, i, `« ${c.id} »`) }, 'Supprimer')),
    ]);
  }

  const GardeRobe = {
    kind: 'garde_robe', label: 'Garde-robe', group: 'Gacha', defaultId: 'garde_robe',
    folder: 'config/columbina/garde_robe.toml',
    blank: () => ({ trainee: [{ id: 'petales', nom: 'Pétales de cerisier', description: 'Des pétales roses volent derrière toi.', icone: 'minecraft:pink_petals', particule: 'minecraft:cherry_leaves', densite: 0.5 }] }),
    render(m) {
      return [
        h('p', { class: 'muted' }, 'Cosmétiques sans effet en jeu. Le joueur les débloque (lot de gacha, récompense…) puis choisit ce qu\'il porte dans l\'appli Garde-robe de l\'AhaPhone, un de chaque type. Les capsules ont leur propre fichier.'),
        TYPES.map(([type, title, help, opts]) => {
          const list = m[type] = m[type] || [];
          return UI.details(`${title} (${list.length})`, [
            h('p', { class: 'muted' }, help),
            list.map((c, i) => item(type, opts, c, i, list)),
            h('button', {
              onclick: () => {
                list.push(opts.make ? { id: UI.freeId(list, type), nom: '', ...opts.make() } : opts.son ? { id: type + (list.length + 1), nom: '', son: '' } : { id: type + (list.length + 1), nom: '', particule: 'poussiere', couleur: '#FFFFFF', densite: 0.5 });
                UI.rerender(); UI.changed();
              },
            }, '+ Ajouter'),
          ], true);
        }),
      ];
    },
    check(m, id) {
      const out = [];
      for (const [type, title, , opts] of TYPES) {
        const ids = new Set();
        (m[type] || []).forEach((c, i) => {
          const where = `${title}, ${c.id ? '« ' + c.id + ' »' : 'n° ' + (i + 1)}`;
          if (!/^[a-z0-9_]+$/.test(c.id || '')) out.push({ level: 'error', text: `${where} : identifiant en minuscules, chiffres et _.` });
          else if (ids.has(c.id)) out.push({ level: 'error', text: `${where} : identifiant en double.` });
          ids.add(c.id);
          if (!c.nom) out.push({ level: 'warn', text: `${where} : pas de nom.` });
          for (const k of opts.form ? ['couleur', 'couleur2', 'fond', 'bordure'] : ['couleur']) {
            if (c[k] && !(opts.form ? argbOk(c[k]) : hexOk(c[k]))) out.push({ level: opts.form ? 'error' : 'warn', text: `${where} : couleur à écrire #RRGGBB.` });
          }
          if (type === 'tenue') {
            if (!(c.emplacements || []).length) out.push({ level: 'error', text: `${where} : aucun emplacement.` });
            const models = (c.modeles || []).filter(x => String(x).trim());
            if (models.length && !c.os) out.push({ level: 'error', text: `${where} : accrochée à quoi ?` });
            if (!models.length && !(c.morceaux || []).length) out.push({ level: 'error', text: `${where} : aucun modèle.` });
            for (const p of c.morceaux || []) if (!p.os || !p.modele) out.push({ level: 'error', text: `${where} : un morceau n'a pas de modèle ou d'endroit.` });
          }
          if (type === 'grade' && !c.image && !c.texte) out.push({ level: 'error', text: `${where} : ni image ni texte.` });
          if (opts.son && type === 'capture' && !c.son) out.push({ level: 'warn', text: `${where} : pas de son.` });
        });
      }
      if (id !== 'garde_robe') out.push({ level: 'warn', text: 'Le fichier doit s\'appeler garde_robe.toml.' });
      return out;
    },
  };

  window.Editors = window.Editors || {};
  window.Editors.garde_robe = GardeRobe;
})();
