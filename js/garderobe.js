// Éditeur de la Garde-robe (garde_robe.toml) : traînées, auras, sons de capture et effets de téléportation.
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

  // Type, titre, explication, et ce que le type utilise (particules en continu, son)
  const TYPES = [
    ['trainee', 'Traînées', 'Particules sous les pieds quand le joueur marche.', { densite: true, son: false }],
    ['aura', 'Auras', 'Particules autour de ses Pokémon sortis.', { densite: true, son: false }],
    ['capture', 'Sons de capture', 'Son d\'une capture réussie (remplace celui de la Ball), avec un éclat de particules facultatif.', { densite: false, son: true }],
    ['teleport', 'Effets de téléportation', 'Particules et son au départ et à l\'arrivée d\'une téléportation (/tp, Waystone, Perle de l\'Ender…), sauf pendant une animation de vol.', { densite: false, son: true }],
  ];

  const PARTICULES = ['poussiere', 'minecraft:cherry_leaves', 'minecraft:electric_spark', 'minecraft:snowflake', 'minecraft:end_rod',
    'minecraft:soul_fire_flame', 'minecraft:note', 'minecraft:heart', 'minecraft:totem_of_undying', 'minecraft:happy_villager',
    'minecraft:portal', 'minecraft:firework', 'minecraft:cloud', 'minecraft:flame', 'minecraft:glow', 'minecraft:wax_on',
    'minecraft:enchant', 'minecraft:bubble', 'minecraft:spore_blossom_air', 'minecraft:falling_water'];

  function item(type, opts, c, i, list) {
    const dust = (c.particule ?? 'poussiere') === 'poussiere';
    return UI.details(`« ${c.nom || c.id || '?'} »`, [
      h('div', { class: 'grid2' },
        UI.field('Identifiant', UI.text(c, 'id'), `Pour le donner : /columbina garde_robe donner <joueurs> ${type} ${c.id || '<id>'}`),
        UI.field('Nom', UI.text(c, 'nom'))),
      UI.field('Description (appli Garde-robe)', UI.text(c, 'description')),
      UI.field('Icône', UI.autoField('objets', c, 'icone', { placeholder: 'minecraft:feather' })),
      h('div', { class: 'grid3' },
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
                list.push(opts.son ? { id: type + (list.length + 1), nom: '', son: '' } : { id: type + (list.length + 1), nom: '', particule: 'poussiere', couleur: '#FFFFFF', densite: 0.5 });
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
          if (c.couleur && !hexOk(c.couleur)) out.push({ level: 'warn', text: `${where} : couleur à écrire #RRGGBB.` });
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
