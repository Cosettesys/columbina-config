// L'appli : choix du type de fichier, ouverture (glisser-déposer ou bouton), création, aperçu, vérifications,
// téléchargement, et brouillon gardé dans le navigateur.
(function () {
  const { h } = UI;
  const App = { model: null, id: '', editor: null };
  window.App = App;
  const DRAFT = 'editeur-poketopia-brouillon';

  const $ = s => document.querySelector(s);

  function editorFor(kind) {
    return window.Editors[kind];
  }

  // ---------- Rendu ----------

  /**
   * Clé stable d'un bloc repliable : les titres de ses blocs parents et le sien, sans les numéros ni les compteurs
   * entre parenthèses (« Achat, page 1 (3 / 27) » → « Achat, page # »), plus sa place parmi ses voisins de même titre.
   */
  function blockKey(d, form) {
    const parts = [];
    for (let e = d; e && e !== form; e = e.parentElement) {
      if (e.tagName !== 'DETAILS') continue;
      const title = el => (el.querySelector(':scope > summary')?.textContent || '').replace(/\(.*?\)/g, '').replace(/\d+/g, '#').trim();
      const own = title(e);
      const twins = [...e.parentElement.children].filter(c => c.tagName === 'DETAILS' && title(c) === own);
      parts.unshift(own + '@' + twins.indexOf(e));
    }
    return parts.join(' > ');
  }

  function render() {
    const form = $('#form');
    // État ouvert / fermé des blocs, relevé AVANT de vider le formulaire, pour le remettre après le redessin
    const openState = new Map();
    form.querySelectorAll('details').forEach(d => openState.set(blockKey(d, form), d.open));
    form.innerHTML = '';
    if (!App.model) {
      form.append(h('div', { class: 'empty' },
        h('h2', {}, 'Glisse un fichier .toml ou .json ici'),
        h('p', {}, 'ou utilise « Ouvrir un fichier », ou crée un nouveau fichier avec « Nouveau ».'),
        h('p', { class: 'muted' }, 'Rien n\'est envoyé nulle part : tout reste dans ton navigateur.')));
      refresh();
      return;
    }
    const scrollY = window.scrollY;
    form.append(...App.editor.render(App.model).flat().filter(Boolean));
    // Chaque bloc reprend son état d'avant ; un bloc nouveau garde son état par défaut
    form.querySelectorAll('details').forEach(d => {
      const key = blockKey(d, form);
      if (openState.has(key)) d.open = openState.get(key);
    });
    window.scrollTo(0, scrollY);
    refresh();
  }
  UI.rerender = render;

  /** Format du fichier : TOML (par défaut) ou JSON (événements, titres). */
  function format(editor) {
    return editor && editor.format === 'json' ? 'json' : 'toml';
  }

  function serialized() {
    if (!App.model) return '';
    const data = App.editor.beforeWrite ? App.editor.beforeWrite(App.model) : App.model;
    if (format(App.editor) === 'json') return JSON.stringify(clean(data), null, 2) + '\n';
    return TOMLWrite(clean(data), `${App.editor.label} « ${App.id} » (écrit avec l'éditeur POKETOPIA)`);
  }

  /** Retire ce qui est vide (listes, tables) pour un fichier propre. */
  function clean(v) {
    if (Array.isArray(v)) return v.map(clean);
    if (v && typeof v === 'object') {
      const out = {};
      for (const [k, x] of Object.entries(v)) {
        const c = clean(x);
        if (c === undefined || c === null) continue;
        if (Array.isArray(c) && c.length === 0) continue;
        if (c && typeof c === 'object' && !Array.isArray(c) && Object.keys(c).length === 0) continue;
        out[k] = c;
      }
      return out;
    }
    return v;
  }

  let refreshTimer = null;
  function refresh() {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => {
      $('#preview').textContent = serialized();
      const problems = App.model ? App.editor.check(App.model, App.id) : [];
      const box = $('#problems');
      box.innerHTML = '';
      if (!App.model) return;
      if (!problems.length) box.append(h('div', { class: 'ok' }, '✔ Aucun problème trouvé.'));
      for (const p of problems) box.append(h('div', { class: p.level }, (p.level === 'error' ? '✖ ' : '⚠ ') + p.text));
      $('#download').disabled = problems.some(p => p.level === 'error');
      saveDraft();
    }, 120);
  }
  UI.changed = refresh;

  // ---------- Fichiers ----------

  function load(kind, model, id) {
    App.editor = editorFor(kind);
    App.model = App.editor.afterRead ? App.editor.afterRead(model) : model;
    App.id = id;
    $('#kind').value = kind;
    $('#file-id').value = id;
    $('#ext').textContent = '.' + format(App.editor);
    $('#folder').textContent = App.editor.folder;
    $('#form').innerHTML = ''; // nouveau fichier : les blocs repartent de leur état par défaut
    render();
  }

  /** Devine le type d'un fichier ouvert. */
  function guessKind(model, json) {
    if (json) {
      for (const e of Object.values(window.Editors)) if (e.format === 'json' && e.recognize && e.recognize(model)) return e.kind;
      return null;
    }
    if (Array.isArray(model.capsule)) return 'capsules';
    if (Array.isArray(model.porte)) return 'portes';
    if (['trainee', 'aura', 'capture', 'teleport', 'tenue', 'cadre', 'grade', 'intro'].some(k => Array.isArray(model[k]))) return 'garde_robe';
    if (Array.isArray(model.lot) || Array.isArray(model.rarete)) return 'gacha';
    if (Array.isArray(model.plan) || Array.isArray(model.acteur)) return 'scene';
    if (['indice', 'deduction', 'suspect'].some(k => Array.isArray(model[k]))) return 'enquete';
    if (Array.isArray(model.mission)) return 'expeditions';
    if (Array.isArray(model.palier) || Array.isArray(model.source)) return 'passe';
    if ('modele' in model || 'legendaire' in model) return 'temple'; // avant « aventure » : un temple a aussi des étapes
    if (Array.isArray(model.quete)) return 'quetes_tirees';
    if (Array.isArray(model.etape)) return 'aventure';
    if (Array.isArray(model.defi)) return 'defis';
    if (typeof model.texte === 'string' && 'titre' in model && !('nom' in model)) return 'wiki';
    if ('page' in model || 'apparence' in model || 'combat' in model || 'nom' in model) return 'pnj';
    return $('#kind').value;
  }

  function open(file) {
    const reader = new FileReader();
    reader.onload = () => {
      let model;
      const json = /\.json$/i.test(file.name);
      try {
        model = json ? JSON.parse(String(reader.result)) : TOML.parse(String(reader.result));
      } catch (e) {
        alert(`Ce fichier n'est pas un ${json ? 'JSON' : 'TOML'} valide :\n` + e.message);
        return;
      }
      const kind = guessKind(model, json);
      if (!kind) {
        alert('Ce fichier JSON n\'est pas reconnu (boutique, barèmes, quiz, tournoi, boss rush, raids, donjons, titres, chemins des ligues ou actions de terrain).');
        return;
      }
      const id = file.name.replace(/\.(toml|json)$/i, '');
      if (App.model && !confirm('Remplacer le fichier en cours par « ' + file.name + ' » ?')) return;
      load(kind, model, id);
    };
    reader.readAsText(file, 'utf-8');
  }

  function download() {
    const blob = new Blob([serialized()], { type: (format(App.editor) === 'json' ? 'application/json' : 'application/toml') + ';charset=utf-8' });
    const a = h('a', { href: URL.createObjectURL(blob), download: (App.id || 'sans_nom') + '.' + format(App.editor) });
    document.body.append(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  function saveDraft() {
    try {
      if (App.model) localStorage.setItem(DRAFT, JSON.stringify({ kind: App.editor.kind, id: App.id, model: App.model }));
    } catch { /* stockage plein ou interdit : tant pis */ }
  }

  // ---------- Démarrage ----------

  function init() {
    const kinds = Object.values(window.Editors);
    const groups = new Map();
    for (const e of kinds) {
      const g = e.group || 'Fichiers';
      if (!groups.has(g)) groups.set(g, h('optgroup', { label: g }));
      groups.get(g).append(h('option', { value: e.kind }, e.label));
    }
    $('#kind').append(...groups.values());

    // Thème : sombre par défaut, gardé dans le navigateur
    const THEME = 'editeur-poketopia-theme';
    const applyTheme = t => {
      document.documentElement.dataset.theme = t;
      $('#theme').textContent = t === 'dark' ? '☀ Clair' : '☾ Sombre';
    };
    const stored = (() => { try { return localStorage.getItem(THEME); } catch { return null; } })();
    applyTheme(stored || 'dark');
    $('#theme').onclick = () => {
      const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(THEME, t); } catch { /* stockage interdit : le thème ne sera pas gardé */ }
      applyTheme(t);
    };
    $('#new').onclick = () => {
      const editor = editorFor($('#kind').value);
      if (App.model && !confirm('Commencer un nouveau fichier ? Le fichier en cours sera perdu s\'il n\'a pas été téléchargé.')) return;
      load(editor.kind, editor.blank(), editor.defaultId || 'nouveau_' + editor.kind);
    };
    $('#open').onclick = () => $('#file-input').click();
    $('#file-input').onchange = e => { if (e.target.files[0]) open(e.target.files[0]); e.target.value = ''; };
    $('#download').onclick = download;
    $('#copy').onclick = () => navigator.clipboard.writeText(serialized()).then(() => {
      $('#copy').textContent = 'Copié !';
      setTimeout(() => { $('#copy').textContent = 'Copier'; }, 1200);
    });
    $('#file-id').oninput = e => { App.id = e.target.value.trim(); refresh(); };
    $('#kind').onchange = e => { $('#folder').textContent = editorFor(e.target.value).folder; };
    $('#folder').textContent = kinds[0].folder;

    // Glisser-déposer n'importe où sur la page
    let depth = 0;
    window.addEventListener('dragenter', e => { e.preventDefault(); depth++; document.body.classList.add('dragging'); });
    window.addEventListener('dragleave', () => { if (--depth <= 0) { depth = 0; document.body.classList.remove('dragging'); } });
    window.addEventListener('dragover', e => e.preventDefault());
    window.addEventListener('drop', e => {
      e.preventDefault();
      depth = 0;
      document.body.classList.remove('dragging');
      const file = e.dataTransfer.files[0];
      if (file) open(file);
    });

    // Brouillon de la dernière visite
    try {
      const draft = JSON.parse(localStorage.getItem(DRAFT) || 'null');
      if (draft && editorFor(draft.kind) && confirm(`Reprendre le brouillon « ${draft.id} » de ta dernière visite ?`)) {
        load(draft.kind, draft.model, draft.id);
        return;
      }
    } catch { /* brouillon illisible */ }
    render();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
