/* Демо-сайт «Полезное питание» — рендер из demo/data.js (обычный JS, без сборки) */

const D = window.SITE_DATA;
const app = document.getElementById('app');

const esc = (s) =>
  String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));

const bg = (url) =>
  url ? `style="background-image:url('${String(url).replace(/'/g, '%27')}')"` : '';

const num = (v) => (v == null ? '—' : String(v).replace('.', ','));

const categorySet = (items) => {
  const set = new Set();
  items.forEach((i) => (i.categories || []).forEach((c) => set.add(c)));
  return [...set].sort((a, b) => a.localeCompare(b, 'ru'));
};

const state = {
  recipes: { q: '', cat: 'Все' },
  products: { q: '', cat: 'Все' },
};

function matches(item, st) {
  const q = st.q.trim().toLowerCase();
  const byCat = st.cat === 'Все' || (item.categories || []).includes(st.cat);
  const byQ =
    !q ||
    item.title.toLowerCase().includes(q) ||
    (item.excerpt || '').toLowerCase().includes(q) ||
    (item.categories || []).join(' ').toLowerCase().includes(q);
  return byCat && byQ;
}

/* ----------------------------- главная ----------------------------- */

function viewHome() {
  const withPhoto = D.recipes.find((r) => r.image);
  const featured = D.recipes.slice(0, 6);

  return `
  <div class="wrap">
    <section class="hero">
      <div>
        <h1>Полезное питание</h1>
        <p>Рецепты, продукты и калорийность — сайт и мобильное приложение.
           Данные восстановлены из резервной копии WordPress и собраны в статическую демо-версию.</p>
        <a class="btn" href="#/recipes">Смотреть рецепты</a>
        <a class="btn ghost" href="#/products">Каталог продуктов</a>
        <div class="hero-stats" style="margin-top:26px">
          <div class="hero-stat"><b>${D.recipes.length}</b><span>рецептов</span></div>
          <div class="hero-stat"><b>${D.products.length}</b><span>продуктов</span></div>
          <div class="hero-stat"><b>${D.pages.length}</b><span>страниц</span></div>
        </div>
      </div>
      <div class="hero-art" ${bg(withPhoto ? withPhoto.image : '')}></div>
    </section>

    <h2>Свежие рецепты</h2>
    <div class="grid">${featured.map(cardRecipe).join('')}</div>
  </div>`;
}

/* ----------------------------- рецепты ----------------------------- */

function cardRecipe(r) {
  return `
  <a class="card" href="#/recipe/${r.id}">
    <div class="card-img" ${bg(r.image)}>${r.image ? '' : '🥣'}</div>
    <div class="card-body">
      <div class="card-title">${esc(r.title)}</div>
      <div class="card-text">${esc((r.excerpt || '').slice(0, 110))}${(r.excerpt || '').length > 110 ? '…' : ''}</div>
      ${r.nutrition.kcal != null
        ? `<div class="kbju">
             <span><b>${num(r.nutrition.kcal)}</b> ккал</span>
             <span>Б <b>${num(r.nutrition.protein)}</b></span>
             <span>Ж <b>${num(r.nutrition.fat)}</b></span>
             <span>У <b>${num(r.nutrition.carbs)}</b></span>
           </div>`
        : ''}
      <div class="card-tags">${(r.categories || []).map((c) => `<span class="tag">${esc(c)}</span>`).join('')}</div>
    </div>
  </a>`;
}

function viewRecipes() {
  const cats = ['Все', ...categorySet(D.recipes)];
  const items = D.recipes.filter((r) => matches(r, state.recipes));

  return `
  <div class="wrap">
    <h1>Рецепты</h1>
    <p class="sub">${D.recipes.length} рецептов с составом, калорийностью и пошаговым приготовлением.</p>
    <div class="toolbar">
      <div class="chips">
        ${cats.map((c) => `<button class="chip ${state.recipes.cat === c ? 'active' : ''}" data-chat="${esc(c)}">${esc(c)}</button>`).join('')}
      </div>
      <input class="search" id="rq" placeholder="Поиск по рецептам…" value="${esc(state.recipes.q)}">
    </div>
    <div class="grid" id="rgrid">
      ${items.length ? items.map(cardRecipe).join('') : '<div class="empty">Ничего не нашлось</div>'}
    </div>
  </div>`;
}

