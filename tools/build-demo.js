// Собирает статический демо-сайт из дампа WordPress.
// Результат: demo/data.js + копия картинок не нужна — берём их из site/wp-content/uploads.

const fs = require('fs');
const path = require('path');
const { parseDump } = require('./parse-sql');

const ROOT = path.resolve(__dirname, '..');
const DUMP = path.join(ROOT, 'db', 'healthyfood.sql');
const OUT = path.join(ROOT, 'demo');

const db = parseDump(DUMP);

const posts = db.wp_posts || [];
const postmeta = db.wp_postmeta || [];
const terms = db.wp_terms || [];
const taxonomies = db.wp_term_taxonomy || [];
const relations = db.wp_term_relationships || [];

// post_id -> { meta_key: value }
const metaByPost = new Map();
for (const m of postmeta) {
  if (!metaByPost.has(m.post_id)) metaByPost.set(m.post_id, {});
  metaByPost.get(m.post_id)[m.meta_key] = m.meta_value;
}
const meta = (id) => metaByPost.get(id) || {};

// term_taxonomy_id -> { taxonomy, name }
const taxonomyById = new Map();
for (const tx of taxonomies) {
  const term = terms.find((t) => t.term_id === tx.term_id);
  taxonomyById.set(tx.term_taxonomy_id, { taxonomy: tx.taxonomy, name: term ? term.name : '' });
}

// post_id -> [{ taxonomy, name }]
const termsByPost = new Map();
for (const r of relations) {
  const tx = taxonomyById.get(r.term_taxonomy_id);
  if (!tx || !tx.name) continue;
  if (!termsByPost.has(r.object_id)) termsByPost.set(r.object_id, []);
  termsByPost.get(r.object_id).push(tx);
}
const termsOf = (id, taxonomy) =>
  (termsByPost.get(id) || []).filter((t) => t.taxonomy === taxonomy).map((t) => t.name);

// Картинки копируем внутрь demo/media, чтобы демо было самодостаточным.
const UPLOADS = path.join(ROOT, 'site', 'wp-content', 'uploads');
const MEDIA = path.join(OUT, 'media');
const copied = new Set();

// id -> путь к картинке относительно demo/index.html
function imageOf(postId) {
  const thumbId = Number(meta(postId)._thumbnail_id || 0);
  if (!thumbId) return null;
  const file = meta(thumbId)._wp_attached_file;
  if (!file) return null;
  return copyMedia(file);
}

function copyMedia(relFile) {
  const safe = String(relFile).replace(/\\/g, '/').replace(/^\/+/, '');
  const from = path.join(UPLOADS, safe);
  if (!fs.existsSync(from)) return null;
  if (!copied.has(safe)) {
    const to = path.join(MEDIA, safe);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(from, to);
    copied.add(safe);
  }
  return 'media/' + safe;
}

// Ссылки на старый домен внутри текста → локальные картинки
function rewriteMediaUrls(html) {
  return html.replace(
    /(?:https?:)?\/\/(?:www\.)?healthyfood\.press\/wp-content\/uploads\/([^"'\s)]+)/g,
    (m, rel) => copyMedia(decodeURIComponent(rel)) || m
  );
}

// Убираем блоковые комментарии WordPress и мусорные инлайн-стили
function cleanContent(html) {
  if (!html) return '';
  return rewriteMediaUrls(html)
    .replace(/<!--\s*\/?wp:[\s\S]*?-->/g, '')
    .replace(/<!--\s*\/?gspb[\s\S]*?-->/g, '')
    .replace(/\s*style="[^"]*var\(--wp--[^"]*"/g, '')
    .replace(/\s*class="[^"]*wp-block-[^"]*"/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const stripTags = (html) =>
  String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&laquo;|&raquo;/g, '"')
    .replace(/&mdash;/g, '—')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#\d+;/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const num = (v) => {
  const n = parseFloat(String(v || '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

const published = posts.filter((p) => p.post_status === 'publish');

const recipes = published
  .filter((p) => p.post_type === 'post')
  .map((p) => {
    const m = meta(p.ID);
    const content = cleanContent(p.post_content);
    return {
      id: p.ID,
      title: p.post_title,
      date: (p.post_date || '').slice(0, 10),
      image: imageOf(p.ID),
      categories: termsOf(p.ID, 'category'),
      excerpt: p.post_excerpt ? stripTags(p.post_excerpt) : stripTags(p.post_content).slice(0, 180),
      nutrition: {
        kcal: num(m.recipe_calories),
        protein: num(m.recipe_protein),
        fat: num(m.recipe_fat),
        carbs: num(m.recipe_carbs),
      },
      ingredients: String(m.ingredients || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean),
      steps: String(m.steps || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean),
      content,
    };
  })
  .sort((a, b) => b.id - a.id);

const products = published
  .filter((p) => p.post_type === 'products')
  .map((p) => {
    const m = meta(p.ID);
    return {
      id: p.ID,
      title: p.post_title,
      image: imageOf(p.ID),
      categories: termsOf(p.ID, 'product_category'),
      excerpt: p.post_excerpt ? stripTags(p.post_excerpt) : stripTags(p.post_content).slice(0, 180),
      content: cleanContent(p.post_content),
      kcal: num(m.calories),
      protein: num(m.protein),
      fat: num(m.fats),
      carbs: num(m.carbohydrates),
      season: m.season || '',
      benefits: m.benefits || '',
      contraindications: m.contraindications || '',
    };
  })
  .sort((a, b) => a.title.localeCompare(b.title, 'ru'));

const pages = published
  .filter((p) => p.post_type === 'page')
  .map((p) => ({
    id: p.ID,
    slug: safeDecode(p.post_name),
    title: p.post_title,
    content: cleanContent(p.post_content),
  }));

function safeDecode(s) {
  try { return decodeURIComponent(s || ''); } catch { return s || ''; }
}

const data = {
  generatedAt: new Date().toISOString().slice(0, 10),
  recipes,
  products,
  pages,
};

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(
  path.join(OUT, 'data.js'),
  'window.SITE_DATA = ' + JSON.stringify(data, null, 0) + ';\n',
  'utf8'
);

const totalImages = recipes.filter((r) => r.image).length + products.filter((p) => p.image).length;
console.log('Готово: demo/data.js');
console.log(`  рецептов: ${recipes.length}`);
console.log(`  продуктов: ${products.length}`);
console.log(`  страниц: ${pages.length}`);
console.log(`  с картинкой: ${totalImages}`);
console.log(`  размер data.js: ${(fs.statSync(path.join(OUT, 'data.js')).size / 1024).toFixed(0)} KB`);
