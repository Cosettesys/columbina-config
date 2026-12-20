// Éditeur des boutiques (shops/<id>.json) : pages d'achat et de vente, 27 articles au plus par page.
(function () {
  const { h } = UI;
  const MAX = 27;
  const AIR = 'minecraft:air';

  /** Prix ou stock : vide dans le formulaire = -1 dans le fichier (pas disponible / illimité). */
  function minusOne(obj, key, placeholder) {
    return h('input', {
      type: 'number', class: 'num', min: 0, step: 1, placeholder,
      value: obj[key] === undefined || obj[key] < 0 ? '' : obj[key],
      oninput: e => { obj[key] = e.target.value === '' ? -1 : Number(e.target.value); UI.changed(); },
    });
  }

  function itemName(id) {
    const base = String(id || '').split('[')[0];
    return (window.LISTES?.objets || []).find(o => o.id === base)?.nom || base || '?';
  }

  function page(p, i, list, buying) {
    p.items = p.items || [];
    const grid = h('div', { class: 'shop-grid' }, p.items.map(it => h('div', {
      class: 'shop-cell' + (it.item === AIR ? ' empty' : ''), title: it.item,
    }, it.item === AIR ? '' : itemName(it.item))));
    return UI.details(`${buying ? 'Achat' : 'Vente'}, page ${i + 1} (${p.items.length} / ${MAX})${p.enabled === false ? ' — masquée' : ''}`, [
      UI.field('Page visible (décocher pour la masquer sans la supprimer)', UI.check(p, 'enabled', true)),
      grid,
      h('div', { class: 'shop-head' }, h('span', {}, 'Objet'), h('span', {}, 'Achat (points)'), h('span', {}, 'Vente (points)'), h('span', {}, 'Stock / jour'), h('span', { title: 'Cœurs d\'amitié avec le marchand pour voir cet article (0 = tout le monde)' }, 'Amis ♥'), h('span', {})),
      p.items.map((it, j) => it.item === AIR
        ? h('div', { class: 'shop-row' }, h('span', { class: 'muted' }, '(case vide)'), h('span', {}), h('span', {}), h('span', {}), h('span', {}),
          h('div', { class: 'row-tools' },
            h('button', { class: 'icon', disabled: j === 0, onclick: () => UI.move(p.items, j, -1) }, '↑'),
            h('button', { class: 'icon danger', onclick: () => { p.items.splice(j, 1); UI.rerender(); UI.changed(); } }, '✕')))
        : h('div', { class: 'shop-row' },
          UI.autoField('objets', it, 'item'),
          minusOne(it, 'buyPrice', 'non'),
          minusOne(it, 'sellPrice', 'non'),
          minusOne(it, 'stock', 'illimité'),
          UI.number(it, 'minHearts', { min: 0, max: 10, step: 1, placeholder: '0' }),
          h('div', { class: 'row-tools' },
            h('button', { class: 'icon', disabled: j === 0, onclick: () => UI.move(p.items, j, -1) }, '↑'),
            h('button', { class: 'icon danger', onclick: () => { p.items.splice(j, 1); UI.rerender(); UI.changed(); } }, '✕')))),
      h('div', { class: 'row-tools', style: 'justify-content:flex-start' },
        h('button', {
          class: 'small', disabled: p.items.length >= MAX,
          onclick: () => { p.items.push({ item: '', buyPrice: buying ? 10 : -1, sellPrice: buying ? -1 : 1, stock: -1 }); UI.rerender(); UI.changed(); },
        }, '+ Ajouter un article'),
        h('button', { class: 'small', disabled: p.items.length >= MAX, onclick: () => { p.items.push({ item: AIR, buyPrice: -1, sellPrice: -1, stock: -1 }); UI.rerender(); UI.changed(); } }, '+ Case vide')),
      h('p', { class: 'help' }, 'Vide = « non » (pas en vente dans ce sens) ou « illimité » (stock). Le stock compte par joueur et par jour. Un objet avec composants s\'écrit comme dans /give : minecraft:enchanted_book[…].'),
      h('div', { class: 'row-tools' },
        h('button', { class: 'small', disabled: i === 0, onclick: () => UI.move(list, i, -1) }, '↑ Monter'),
        h('button', { class: 'small danger', onclick: () => UI.remove(list, i, 'cette page') }, 'Supprimer la page')),
    ], false, 'page');
  }

  function pages(m, key, buying) {
    m[key] = m[key] || [];
    return UI.details(buying ? 'Ce que le joueur achète' : 'Ce que le joueur vend', [
      m[key].map((p, i) => page(p, i, m[key], buying)),
      h('button', { onclick: () => { m[key].push({ enabled: true, items: [] }); UI.rerender(); UI.changed(); } }, '+ Ajouter une page'),
    ], true);
  }

  const Boutique = {
    kind: 'boutique', label: 'Boutique', group: 'Personnages', format: 'json', defaultId: 'nouvelle_boutique',
    folder: 'config/columbina/shops/ (le nom du fichier est l\'identifiant de la boutique)',
    recognize: m => 'buyPages' in m || 'sellPages' in m,
    blank: () => ({ buyPages: [{ enabled: true, items: [{ item: 'cobblemon:poke_ball', buyPrice: 5, sellPrice: -1, stock: -1 }] }], sellPages: [] }),
    render(m) {
      return [
        h('p', { class: 'muted' }, 'Prix en points d\'équipe. Un PNJ ouvre la boutique avec la commande « columbina shop open <nom du fichier> {joueur} ».'),
        UI.details('Amitié avec le marchand (facultatif)', [
          h('p', { class: 'help' }, 'Le PNJ qui tient la boutique (il lui faut une section Amitié). Ses amis paient moins cher, et les articles « Amis ♥ » ne se montrent qu\'à partir de ce nombre de cœurs.'),
          h('div', { class: 'grid2' },
            UI.field('PNJ marchand (id)', UI.text(m, 'npc', { placeholder: 'mme_pingre' })),
            UI.field('Réduction par cœur (%)', UI.number(m, 'discountPerHeart', { min: 0, max: 100, step: 1, placeholder: '0' })),
            UI.field('Réduction maximale (%)', UI.number(m, 'maxDiscount', { min: 0, max: 100, step: 1, placeholder: '50' }))),
        ], !!m.npc),
        pages(m, 'buyPages', true),
        pages(m, 'sellPages', false),
      ];
    },
    beforeWrite(m) {
      // Le mod attend les quatre champs de chaque article : on remet -1 là où rien n'est écrit.
      const out = JSON.parse(JSON.stringify(m));
      for (const k of ['buyPages', 'sellPages']) {
        out[k] = out[k] || [];
        for (const p of out[k]) {
          p.enabled = p.enabled !== false;
          p.items = (p.items || []).map(it => {
            const o = { item: it.item || AIR, buyPrice: it.buyPrice ?? -1, sellPrice: it.sellPrice ?? -1, stock: it.stock ?? -1 };
            if (it.minHearts > 0) o.minHearts = it.minHearts;
            return o;
          });
        }
      }
      return out;
    },
    check(m, id) {
      const out = [], warn = t => out.push({ level: 'warn', text: t }), err = t => out.push({ level: 'error', text: t });
      if (!/^[a-z0-9_]+$/.test(id)) err('Nom du fichier : minuscules, chiffres et _ seulement.');
      for (const [k, label] of [['buyPages', 'Achat'], ['sellPages', 'Vente']]) {
        (m[k] || []).forEach((p, i) => {
          const w = `${label}, page ${i + 1}`;
          if ((p.items || []).length > MAX) err(`${w} : plus de ${MAX} articles.`);
          (p.items || []).forEach((it, j) => {
            if (it.item === AIR) return;
            if (!it.item) { err(`${w}, article ${j + 1} : pas d'objet.`); return; }
            const base = it.item.split('[')[0];
            if (!(window.LISTES?.objets || []).some(o => o.id === base)) warn(`${w} : objet « ${base} » absent des listes.`);
            const buy = it.buyPrice ?? -1, sell = it.sellPrice ?? -1;
            if (k === 'buyPages' && buy < 0) warn(`${w} : « ${itemName(it.item)} » n'a pas de prix d'achat (invisible à l'achat).`);
            if (k === 'sellPages' && sell < 0) warn(`${w} : « ${itemName(it.item)} » n'a pas de prix de vente (invisible à la vente).`);
          });
        });
      }
      return out;
    },
  };

  window.Editors = window.Editors || {};
  window.Editors.boutique = Boutique;
})();