function viewRecipe(id) {
  const r = D.recipes.find((x) => x.id === Number(id));
  if (!r) return `<div class="wrap"><div class="empty">Рецепт не найден</div></div>`;

  const firstP = /<p[^>]*>([\s\S]*?)<\/p>/i.exec(r.content || '');
  const intro = firstP ? firstP[1].replace(/<[^>]+>/g, '').trim() : r.excerpt;

  return `
  <div class="wrap">
    <a class="back" href="#/recipes">← Все рецепты</a>
    <div class="article">
      <div class="article-img" ${bg(r.image)}></div>
      <div>
        <h1>${esc(r.title)}</h1>
        <div class="card-tags" style="margin-bottom:6px">
          ${(r.categories || []).map((c) => `<span class="tag">${esc(c)}</span>`).join('')}
          <span class="tag" style="background:#f6efe4;color:#8a6134">${esc(r.date)}</span>
        </div>

        <div class="nutrition">
          <div><b>${num(r.nutrition.kcal)}</b><span>ккал</span></div>
          <div><b>${num(r.nutrition.protein)}</b><span>белки</span></div>
          <div><b>${num(r.nutrition.fat)}</b><span>жиры</span></div>
          <div><b>${num(r.nutrition.carbs)}</b><span>углеводы</span></div>
        </div>

        ${intro ? `<div class="panel"><div class="prose"><p>${esc(intro)}</p></div></div>` : ''}
      </div>
    </div>

    <div class="article" style="margin-top:6px">
      <div>
        ${r.ingredients.length
          ? `<div class="panel"><h3>Ингредиенты</h3><ul class="ingredients">
               ${r.ingredients.map((i) => `<li>${esc(i)}</li>`).join('')}
             </ul></div>`
          : ''}
      </div>
      <div>
        ${r.steps.length
          ? `<div class="panel"><h3>Приготовление</h3><ol class="steps">
               ${r.steps.map((s) => `<li>${esc(s.replace(/^\d+[.)]\s*/, ''))}</li>`).join('')}
             </ol></div>`
          : `<div class="panel"><h3>Приготовление</h3><div class="prose">${r.content}</div></div>`}
      </div>
    </div>
  </div>`;
}

/* ----------------------------- продукты ----------------------------- */

function cardProduct(p) {
  return `
  <a class="card" href="#/product/${p.id}">
    <div class="card-img" ${bg(p.image)}>${p.image ? '' : '🍏'}</div>
    <div class="card-body">
      <div class="card-title">${esc(p.title)}</div>
      <div class="kbju">
        <span><b>${num(p.kcal)}</b> ккал</span>
        <span>Б <b>${num(p.protein)}</b></span>
        <span>Ж <b>${num(p.fat)}</b></span>
        <span>У <b>${num(p.carbs)}</b></span>
      </div>
      <div class="card-tags">${(p.categories || []).map((c) => `<span class="tag">${esc(c)}</span>`).join('')}</div>
    </div>
  </a>`;
}

function viewProducts() {
  const cats = ['Все', ...categorySet(D.products)];
  const items = D.products.filter((p) => matches(p, state.products));

  return `
  <div class="wrap">
    <h1>Продукты</h1>
    <p class="sub">Каталог продуктов с пищевой ценностью на 100 г и полезными свойствами.</p>
    <div class="toolbar">
      <div class="chips">
        ${cats.map((c) => `<button class="chip ${state.products.cat === c ? 'active' : ''}" data-pcat="${esc(c)}">${esc(c)}</button>`).join('')}
      </div>
      <input class="search" id="pq" placeholder="Поиск по продуктам…" value="${esc(state.products.q)}">
    </div>
    <div class="grid" id="pgrid">
      ${items.length ? items.map(cardProduct).join('') : '<div class="empty">Ничего не нашлось</div>'}
    </div>
  </div>`;
}

