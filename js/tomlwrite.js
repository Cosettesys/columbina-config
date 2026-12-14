// Écriture TOML lisible, dans le style des fichiers du serveur :
// - valeurs simples d'abord, puis sous-tables, puis tableaux de tables ([[page]], [[page.choix]] indentés) ;
// - petites tables en ligne (si = { tag = "x" }, iv = { pv = 31 }) ;
// - listes de textes longues : un élément par ligne ;
// - « debut » et « puis » (listes de branches) : tableau de tables en ligne.
(function () {
  const INLINE_ARRAY_KEYS = new Set(['debut', 'puis', 'paliers', 'morceaux']);
  /** Tables toujours écrites en section ([interpelle], [etape.vague]…), même assez courtes pour tenir sur une ligne. */
  const SECTION_KEYS = new Set(['amitie', 'interpelle', 'rencontre', 'epreuve', 'vague', 'modele', 'entree', 'legendaire', 'fin', 'xp_bonus', 'reflexe']);

  function key(k) {
    return /^[A-Za-z0-9_-]+$/.test(k) ? k : JSON.stringify(k);
  }

  function str(s) {
    let out = '"';
    for (const c of String(s)) {
      const code = c.codePointAt(0);
      if (c === '"') out += '\\"';
      else if (c === '\\') out += '\\\\';
      else if (c === '\n') out += '\\n';
      else if (c === '\t') out += '\\t';
      else if (c === '\r') out += '\\r';
      else if (code < 0x20 || code === 0x7f) out += '\\u' + code.toString(16).padStart(4, '0');
      else out += c;
    }
    return out + '"';
  }

  const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date);
  const isPrim = v => v === null || ['string', 'number', 'boolean'].includes(typeof v) || v instanceof Date;

  function prim(v) {
    if (typeof v === 'string') return str(v);
    if (typeof v === 'number') return Number.isFinite(v) ? String(v) : '0';
    if (typeof v === 'boolean') return v ? 'true' : 'false';
    if (v instanceof Date) return v.toISOString();
    return '""';
  }

  // Une valeur écrivable sur une ligne : primitive, liste de primitives, ou table de telles valeurs.
  function inlineable(v, depth = 0) {
    if (isPrim(v)) return true;
    if (Array.isArray(v)) return v.every(x => isPrim(x) || (depth < 2 && isObj(x) && inlineable(x, depth + 1)));
    if (isObj(v)) return depth < 3 && Object.values(v).every(x => inlineable(x, depth + 1));
    return false;
  }

  function inline(v) {
    if (isPrim(v)) return prim(v);
    if (Array.isArray(v)) return '[' + v.map(inline).join(', ') + ']';
    const parts = Object.entries(v).filter(([, x]) => !empty(x)).map(([k, x]) => `${key(k)} = ${inline(x)}`);
    return parts.length ? '{ ' + parts.join(', ') + ' }' : '{}';
  }

  // Valeurs à ne pas écrire : vides ou absentes.
  function empty(v) {
    if (v === undefined || v === null) return true;
    if (typeof v === 'string') return false; // une chaîne vide peut compter (texte = "")
    if (Array.isArray(v)) return v.length === 0;
    if (isObj(v)) return Object.values(v).every(empty);
    return false;
  }

  /** Texte sur plusieurs lignes : entre triples guillemets, comme les pages du Wiki. */
  function multiline(s) {
    const text = String(s).replace(/\r/g, '');
    const body = text.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    return '"""\n' + body + (text.endsWith('\n') ? '' : '\n') + '"""';
  }

  function simpleLine(k, v, indent) {
    if (typeof v === 'string' && v.includes('\n')) return indent + key(k) + ' = ' + multiline(v);
    if (Array.isArray(v) && v.length && v.every(isPrim)) {
      const one = `${key(k)} = [${v.map(prim).join(', ')}]`;
      const long = one.length > 90 || (k === 'texte' && v.length > 1);
      if (!long) return indent + one;
      return indent + `${key(k)} = [\n` + v.map(x => indent + '  ' + prim(x) + ',').join('\n') + '\n' + indent + ']';
    }
    if (Array.isArray(v) && INLINE_ARRAY_KEYS.has(k)) {
      return indent + `${key(k)} = [\n` + v.map(x => indent + '  ' + inline(x) + ',').join('\n') + '\n' + indent + ']';
    }
    return indent + `${key(k)} = ${inline(v)}`;
  }

  function table(obj, path, depth, lines) {
    const indent = '  '.repeat(Math.max(0, depth - 1));
    const subTables = [], tableArrays = [];
    for (const [k, v] of Object.entries(obj)) {
      if (empty(v) && !(typeof v === 'string')) continue;
      if (Array.isArray(v) && v.length && v.every(isObj) && !INLINE_ARRAY_KEYS.has(k)) tableArrays.push([k, v]);
      else if (isObj(v) && (SECTION_KEYS.has(k) || !inlineable(v))) subTables.push([k, v]);
      else lines.push(simpleLine(k, v, indent));
    }
    for (const [k, v] of subTables) {
      lines.push('', '  '.repeat(depth) + `[${[...path, k].map(key).join('.')}]`);
      table(v, [...path, k], depth + 1, lines);
    }
    for (const [k, list] of tableArrays) {
      const childIndent = '  '.repeat(depth);
      for (const item of list) {
        lines.push('', childIndent + `[[${[...path, k].map(key).join('.')}]]`);
        table(item, [...path, k], depth + 1, lines);
      }
    }
  }

  window.TOMLWrite = function (obj, header) {
    const lines = [];
    if (header) for (const h of header.split('\n')) lines.push('# ' + h);
    table(obj, [], 0, lines);
    return lines.join('\n').replace(/^\n+/, '').replace(/\n{3,}/g, '\n\n') + '\n';
  };
})();
