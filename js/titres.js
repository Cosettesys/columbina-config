// Éditeur des titres (titres.json) : texte, couleurs, effets animés cumulables, police, titres de rang, avec aperçu.
(function () {
  const { h } = UI;

  /** Couleurs nommées de Minecraft. */
  const MC = {
    black: '#000000', dark_blue: '#0000AA', dark_green: '#00AA00', dark_aqua: '#00AAAA', dark_red: '#AA0000',
    dark_purple: '#AA00AA', gold: '#FFAA00', gray: '#AAAAAA', dark_gray: '#555555', blue: '#5555FF', green: '#55FF55',
    aqua: '#55FFFF', red: '#FF5555', light_purple: '#FF55FF', yellow: '#FFFF55', white: '#FFFFFF',
  };
  const EFFECTS = [['arc_en_ciel', 'Arc-en-ciel'], ['degrade', 'Dégradé (couleur → couleur 2)'], ['pulsation', 'Pulsation'],
    ['scintille', 'Scintille (étincelles couleur 2)'], ['vague', 'Vague (les lettres rebondissent)']];
  const FONTS = [['default', 'normale'], ['uniform', 'uniform (unie)'], ['alt', 'alt (table d\'enchantement)'], ['illageralt', 'illageralt (illageois)']];

  const hex = c => {
    if (!c) return '#FFFFFF';
    if (c === 'rang') return '#C0C0C0';
    if (/^#[0-9a-f]{6}$/i.test(c)) return c;
    return MC[String(c).toLowerCase()] || '#FFFFFF';
  };

  /** Aperçu du titre (approché : l'effet exact est celui du jeu). */
  function preview(t, base) {
    const v = Object.assign({}, base || {}, t);
    const effects = String(v.effet || '').split('+').map(s => s.trim()).filter(e => e && e !== 'aucun');
    let text = v.texte || '(sans texte)';
    if (v.rang) text = text.replace('{rang}', 'Champion');
    const span = h('span', {});
    const c1 = hex(v.couleur), c2 = hex(v.couleur2 || v.couleur);
    span.style.color = c1;
    if (v.gras) span.style.fontWeight = '700';
    if (v.italique) span.style.fontStyle = 'italic';
    if (v.police === 'alt' || v.police === 'illageralt') span.style.letterSpacing = '.08em';
    if (effects.includes('arc_en_ciel')) {
      span.classList.add('t-rainbow');
      span.style.color = '#FF5555';
    } else if (effects.includes('degrade')) {
      span.style.background = `linear-gradient(90deg, ${c1}, ${c2})`;
      span.style.webkitBackgroundClip = 'text';
      span.style.backgroundClip = 'text';
      span.style.color = 'transparent';
    }
    if (effects.includes('pulsation')) span.classList.add('t-pulse');
    if (effects.includes('scintille')) { span.classList.add('t-sparkle'); span.style.setProperty('--sparkle', c2); }
    if (effects.includes('vague')) {
      span.classList.add('t-wave');
      [...text].forEach((ch, i) => span.append(h('span', { style: `animation-delay:${i * 0.08}s` }, ch === ' ' ? ' ' : ch)));
    } else span.textContent = text;
    return h('div', { class: 'title-preview' }, span);
  }

  /** Couleur : pastille + texte (#RRGGBB, nom Minecraft, ou « rang »). */
  function color(obj, key, allowRank) {
    const text = h('input', { type: 'text', value: obj[key] ?? '', placeholder: allowRank ? '#RRGGBB, gold… ou rang' : '#RRGGBB ou gold…' });
    const pick = h('input', { type: 'color', value: hex(obj[key]) });
    text.oninput = () => { UI.set(obj, key, text.value.trim()); pick.value = hex(text.value.trim()); refreshPreview(); };
    pick.oninput = () => { text.value = pick.value.toUpperCase(); UI.set(obj, key, text.value); refreshPreview(); };
    return h('div', { class: 'color-row' }, pick, text);
  }

  /** Effets cumulables : « a+b ». */
  function effects(obj) {
    const current = () => new Set(String(obj.effet || '').split('+').map(s => s.trim()).filter(e => e && e !== 'aucun'));
    return h('div', { class: 'effects' }, EFFECTS.map(([k, l]) => h('label', {},
      h('input', {
        type: 'checkbox', checked: current().has(k),
        onchange: e => {
          const set = current();
          if (e.target.checked) set.add(k); else set.delete(k);
          UI.set(obj, 'effet', [...set].join('+'));
          refreshPreview();
        },
      }), l)));
  }

  function font(obj) {
    const value = obj.police ?? 'default';
    const known = FONTS.some(([k]) => k === value);
    return h('div', { class: 'color-row' },
      h('select', {
        onchange: e => { if (e.target.value === '?') return; UI.set(obj, 'police', e.target.value === 'default' ? '' : e.target.value); refreshPreview(); },
      }, FONTS.map(([k, l]) => h('option', { value: k, selected: k === value }, l)), h('option', { value: '?', selected: !known }, 'autre (pack de ressources)…')),
      !known ? UI.text(obj, 'police', { placeholder: 'id de la police' }) : null);
  }

  // Aperçus visibles : redessinés à chaque modification
  let previews = [];
  function refreshPreview() {
    for (const p of previews) p.box.replaceChildren(preview(p.t, p.base));
  }
  function livePreview(t, base) {
    const box = h('div', {});
    box.append(preview(t, base));
    previews.push({ box, t, base });
    return box;
  }

  function style(t, base) {
    return [
      livePreview(t, base),
      UI.field('Texte' + (base ? '' : (t.rang ? ' ({rang} = nom du rang)' : '')), h('input', {
        type: 'text', value: t.texte ?? '', placeholder: base ? '(celui du titre)' : '',
        oninput: e => { UI.set(t, 'texte', e.target.value); refreshPreview(); },
      })),
      h('div', { class: 'grid2' },
        UI.field('Couleur', color(t, 'couleur', true)),
        UI.field('Couleur 2 (dégradé, étincelles)', color(t, 'couleur2', true))),
      UI.field('Effets animés (cumulables)', effects(t)),
      h('div', { class: 'grid3' },
        UI.field('Police', font(t)),
        UI.field('Gras', h('input', { type: 'checkbox', checked: !!t.gras, onchange: e => { UI.set(t, 'gras', e.target.checked || ''); refreshPreview(); } })),
        UI.field('Italique', h('input', { type: 'checkbox', checked: !!t.italique, onchange: e => { UI.set(t, 'italique', e.target.checked || ''); refreshPreview(); } }))),
    ];
  }

  function title(t) {
    const rank = t.rang || '';
    t.par_rang = t.par_rang || {};
    return [
      style(t),
      h('div', { class: 'grid2' },
        UI.field('Cumulable (se porte en plus du titre normal, ex. admin)', UI.check(t, 'cumulable', false)),
        UI.field('Titre de rang (suit le rang au classé)', h('select', {
          onchange: e => { UI.set(t, 'rang', e.target.value); UI.rerender(); },
        }, [['', 'non'], ['pve', 'rang PvE'], ['pvp', 'rang PvP'], ['meilleur', 'meilleur des deux']]
          .map(([v, l]) => h('option', { value: v, selected: v === rank }, l))))),
      rank ? UI.details('Changements pour certains rangs', [
        h('p', { class: 'muted' }, 'Par identifiant de rang (classe.json, ex. dresseur_legende) : ce qui change pour ce rang. Vide = comme le titre.'),
        Object.keys(t.par_rang).map(id => UI.details(`Rang « ${id} »`, [
          style(t.par_rang[id], t),
          h('div', { class: 'row-tools' }, h('button', { class: 'small danger', onclick: () => { delete t.par_rang[id]; UI.rerender(); UI.changed(); } }, 'Retirer')),
        ], true, 'mon')),
        h('button', {
          class: 'small', onclick: () => {
            const id = prompt('Identifiant du rang (classe.json) :', 'dresseur_legende');
            if (id && !(id in t.par_rang)) { t.par_rang[id] = {}; UI.rerender(); UI.changed(); }
          },
        }, '+ Ajouter un rang'),
      ], true) : null,
    ];
  }

  const Titres = {
    kind: 'titres', label: 'Titres', group: 'Joueurs', format: 'json', defaultId: 'titres',
    folder: 'config/columbina/titres.json',
    recognize: m => m.titres && typeof m.titres === 'object',
    blank: () => ({ titres: { nouveau_titre: { texte: 'Nouveau titre', couleur: '#FFC83D', gras: true } } }),
    render(m) {
      previews = [];
      m.titres = m.titres || {};
      const map = m.titres;
      const out = [h('p', { class: 'muted' }, 'Un titre se donne par un barème, une quête, le classé, un dialogue ou un admin, avec son identifiant. L\'aperçu est approché : l\'effet exact est celui du jeu. Couleurs : #RRGGBB ou un nom Minecraft (gold, aqua…).')];
      for (const id of Object.keys(map)) {
        const t = map[id];
        out.push(UI.details(h('span', {}, id, ' — ', t.texte || ''), [
          UI.field('Identifiant (celui qu\'on donne aux récompenses)', h('input', {
            type: 'text', class: 'key-input', value: id,
            onchange: e => {
              const now = e.target.value.trim();
              if (!now || now === id || now in map) { e.target.value = id; return; }
              const entries = Object.entries(map);
              for (const k of Object.keys(map)) delete map[k];
              for (const [k, v] of entries) map[k === id ? now : k] = v;
              UI.rerender();
              UI.changed();
            },
          })),
          title(t),
          h('div', { class: 'row-tools' }, h('button', { class: 'small danger', onclick: () => { if (confirm(`Supprimer le titre « ${id} » ?`)) { delete map[id]; UI.rerender(); UI.changed(); } } }, 'Supprimer')),
        ], false, 'page'));
      }
      out.push(h('button', {
        onclick: () => {
          let id = 'nouveau_titre', n = 2;
          while (id in map) id = 'nouveau_titre_' + n++;
          map[id] = { texte: 'Nouveau titre', couleur: '#FFFFFF' };
          UI.rerender();
          UI.changed();
        },
      }, '+ Ajouter un titre'));
      return out;
    },
    check(m) {
      const out = [];
      const warn = t => out.push({ level: 'warn', text: t }), err = t => out.push({ level: 'error', text: t });
      const okColor = c => !c || c === 'rang' || /^#[0-9a-f]{6}$/i.test(c) || String(c).toLowerCase() in MC;
      for (const [id, t] of Object.entries(m.titres || {})) {
        if (!/^[a-z0-9_]+$/.test(id)) err(`Titre « ${id} » : identifiant en minuscules, chiffres et _.`);
        if (!t.texte) err(`Titre « ${id} » : pas de texte.`);
        for (const v of [t, ...Object.values(t.par_rang || {})]) {
          if (!okColor(v.couleur) || !okColor(v.couleur2)) err(`Titre « ${id} » : couleur invalide (#RRGGBB ou nom Minecraft).`);
          if ((v.couleur === 'rang' || v.couleur2 === 'rang') && !t.rang) warn(`Titre « ${id} » : la couleur « rang » ne sert qu'aux titres de rang.`);
        }
        if (String(t.effet || '').includes('degrade') && !t.couleur2) warn(`Titre « ${id} » : le dégradé a besoin d'une couleur 2.`);
      }
      return out;
    },
  };

  window.Editors = window.Editors || {};
  window.Editors.titres = Titres;
})();