function viewProduct(id) {
  const p = D.products.find((x) => x.id === Number(id));
  if (!p) return `<div class="wrap"><div class="empty">Продукт не найден</div></div>`;

  return `
  <div class="wrap">
    <a class="back" href="#/products">← Все продукты</a>
    <div class="article">
      <div class="article-img" ${bg(p.image)}></div>
      <div>
        <h1>${esc(p.title)}</h1>
        <div class="card-tags">
          ${(p.categories || []).map((c) => `<span class="tag">${esc(c)}</span>`).join('')}
        </div>

        <div class="nutrition">
          <div><b>${num(p.kcal)}</b><span>ккал</span></div>
          <div><b>${num(p.protein)}</b><span>белки</span></div>
          <div><b>${num(p.fat)}</b><span>жиры</span></div>
          <div><b>${num(p.carbs)}</b><span>углеводы</span></div>
        </div>

        <div class="panel">
          <h3>Пищевая ценность</h3>
          <div class="info-row"><span>Калорийность</span>${num(p.kcal)} ккал</div>
          <div class="info-row"><span>Белки</span>${num(p.protein)} г</div>
          <div class="info-row"><span>Жиры</span>${num(p.fat)} г</div>
          <div class="info-row"><span>Углеводы</span>${num(p.carbs)} г</div>
          <div class="info-row"><span>Сезон</span>${esc(p.season || '—')}</div>
        </div>
      </div>
    </div>

    <div class="article" style="margin-top:6px">
      <div class="panel">
        <h3>Польза</h3>
        <div class="facts">${esc(p.benefits || '—')}</div>
      </div>
      <div class="panel">
        <h3>Противопоказания</h3>
        <div class="facts">${esc(p.contraindications || '—')}</div>
      </div>
    </div>
  </div>`;
}

/* ----------------------------- страницы ----------------------------- */

function viewPages() {
  return `
  <div class="wrap">
    <h1>О проекте</h1>
    <p class="sub">Страницы, которые были на сайте.</p>
    <div class="grid">
      ${D.pages.map((p) => `
        <a class="card" href="#/page/${p.id}">
          <div class="card-img">📄</div>
          <div class="card-body"><div class="card-title">${esc(p.title)}</div></div>
        </a>`).join('')}
    </div>
  </div>`;
}

function viewPage(id) {
  const p = D.pages.find((x) => x.id === Number(id));
  if (!p) return `<div class="wrap"><div class="empty">Страница не найдена</div></div>`;
  return `
  <div class="wrap">
    <a class="back" href="#/pages">← Все страницы</a>
    <h1>${esc(p.title)}</h1>
    <div class="panel prose">${p.content || '<p>Пусто</p>'}</div>
  </div>`;
}

/* ----------------------------- роутер ----------------------------- */

function setActiveNav(route) {
  const base = String(route || '').split('/')[0];
  document.querySelectorAll('.topbar nav a').forEach((a) => {
    const href = a.getAttribute('href').replace(/^#\//, '');
    a.classList.toggle('active', href === base);
  });
}

function render() {
  const hash = location.hash.replace(/^#\/?/, '');
  const [route, arg] = hash.split('/');
  let html = '';

  if (!route) html = viewHome();
  else if (route === 'recipes') html = viewRecipes();
  else if (route === 'recipe') html = viewRecipe(arg);
  else if (route === 'products') html = viewProducts();
  else if (route === 'product') html = viewProduct(arg);
  else if (route === 'pages') html = viewPages();
  else if (route === 'page') html = viewPage(arg);
  else html = `<div class="wrap"><div class="empty">Страница не найдена</div></div>`;

  app.innerHTML = html;
  setActiveNav(route ? route + '/' : '');
  window.scrollTo(0, 0);

  // фильтры
  app.querySelectorAll('[data-chat]').forEach((b) =>
    b.addEventListener('click', () => { state.recipes.cat = b.dataset.chat; rerenderKeepScroll(); })
  );
  app.querySelectorAll('[data-pcat]').forEach((b) =>
    b.addEventListener('click', () => { state.products.cat = b.dataset.pcat; rerenderKeepScroll(); })
  );

  const rq = document.getElementById('rq');
  if (rq) rq.addEventListener('input', () => {
    state.recipes.q = rq.value;
    const items = D.recipes.filter((r) => matches(r, state.recipes));
    document.getElementById('rgrid').innerHTML =
      items.length ? items.map(cardRecipe).join('') : '<div class="empty">Ничего не нашлось</div>';
  });

  const pq = document.getElementById('pq');
  if (pq) pq.addEventListener('input', () => {
    state.products.q = pq.value;
    const items = D.products.filter((p) => matches(p, state.products));
    document.getElementById('pgrid').innerHTML =
      items.length ? items.map(cardProduct).join('') : '<div class="empty">Ничего не нашлось</div>';
  });
}

let scrollY = 0;
function rerenderKeepScroll() {
  scrollY = window.scrollY;
  render();
  window.scrollTo(0, scrollY);
}

window.addEventListener('hashchange', render);
render();
