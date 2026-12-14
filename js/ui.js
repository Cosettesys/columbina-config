// Briques de l'interface : création d'éléments, champs liés au modèle, autocomplétion, conditions, actions, listes.
(function () {
  const UI = {};
  window.UI = UI;
  // Icônes au-dessus d'une tête (dialogues de PNJ et scènes)
  UI.EMOTES = [['', 'aucune'], ['surprise', '! surprise'], ['question', '? question'], ['points', '… réflexion'], ['coeur', 'cœur'], ['colere', 'colère'],
    ['goutte', 'goutte (gêne)'], ['musique', 'note de musique'], ['idee', 'ampoule (idée)'], ['sommeil', 'Zzz'], ['triste', 'triste'], ['joie', 'joie'], ['etoile', 'étoile']];

  /** h('div', { class: 'x', onclick: f }, enfant, 'texte', [enfants]) */
  UI.h = function (tag, props, ...children) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'class') el.className = v;
      else if (k === 'style') el.style.cssText = v;
      else if (k in el && k !== 'list') el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    const add = c => {
      if (c === undefined || c === null || c === false) return;
      if (Array.isArray(c)) c.forEach(add);
      else el.append(c instanceof Node ? c : document.createTextNode(String(c)));
    };
    children.forEach(add);
    return el;
  };
  const h = UI.h;

  /** Appelé après chaque modification (aperçu TOML, vérifications). Remplacé par l'appli. */
  UI.changed = () => {};
  /** Redessine tout le formulaire (après un ajout ou une suppression). Remplacé par l'appli. */
  UI.rerender = () => {};

  // ---------- Champs liés à un objet du modèle ----------

  /** Valeur vide = clé retirée (le mod prend alors sa valeur par défaut). */
  function set(obj, key, value) {
    if (value === '' || value === undefined || value === null || (Array.isArray(value) && value.length === 0)) delete obj[key];
    else obj[key] = value;
    UI.changed();
  }
  UI.set = set;

  UI.field = function (label, input, help) {
    return h('label', { class: 'field' }, h('span', { class: 'label' }, label), input, help ? h('small', { class: 'help' }, help) : null);
  };

  UI.text = function (obj, key, opts = {}) {
    return h('input', {
      type: 'text', value: obj[key] ?? '', placeholder: opts.placeholder || '', class: opts.class,
      oninput: e => set(obj, key, e.target.value.trim() === '' && !opts.keepEmpty ? '' : e.target.value),
    });
  };

  UI.area = function (obj, key, opts = {}) {
    return h('textarea', {
      rows: opts.rows || 3, value: obj[key] ?? '', placeholder: opts.placeholder || '',
      oninput: e => set(obj, key, e.target.value),
    });
  };

  UI.number = function (obj, key, opts = {}) {
    return h('input', {
      type: 'number', value: obj[key] ?? '', placeholder: opts.placeholder ?? '', min: opts.min, max: opts.max, step: opts.step || 'any',
      class: String(opts.placeholder ?? '').length > 9 ? '' : 'num', // une longue indication prend toute la largeur
      oninput: e => set(obj, key, e.target.value === '' ? '' : Number(e.target.value)),
    });
  };

  /** Case à cocher ; si la valeur cochée est celle par défaut du mod, la clé est retirée. */
  UI.check = function (obj, key, def) {
    return h('input', {
      type: 'checkbox', checked: obj[key] ?? def,
      onchange: e => set(obj, key, e.target.checked === def ? '' : e.target.checked),
    });
  };

  UI.select = function (obj, key, options, def) {
    const value = obj[key] ?? def ?? '';
    return h('select', { onchange: e => set(obj, key, e.target.value === (def ?? '') ? '' : e.target.value) },
      options.map(([v, l]) => h('option', { value: v, selected: v === value }, l)));
  };

  // ---------- Autocomplétion ----------

  const plain = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const indexes = new Map();
  function index(list) {
    if (!indexes.has(list)) indexes.set(list, list.map(e => ({ e, k: plain(e.nom) + ' ' + plain(e.id) })));
    return indexes.get(list);
  }

  /**
   * Champ avec suggestions (nom français ou identifiant). La valeur écrite est l'identifiant.
   * listName : clé de window.LISTES (especes, objets, capacites, talents, natures).
   */
  UI.auto = function (listName, value, onValue, opts = {}) {
    const list = Array.isArray(listName) ? listName : ((window.LISTES && window.LISTES[listName]) || []);
    const wrap = h('div', { class: 'auto' });
    const input = h('input', { type: 'text', value: value ?? '', placeholder: opts.placeholder || 'nom ou identifiant', autocomplete: 'off' });
    const hint = h('small', { class: 'auto-hint' });
    const menu = h('div', { class: 'auto-menu' });
    let items = [], active = -1;

    const known = v => list.find(e => e.id === v);
    function showHint() {
      const v = input.value.trim();
      const e = known(v);
      hint.textContent = !v ? '' : e ? e.nom : '⚠ inconnu des listes (vérifier l\'orthographe)';
      hint.classList.toggle('warn', !!v && !e);
    }
    function close() {
      menu.innerHTML = '';
      menu.style.display = 'none';
      active = -1;
    }
    function choose(e) {
      input.value = e.id;
      onValue(e.id);
      showHint();
      close();
      UI.changed();
    }
    function open() {
      const q = plain(input.value.trim());
      if (!q) return close();
      const words = q.split(/\s+/);
      items = [];
      for (const { e, k } of index(list)) {
        if (words.every(w => k.includes(w))) items.push(e);
        if (items.length >= 40) break;
      }
      items.sort((a, b) => (plain(a.nom).startsWith(q) ? 0 : 1) - (plain(b.nom).startsWith(q) ? 0 : 1));
      menu.innerHTML = '';
      items.forEach((e, i) => menu.append(h('div', { class: 'auto-item', onmousedown: ev => { ev.preventDefault(); choose(e); } },
        h('b', {}, e.nom), ' ', h('span', { class: 'id' }, e.id))));
      menu.style.display = items.length ? 'block' : 'none';
      active = -1;
    }
    input.addEventListener('input', () => {
      onValue(input.value.trim());
      showHint();
      open();
      UI.changed();
    });
    input.addEventListener('keydown', ev => {
      const rows = menu.querySelectorAll('.auto-item');
      if (ev.key === 'ArrowDown' && rows.length) { active = Math.min(rows.length - 1, active + 1); ev.preventDefault(); }
      else if (ev.key === 'ArrowUp' && rows.length) { active = Math.max(0, active - 1); ev.preventDefault(); }
      else if (ev.key === 'Enter' && active >= 0) { choose(items[active]); ev.preventDefault(); return; }
      else if (ev.key === 'Escape') { close(); return; }
      else return;
      rows.forEach((r, i) => r.classList.toggle('active', i === active));
      rows[active]?.scrollIntoView({ block: 'nearest' });
    });
    input.addEventListener('blur', () => setTimeout(close, 100));
    showHint();
    wrap.append(input, menu, hint);
    return wrap;
  };

  /** Autocomplétion liée à obj[key]. */
  UI.autoField = function (listName, obj, key, opts) {
    return UI.auto(listName, obj[key], v => { if (v) obj[key] = v; else delete obj[key]; }, opts);
  };

  // ---------- Listes simples (textes) ----------

  /** Liste de textes éditable (une ligne par élément), écrite dans obj[key]. */
  UI.lines = function (obj, key, opts = {}) {
    const list = obj[key] = Array.isArray(obj[key]) ? obj[key] : (obj[key] ? [obj[key]] : []);
    const box = h('div', { class: 'lines' });
    const render = () => {
      box.innerHTML = '';
      list.forEach((v, i) => {
        const input = opts.multiline
          ? h('textarea', { rows: 2, value: v, oninput: e => { list[i] = e.target.value; UI.changed(); } })
          : h('input', { type: 'text', value: v, placeholder: opts.placeholder || '', oninput: e => { list[i] = e.target.value; UI.changed(); } });
        box.append(h('div', { class: 'line' }, input,
          h('button', { class: 'icon', title: 'Monter', disabled: i === 0, onclick: () => { [list[i - 1], list[i]] = [list[i], list[i - 1]]; render(); UI.changed(); } }, '↑'),
          h('button', { class: 'icon danger', title: 'Retirer', onclick: () => { list.splice(i, 1); render(); UI.changed(); } }, '✕')));
      });
      box.append(h('button', { class: 'small', onclick: () => { list.push(''); render(); UI.changed(); box.querySelectorAll('input,textarea')[list.length - 1]?.focus(); } },
        '+ ' + (opts.addLabel || 'Ajouter')));
    };
    render();
    return box;
  };

  /** Texte « a, b » ↔ "a" ou ["a", "b"]. */
  UI.listText = function (obj, key, placeholder) {
    const v = obj[key];
    return h('input', {
      type: 'text', value: Array.isArray(v) ? v.join(', ') : (v ?? ''), placeholder,
      oninput: e => {
        const parts = e.target.value.split(',').map(s => s.trim()).filter(Boolean);
        set(obj, key, parts.length > 1 ? parts : parts[0]);
      },
    });
  };

  /** Champ avec suggestions libres (valeurs courtes, sans nom français). */
  UI.suggest = function (obj, key, values, placeholder) {
    const id = 'suggestions-' + (UI.suggest.n = (UI.suggest.n || 0) + 1);
    return h('span', {}, h('input', { type: 'text', list: id, value: obj[key] ?? '', placeholder: placeholder || '', oninput: e => set(obj, key, e.target.value.trim()) }),
      h('datalist', { id }, values.map(v => h('option', { value: v }))));
  };

  /** Nombres lus dans « 12.5 64 -30 », « 12.5, 64, -30 » ou « /tp @s 12.5 64 -30 ». */
  const numbers = text => (String(text).replace(/@\w+|[a-z_]+:[a-z_/]+/gi, ' ').match(/-?\d+(?:\.\d+)?/g) || []).map(Number);

  /** Coordonnées copiées avec F3 + C (« /execute in … run tp @s x y z yaw pitch ») : les nombres en trop sont laissés. */
  const fit = (text, max) => { const list = numbers(text); return /\btp\b/.test(text) ? list.slice(0, max) : list; };

  /** Liste de nombres (position, direction) dans un seul champ : on peut y coller des coordonnées. sizes = longueurs permises. */
  UI.numbers = function (obj, key, sizes, placeholder) {
    const input = h('input', { type: 'text', value: Array.isArray(obj[key]) ? obj[key].join(' ') : '', placeholder });
    const hint = h('small', { class: 'auto-hint warn' });
    input.oninput = () => {
      const list = fit(input.value, Math.max(...sizes)), empty = !input.value.trim(), ok = sizes.includes(list.length);
      hint.textContent = empty || ok ? '' : `⚠ il faut ${sizes.join(' ou ')} nombres (pas encore écrit dans le fichier)`;
      set(obj, key, ok ? list : '');
    };
    return h('span', {}, input, hint);
  };

  /** Position écrite en clés séparées (x, y, z, et yaw au besoin), dans un seul champ. */
  UI.position = function (obj, withYaw) {
    const keys = withYaw ? ['x', 'y', 'z', 'yaw'] : ['x', 'y', 'z'];
    const holder = {};
    if (keys.slice(0, 3).some(k => obj[k] !== undefined)) holder.p = keys.filter((k, i) => i < 3 || obj[k] !== undefined).map(k => obj[k] ?? 0);
    const field = UI.numbers(holder, 'p', withYaw ? [3, 4] : [3], withYaw ? '40.5 64 3.5 0' : '40.5 64 70.5');
    field.addEventListener('input', () => {
      keys.forEach((k, i) => { if (holder.p && holder.p[i] !== undefined) obj[k] = holder.p[i]; else delete obj[k]; });
      UI.changed();
    });
    return field;
  };

  /** Liste de listes de nombres : une par ligne. */
  UI.numberRows = function (obj, key, size, placeholder) {
    const area = h('textarea', { rows: 3, placeholder, value: (Array.isArray(obj[key]) ? obj[key] : []).map(p => p.join(' ')).join('\n') });
    const hint = h('small', { class: 'auto-hint warn' });
    area.oninput = () => {
      const rows = area.value.split('\n').filter(l => l.trim()).map(l => fit(l, size));
      const good = rows.filter(r => r.length === size);
      hint.textContent = good.length === rows.length ? '' : `⚠ ${size} nombres par ligne (${rows.length - good.length} ligne(s) ignorée(s))`;
      set(obj, key, good);
    };
    return h('span', {}, area, hint);
  };

  /** Objets « id|quantité » (dialogues, expéditions, temples, passe, terrain). */
  UI.items = function (obj, key, addLabel = 'Ajouter un objet') {
    const list = obj[key] = Array.isArray(obj[key]) ? obj[key] : [];
    const box = h('div', { class: 'lines' });
    const render = () => {
      box.innerHTML = '';
      list.forEach((entry, i) => {
        const [id, n] = String(entry).split('|');
        const cur = { id: id.trim(), n: (n || '1').trim(), shown: n !== undefined };
        const write = () => { list[i] = cur.shown || Number(cur.n) > 1 ? `${cur.id}|${cur.n || 1}` : cur.id; UI.changed(); };
        box.append(h('div', { class: 'line' },
          UI.auto('objets', cur.id, v => { cur.id = v; write(); }),
          h('input', { type: 'number', class: 'num', min: 1, value: cur.n, title: 'quantité', oninput: e => { cur.n = e.target.value; write(); } }),
          h('button', { class: 'icon danger', title: 'Retirer', onclick: () => { list.splice(i, 1); render(); UI.changed(); } }, '✕')));
      });
      box.append(h('button', { class: 'small', onclick: () => { list.push(''); render(); UI.changed(); } }, '+ ' + addLabel));
    };
    render();
    return box;
  };

  /** Section facultative (une table du fichier) : une case à cocher, puis ses réglages. */
  UI.section = function (parent, key, label, make, content) {
    const on = parent[key] !== undefined && parent[key] !== null;
    return [
      UI.field(label, h('input', {
        type: 'checkbox', checked: on,
        onchange: e => {
          if (e.target.checked) parent[key] = make();
          else if (confirm('Retirer toute cette section ?')) delete parent[key];
          UI.rerender();
          UI.changed();
        },
      })),
      on ? content(parent[key]) : null,
    ];
  };

  /** Cartes d'une liste (monter, retirer, ajouter). what = « ce moment »… */
  UI.cards = function (list, what, addLabel, make, content) {
    return [
      list.map((x, i) => h('div', { class: 'card' }, content(x, i),
        h('div', { class: 'row-tools' },
          h('button', { class: 'icon', title: 'Monter', disabled: i === 0, onclick: () => UI.move(list, i, -1) }, '↑'),
          h('button', { class: 'icon danger', title: 'Retirer', onclick: () => UI.remove(list, i, what) }, '✕')))),
      h('button', { class: 'small', onclick: () => { list.push(make()); UI.rerender(); UI.changed(); } }, '+ ' + addLabel),
    ];
  };

  /** Petit nom libre : premier « prefixe1, prefixe2… » pas encore pris dans la liste. */
  UI.freeId = function (list, prefix) {
    let n = list.length + 1;
    while (list.some(x => x.id === prefix + n)) n++;
    return prefix + n;
  };

  /** Objets d'une liste « id|quantité » absents des listes ou mal écrits. */
  UI.checkItems = function (list, where, warn, tags = false) {
    for (const entry of list || []) {
      const id = String(entry).split('|')[0].trim();
      if (!id) warn(`${where} : un objet est vide.`);
      else if (id.startsWith('#')) { if (!tags) warn(`${where} : un tag (${id}) ne peut pas être donné, écrire un objet précis.`); }
      else if (!((window.LISTES && window.LISTES.objets) || []).some(o => o.id === id)) warn(`${where} : objet « ${id} » absent des listes.`);
    }
  };

  /** « 8-18 », « 20-6 ». */
  UI.badHours = v => (Array.isArray(v) ? v : [v]).filter(x => x !== undefined && String(x).trim() && !/^\s*\d{1,2}\s*-\s*\d{1,2}\s*$/.test(x));

  UI.TYPES = [['normal', 'Normal'], ['fire', 'Feu'], ['water', 'Eau'], ['grass', 'Plante'], ['electric', 'Électrik'], ['ice', 'Glace'],
    ['fighting', 'Combat'], ['poison', 'Poison'], ['ground', 'Sol'], ['flying', 'Vol'], ['psychic', 'Psy'], ['bug', 'Insecte'],
    ['rock', 'Roche'], ['ghost', 'Spectre'], ['dragon', 'Dragon'], ['dark', 'Ténèbres'], ['steel', 'Acier'], ['fairy', 'Fée']];

  /** Plusieurs types à cocher, écrits en liste. */
  UI.types = function (obj, key) {
    const list = () => Array.isArray(obj[key]) ? obj[key] : [];
    return h('div', { class: 'checks' }, UI.TYPES.map(([k, l]) => h('label', {}, h('input', {
      type: 'checkbox', checked: list().includes(k),
      onchange: e => set(obj, key, e.target.checked ? [...list(), k] : list().filter(x => x !== k)),
    }), ' ' + l)));
  };

  // ---------- Conditions (si = { … }) ----------

  const CONDITIONS = [
    ['tag', 'a le tag', 'liste'],
    ['sans_tag', 'n\'a pas le tag', 'liste'],
    ['aventure', 'a reçu l\'aventure', 'liste'],
    ['aventure_en_cours', 'a l\'aventure en cours', 'liste'],
    ['aventure_finie', 'a fini l\'aventure', 'liste'],
    ['sans_aventure', 'n\'a jamais reçu l\'aventure', 'liste'],
    ['etape', 'est à l\'étape (aventure.etape)', 'liste'],
    ['badge', 'a le badge', 'liste'],
    ['badges_min', 'a au moins N badges', 'nombre'],
    ['moment', 'moment', 'moment'],
    ['meteo', 'météo', 'meteo'],
    ['objet', 'a sur lui l\x27objet (id|nombre)', 'liste'],
    ['compteur_min', 'a un compteur d\x27au moins', 'compteurs'],
    ['compteur_max', 'a un compteur d\x27au plus', 'compteurs'],
    ['capsule', 'a la capsule', 'liste'],
    ['sans_capsule', 'n\x27a pas la capsule', 'liste'],
    ['cosmetique', 'a le cosmétique (type:id, ex. trainee:petales)', 'liste'],
    ['sans_cosmetique', 'n\x27a pas le cosmétique (type:id)', 'liste'],
    ['heure', 'à l\x27heure du jeu (8-18, 20-6…)', 'liste'],
    ['pokemon_sorti', 'a sorti ce Pokémon (espèce ; un seul suffit)', 'liste', 'pikachu, raichu'],
    ['type_sorti', 'a sorti un Pokémon de type (un seul suffit)', 'liste', 'fire, ghost'],
    ['compagnon_sorti', 'a sorti sa compagne (spica, shaula)', 'liste', 'spica'],
    ['pokemon_equipe', 'a dans l\x27équipe ce Pokémon (un seul suffit)', 'liste', 'pikachu, raichu'],
    ['type_equipe', 'a dans l\x27équipe un Pokémon de type (un seul suffit)', 'liste', 'fire, ghost'],
    ['compagnon_equipe', 'a dans l\x27équipe sa compagne (spica, shaula)', 'liste', 'spica'],
    ['amitie', 'a avec ce PNJ au moins N cœurs d\x27amitié', 'amitie'],
    ['temple', 'son équipe a réussi le temple', 'liste', 'id du temple'],
    ['sans_temple', 'son équipe n\x27a pas réussi le temple', 'liste', 'id du temple'],
    ['enquete', 'a ouvert l\x27enquête', 'liste', 'peluches_rangees'],
    ['sans_enquete', 'n\x27a pas ouvert l\x27enquête', 'liste', 'peluches_rangees'],
    ['enquete_finie', 'a résolu l\x27enquête', 'liste', 'peluches_rangees'],
    ['indice', 'a noté l\x27indice (enquete.indice)', 'liste', 'peluches_rangees.savon'],
    ['sans_indice', 'n\x27a pas noté l\x27indice (enquete.indice)', 'liste', 'peluches_rangees.savon'],
    ['deduction', 'a fait la déduction (enquete.deduction)', 'liste', 'peluches_rangees.menage'],
  ];

  /** Table « nom = nombre » (compteurs) : une ligne par compteur. */
  UI.counters = function (obj, key, opts = {}) {
    const box = h('div', { class: 'lines' });
    const render = () => {
      const map = obj[key] = (obj[key] && typeof obj[key] === 'object' && !Array.isArray(obj[key])) ? obj[key] : {};
      box.innerHTML = '';
      for (const name of Object.keys(map)) {
        box.append(h('div', { class: 'line' },
          h('input', {
            type: 'text', value: name, placeholder: opts.placeholder || 'nom_du_compteur',
            onchange: e => {
              const v = e.target.value.trim();
              if (!v || v === name || v in map) { e.target.value = name; return; }
              const entries = Object.entries(map).map(([k, x]) => [k === name ? v : k, x]);
              for (const k of Object.keys(map)) delete map[k];
              for (const [k, x] of entries) map[k] = x;
              render();
              UI.changed();
            },
          }),
          h('input', { type: 'number', class: 'num', value: map[name], oninput: e => { map[name] = Number(e.target.value || 0); UI.changed(); } }),
          h('button', { class: 'icon danger', title: 'Retirer', onclick: () => { delete map[name]; if (!Object.keys(map).length) delete obj[key]; render(); UI.changed(); } }, '✕')));
      }
      box.append(h('button', {
        class: 'small', onclick: () => {
          const name = prompt(opts.prompt || 'Nom du compteur (minuscules et _) :', opts.placeholder || 'pommes_rapportees');
          if (!name) return;
          const m = obj[key] = obj[key] || {};
          if (!(name in m)) m[name] = opts.def ?? 1;
          render();
          UI.changed();
        },
      }, '+ ' + (opts.addLabel || 'Ajouter un compteur')));
    };
    render();
    return box;
  };
  UI.CONDITION_KEYS = CONDITIONS.map(c => c[0]);

  /** Éditeur de condition, écrite dans parent[key] (table supprimée si vide). */
  UI.condition = function (parent, key, label = 'Condition') {
    const box = h('div', { class: 'condition' });
    const render = () => {
      const cond = parent[key] || {};
      box.innerHTML = '';
      const rows = Object.keys(cond);
      box.append(h('div', { class: 'cond-title' }, label, rows.length ? '' : h('span', { class: 'muted' }, ' : toujours')));
      for (const k of rows) {
        const def = CONDITIONS.find(c => c[0] === k);
        let input;
        if (!def) input = h('span', { class: 'muted' }, 'clé inconnue, gardée telle quelle : ' + JSON.stringify(cond[k]));
        else if (def[2] === 'compteurs') input = UI.counters(cond, k, { addLabel: 'Ajouter', def: 1 });
        else if (def[2] === 'amitie') input = UI.counters(cond, k, { addLabel: 'Ajouter un PNJ', def: 1, placeholder: 'marcel', prompt: 'Nom du fichier du PNJ :' });
        else if (def[2] === 'nombre') input = h('input', { type: 'number', min: 0, class: 'num', value: cond[k], oninput: e => { cond[k] = Number(e.target.value || 0); UI.changed(); } });
        else if (def[2] === 'moment' || def[2] === 'meteo') {
          const opts = def[2] === 'moment' ? ['jour', 'nuit'] : ['clair', 'pluie', 'orage'];
          input = h('select', { onchange: e => { cond[k] = e.target.value; UI.changed(); } }, opts.map(o => h('option', { value: o, selected: cond[k] === o }, o)));
        } else {
          const value = Array.isArray(cond[k]) ? cond[k].join(', ') : (cond[k] ?? '');
          input = h('input', {
            type: 'text', value, placeholder: def[3] || 'un ou plusieurs, séparés par des virgules',
            oninput: e => {
              const parts = e.target.value.split(',').map(s => s.trim()).filter(Boolean);
              cond[k] = parts.length > 1 ? parts : (parts[0] ?? '');
              UI.changed();
            },
          });
        }
        box.append(h('div', { class: 'cond-row' }, h('span', { class: 'cond-key' }, def ? def[1] : k), input,
          h('button', { class: 'icon danger', title: 'Retirer', onclick: () => { delete cond[k]; if (!Object.keys(cond).length) delete parent[key]; render(); UI.changed(); } }, '✕')));
      }
      const free = CONDITIONS.filter(c => !(c[0] in cond));
      if (free.length) {
        box.append(h('select', {
          class: 'small', onchange: e => {
            if (!e.target.value) return;
            const c = CONDITIONS.find(x => x[0] === e.target.value);
            parent[key] = parent[key] || {};
            parent[key][c[0]] = c[0] === 'heure' ? '8-18' : c[2] === 'compteurs' ? { nom_du_compteur: 1 } : c[2] === 'amitie' ? { id_du_pnj: 1 } : c[2] === 'nombre' ? 1 : c[2] === 'moment' ? 'jour' : c[2] === 'meteo' ? 'clair' : '';
            render();
            UI.changed();
          },
        }, h('option', { value: '' }, '+ Ajouter une condition…'), free.map(c => h('option', { value: c[0] }, c[1]))));
      }
    };
    render();
    return box;
  };

  // ---------- Actions (en quittant une page, en prenant un choix, à l'ouverture) ----------

  UI.actions = function (obj) {
    // Escorte, amitié, animation : il faut un PNJ ; partir et épreuve : un PNJ de passage (gardés s'ils sont déjà dans le fichier)
    const npc = !!App.editor && App.editor.kind === 'pnj', passing = npc && !!App.model.rencontre;
    const lists = [['tag', 'Donner les tags'], ['retirer_tag', 'Retirer les tags'], ['commandes', 'Commandes (serveur ; {joueur} = pseudo)']];
    const texts = [
      ['donner_aventure', 'Donner l\'aventure', 'id de l\'aventure'],
      ['avancer', 'Faire avancer', 'aventure.etape'],
      ['choisir', 'Choix d\'aventure', 'aventure.choix'],
      ['animation', 'Animation du PNJ (jouée à l\x27affichage de la page, ou au choix)', 'win, lose, send_out… (Pokémon : cry, physical…)'],
      ['guide', 'Débloquer la page du Guide', 'id de la page'],
    ].filter(([k]) => k !== 'animation' || npc || obj.animation);
    const more = [
      ['scene', 'Jouer une scène (dialogue fermé)', 'arrivee'],
      ['temple', 'Faire entrer dans un temple', 'id du temple'],
      ['enquete', 'Ouvrir une enquête', 'peluches_rangees'],
      ['indice', 'Noter un indice d\'enquête', 'enquete.indice'],
    ];
    return h('div', { class: 'actions' },
      texts.map(([k, l, p]) => UI.field(l, k === 'animation'
        ? h('span', {}, h('input', { type: 'text', list: 'animations-connues', value: obj[k] ?? '', placeholder: p,
            oninput: e => { UI.set(obj, k, e.target.value.trim()); } }),
          h('datalist', { id: 'animations-connues' }, ['win', 'lose', 'send_out', 'recall', 'punch_left', 'punch_right', 'cry', 'physical', 'special', 'status']
            .map(a => h('option', { value: a }))))
        : UI.text(obj, k, { placeholder: p }))),
      h('div', { class: 'grid2' }, more.map(([k, l, p]) => UI.field(l, UI.text(obj, k, { placeholder: p })))),
      passing || obj.partir !== undefined || obj.epreuve !== undefined ? h('div', { class: 'grid2' },
        UI.field('PNJ de passage : il s\'en va', UI.check(obj, 'partir', false), 'La rencontre est finie et compte pour la journée.'),
        UI.field('PNJ de passage : son épreuve commence', UI.check(obj, 'epreuve', false))) : null,
      h('div', { class: 'grid2' },
        UI.field('Donner des objets', UI.lines(obj, 'donner', { addLabel: 'Ajouter', placeholder: 'cobblemon:rare_candy|3' })),
        UI.field('Reprendre des objets (tout ou rien)', UI.lines(obj, 'prendre', { addLabel: 'Ajouter', placeholder: 'minecraft:apple|3 ou #minecraft:logs|10' }),
          'S\x27il en manque, rien n\x27est repris et les autres actions ne sont pas faites. Mettre la même condition « a sur lui l\x27objet » sur le choix.')),
      h('div', { class: 'grid2' },
        UI.field('Points pour l\x27équipe du joueur', UI.number(obj, 'points', { placeholder: '0' })),
        npc || obj.amitie !== undefined ? UI.field('Amitié gagnée avec ce PNJ', UI.number(obj, 'amitie', { placeholder: '0', step: 1 }), 'Négatif = perdue. Il lui faut la section « Amitié et cadeaux ».') : null),
      h('div', { class: 'grid3' },
        UI.field('Son (pour le joueur, depuis le PNJ)', UI.text(obj, 'son', { placeholder: 'minecraft:entity.villager.yes' }),
          'Joué avec l\x27animation : à l\x27affichage de la page, ou au choix.'),
        npc ? UI.field('Icône au-dessus de sa tête', UI.select(obj, 'emote', UI.EMOTES, '')) : null,
        UI.field('Effet d\x27écran', UI.select(obj, 'effet', [['', 'aucun'], ['fondu', 'fondu au noir'], ['flash', 'flash blanc'], ['tremblement', 'tremblement']], '')),
        !npc && obj.suivre === undefined ? null : UI.field('Escorte', h('select', {
          onchange: e => { const v = e.target.value; if (v === '') delete obj.suivre; else obj.suivre = v === 'oui'; UI.changed(); },
        }, [['', '(rien)'], ['oui', 'le PNJ suit le joueur'], ['non', 'il arrête et rentre']]
          .map(([v, l]) => h('option', { value: v, selected: v === (obj.suivre === true ? 'oui' : obj.suivre === false ? 'non' : '') }, l))),
          'Escorte personnelle : une copie du PNJ, que seul ce joueur voit, le suit ; le vrai PNJ reste à sa place.')),
      h('div', { class: 'grid2' },
        UI.field('Ajouter aux compteurs du joueur', UI.counters(obj, 'compteur', { def: 1 }), 'Nombre négatif pour retirer. {compteur:nom} affiche sa valeur dans un texte.'),
        UI.field('Mettre les compteurs à', UI.counters(obj, 'compteur_fixer', { def: 0 }))),
      lists.map(([k, l]) => UI.field(l, UI.lines(obj, k, { addLabel: 'Ajouter', placeholder: k === 'commandes' ? 'columbina … {joueur}' : 'nom_du_tag' }))));
  };

  /** Bloc repliable. */
  UI.details = function (title, content, open = false, extraClass = '') {
    return h('details', { class: 'block ' + extraClass, open }, h('summary', {}, title), h('div', { class: 'block-body' }, content));
  };

  /** Petits outils de liste d'objets (pages, choix, notes…). */
  UI.move = function (list, i, delta) {
    const j = i + delta;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    UI.rerender();
    UI.changed();
  };
  UI.remove = function (list, i, what) {
    if (!confirm(`Supprimer ${what} ?`)) return;
    list.splice(i, 1);
    UI.rerender();
    UI.changed();
  };
})();
