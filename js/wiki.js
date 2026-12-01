// Éditeur des pages du Wiki (guide/<id>.toml) : réglages de la page, texte au balisage léger et aperçu du rendu.
(function () {
  const { h } = UI;

  function itemName(id) {
    return (window.LISTES?.objets || []).find(o => o.id === id)?.nom || id;
  }

  /** **gras** dans une ligne → nœuds. */
  function inline(text) {
    const out = [];
    const parts = String(text).split(/(\*\*[^*]+\*\*)/g);
    for (const p of parts) {
      if (!p) continue;
      if (/^\*\*[^*]+\*\*$/.test(p)) out.push(h('b', {}, p.slice(2, -2)));
      else out.push(document.createTextNode(p));
    }
    return out;
  }

  /**
   * Rendu du texte comme dans l'appli Wiki : chaque ligne sur sa ligne, une ligne vide ajoute un petit espace,
   * « # » = sous-titre jaune en gras, « - » = puce jaune, **gras** en blanc, image seule sur sa ligne avec sa taille.
   */
  function render(text) {
    const box = h('div', { class: 'wiki-page' });
    let blank = false;
    for (const raw of String(text || '').replace(/\r/g, '').split('\n')) {
      const line = raw.trim();
      if (!line) {
        if (!blank && box.childNodes.length) box.append(h('div', { class: 'wiki-gap' }));
        blank = true;
        continue;
      }
      blank = false;
      let m;
      if ((m = line.match(/^\{image:([^\s}]+)\s+(\d+)x(\d+)\}$/))) {
        const w = Math.min(Number(m[2]), 300), hh = Number(m[3]) * w / Number(m[2]);
        box.append(h('div', { class: 'wiki-image', style: `width:${w}px;height:${hh}px` }, h('span', {}, 'image'), h('small', {}, m[1])));
      } else if (line.startsWith('# ')) {
        box.append(h('div', { class: 'wiki-title' }, line.slice(2).trim()));
      } else if (line.startsWith('- ')) {
        box.append(h('div', { class: 'wiki-bullet' }, h('span', { class: 'dot' }, '•'), h('span', {}, item(line.slice(2).trim()))));
      } else {
        box.append(h('div', { class: 'wiki-line' }, item(line)));
      }
    }
    if (!box.childNodes.length) box.append(h('p', { class: 'muted' }, '(page vide)'));
    return box;
  }

  /** {objet:id} en début de ligne : l'icône de l'objet devant (ici, son nom dans une pastille). */
  function item(line) {
    const m = line.match(/^\s*\{objet:([^}]+)\}\s*(.*)$/);
    if (!m) return inline(line);
    return [h('span', { class: 'wiki-item', title: m[1] }, '◆ ' + itemName(m[1])), ' ', ...inline(m[2])];
  }

  /** Insère du balisage dans la zone de texte, autour de la sélection ou en début de ligne. */
  function insert(area, kind, value) {
    const { selectionStart: a, selectionEnd: b, value: v } = area;
    const sel = v.slice(a, b);
    const lineStart = v.lastIndexOf('\n', a - 1) + 1;
    let text = v, caret = b;
    if (kind === 'gras') {
      const inner = sel || 'texte en gras';
      text = v.slice(0, a) + '**' + inner + '**' + v.slice(b);
      caret = a + inner.length + 4;
    } else if (kind === 'titre' || kind === 'liste') {
      const prefix = kind === 'titre' ? '# ' : '- ';
      text = v.slice(0, lineStart) + prefix + v.slice(lineStart);
      caret = b + prefix.length;
    } else {
      const block = (a > 0 && v[a - 1] !== '\n' ? '\n' : '') + value + (kind === 'image' ? '\n' : ' ');
      text = v.slice(0, a) + block + v.slice(b);
      caret = a + block.length;
    }
    area.value = text;
    area.focus();
    area.setSelectionRange(caret, caret);
    area.dispatchEvent(new Event('input'));
  }

  const Wiki = {
    kind: 'wiki', label: 'Page du Wiki (Guide)', group: 'Joueurs', defaultId: 'nouvelle_page',
    folder: 'config/columbina/guide/ (le nom du fichier est l\'identifiant de la page)',
    blank: () => ({ titre: 'Nouvelle page', categorie: 'Découverte', ordre: 50, texte: 'Une phrase avec un mot en **gras**.\n\n# Un sous-titre\n- Un élément de liste.\n' }),
    render(m) {
      const preview = h('div', {});
      const update = () => preview.replaceChildren(h('div', { class: 'wiki-frame' },
        h('div', { class: 'wiki-head' }, m.icone ? h('span', { class: 'wiki-item' }, '◆ ' + itemName(m.icone)) : h('span', { class: 'wiki-item' }, '📖'), ' ', h('b', {}, m.titre || '(sans titre)')),
        render(m.texte)));
      const area = h('textarea', { rows: 16, class: 'wiki-text', value: m.texte ?? '', oninput: e => { m.texte = e.target.value; update(); UI.changed(); } });
      let objectId = '';
      const tools = h('div', { class: 'wiki-tools' },
        h('button', { class: 'small', title: 'Mettre la sélection en gras', onclick: () => insert(area, 'gras') }, h('b', {}, 'Gras')),
        h('button', { class: 'small', onclick: () => insert(area, 'titre') }, '# Sous-titre'),
        h('button', { class: 'small', onclick: () => insert(area, 'liste') }, '• Liste'),
        h('span', { class: 'wiki-insert' },
          UI.auto('objets', '', v => { objectId = v; }, { placeholder: 'objet à insérer' }),
          h('button', { class: 'small', onclick: () => { if (objectId) insert(area, 'objet', `{objet:${objectId}}`); } }, '+ Ligne avec icône')),
        h('button', { class: 'small', onclick: () => insert(area, 'image', '{image:columbina:textures/guide/mon_image.png 160x90}') }, '+ Image'));
      update();
      return [
        UI.details('La page', [
          h('div', { class: 'grid2' },
            UI.field('Titre', h('input', { type: 'text', value: m.titre ?? '', oninput: e => { UI.set(m, 'titre', e.target.value); update(); } })),
            UI.field('Catégorie (l\'ordre des catégories suit leur première page)', UI.text(m, 'categorie', { placeholder: 'Activités, Combats…' }))),
          h('div', { class: 'grid2' },
            UI.field('Icône (un objet ; vide = un livre)', UI.auto('objets', m.icone, v => { if (v) m.icone = v; else delete m.icone; update(); })),
            UI.field('Ordre (plus petit = plus haut)', UI.number(m, 'ordre', { step: 1 }))),
          UI.field('Cachée tant qu\'elle n\'est pas débloquée (sans condition)', UI.check(m, 'cache', false)),
          UI.condition(m, 'condition', 'Visible dès que le joueur'),
          h('p', { class: 'help' }, 'Débloquer une page : action « Débloquer la page du Guide » d\'un dialogue, ou la commande columbina guide debloquer {joueur} <page>.'),
        ], true),
        UI.details('Texte', [
          tools,
          h('div', { class: 'wiki-edit' }, area, preview),
          h('p', { class: 'help' }, 'Chaque ligne s\'affiche sur sa ligne ; une ligne vide ajoute un espace. « # » = sous-titre, « - » = liste, **mot** = gras, {objet:id} en début de ligne = icône devant, {image:texture LxH} seul sur sa ligne = image du pack de ressources. L\'aperçu est approché ; les icônes et images sont celles du jeu.'),
        ], true),
      ];
    },
    check(m, id) {
      const out = [], warn = t => out.push({ level: 'warn', text: t }), err = t => out.push({ level: 'error', text: t });
      if (!/^[a-z0-9_]+$/.test(id)) err('Nom du fichier : minuscules, chiffres et _ seulement.');
      if (!m.titre) err('Pas de titre.');
      if (!m.texte || !String(m.texte).trim()) err('Pas de texte.');
      if (m.icone && !(window.LISTES?.objets || []).some(o => o.id === m.icone)) warn(`Icône « ${m.icone} » absente des listes.`);
      String(m.texte || '').split('\n').forEach((line, i) => {
        if ((line.match(/\*\*/g) || []).length % 2) warn(`Ligne ${i + 1} : un « ** » n'est pas refermé.`);
        const o = line.match(/\{objet:([^}]+)\}/);
        if (o && !(window.LISTES?.objets || []).some(x => x.id === o[1])) warn(`Ligne ${i + 1} : objet « ${o[1]} » absent des listes.`);
        if (/\{image:/.test(line) && !/^\s*\{image:[^\s}]+\s+\d+x\d+\}\s*$/.test(line)) err(`Ligne ${i + 1} : une image doit être seule sur sa ligne, avec sa taille : {image:texture 160x90}.`);
      });
      return out;
    },
  };

  window.Editors = window.Editors || {};
  window.Editors.wiki = Wiki;
})();
