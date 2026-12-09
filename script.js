// ─────────────────────────────────────────────────────────
// Ícone padrão usado quando um produto não tem foto ainda
// ─────────────────────────────────────────────────────────
const ICONE_PADRAO = `
<svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="50" cy="58" r="24" fill="#9B7FBF"/>
  <circle cx="37" cy="36" r="11" fill="#9B7FBF"/>
  <circle cx="63" cy="36" r="11" fill="#9B7FBF"/>
  <circle cx="43" cy="57" r="2.6" fill="#FAF7F3"/>
  <circle cx="57" cy="57" r="2.6" fill="#FAF7F3"/>
  <path d="M45 66c1.8 2.6 8.2 2.6 10 0" stroke="#FAF7F3" stroke-width="2" stroke-linecap="round"/>
</svg>`;

const money = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

// ─────────────────────────────────────────────────────────
// Estoque disponível (buscado do backend). Fica vazio ({}) se
// o banco de dados ainda não estiver configurado — nesse caso
// o site simplesmente não aplica nenhum limite de estoque.
// ─────────────────────────────────────────────────────────
let estoqueDisponivel = {};

async function carregarEstoque() {
  try {
    const resp = await fetch('/api/estoque');
    if (resp.ok) estoqueDisponivel = await resp.json();
  } catch {
    estoqueDisponivel = {};
  }
  renderizarGrid();
}

function disponivelPara(id) {
  // undefined = produto sem controle de estoque cadastrado → sem limite
  return estoqueDisponivel[id];
}

// ─────────────────────────────────────────────────────────
// Estado do carrinho (salvo no navegador da pessoa)
// ─────────────────────────────────────────────────────────
let carrinho = JSON.parse(localStorage.getItem('carrinho') || '{}');

function salvarCarrinho() {
  localStorage.setItem('carrinho', JSON.stringify(carrinho));
  atualizarContadores();
  renderizarCarrinho();
}

function adicionarAoCarrinho(id) {
  const disponivel = disponivelPara(id);
  const jaNoCarrinho = carrinho[id] || 0;

  if (disponivel !== undefined && jaNoCarrinho + 1 > disponivel) {
    alert('Não há mais unidades disponíveis desse item.');
    return;
  }

  carrinho[id] = jaNoCarrinho + 1;
  salvarCarrinho();
}

function mudarQuantidade(id, delta) {
  if (!carrinho[id]) return;
  carrinho[id] += delta;
  if (carrinho[id] <= 0) delete carrinho[id];
  salvarCarrinho();
}

function removerDoCarrinho(id) {
  delete carrinho[id];
  salvarCarrinho();
}

function totalItens() {
  return Object.values(carrinho).reduce((a, b) => a + b, 0);
}

function totalPreco() {
  return Object.entries(carrinho).reduce((soma, [id, qtd]) => {
    const p = PRODUTOS.find(p => p.id === id);
    return soma + (p ? p.preco * qtd : 0);
  }, 0);
}

function atualizarContadores() {
  document.getElementById('cartCount').textContent = totalItens();
  document.getElementById('drawerTotal').textContent = money(totalPreco());
  document.getElementById('checkoutBtn').disabled = totalItens() === 0;
}

// ─────────────────────────────────────────────────────────
// Renderização do catálogo
// ─────────────────────────────────────────────────────────
function categorias() {
  return ['Todos', ...new Set(PRODUTOS.map(p => p.categoria))];
}

let categoriaAtiva = 'Todos';

function renderizarFiltros() {
  const el = document.getElementById('filters');
  if (!el) return;
  el.innerHTML = categorias().map(cat => `
    <button class="filter-chip ${cat === categoriaAtiva ? 'active' : ''}" data-cat="${cat}">
      ${cat}
    </button>
  `).join('');

  el.querySelectorAll('.filter-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      categoriaAtiva = btn.dataset.cat;
      renderizarFiltros();
      renderizarGrid();
    });
  });
}

function renderizarGrid() {
  const el = document.getElementById('grid');
  if (!el) return;
  const lista = categoriaAtiva === 'Todos'
    ? PRODUTOS
    : PRODUTOS.filter(p => p.categoria === categoriaAtiva);

  el.innerHTML = lista.map(p => {
    const disponivel = disponivelPara(p.id);
    const esgotado = disponivel !== undefined && disponivel <= 0;
    return `
    <div class="card">
      <div class="card-media">
        ${p.imagem ? `<img src="${p.imagem}" alt="${p.nome}" loading="lazy">` : ICONE_PADRAO}
        ${esgotado
          ? `<span class="sold-out-tag">Esgotado</span>`
          : `<span class="price-tag">${money(p.preco)}</span>`}
      </div>
      <div class="card-body">
        <div class="card-cat">${p.categoria}</div>
        <div class="card-title">${p.nome}</div>
        <div class="card-desc">${p.descricao}</div>
        <button class="add-btn" data-id="${p.id}" ${esgotado ? 'disabled' : ''}>
          ${esgotado ? 'Esgotado' : 'Adicionar ao carrinho'}
        </button>
      </div>
    </div>
  `;
  }).join('');

  el.querySelectorAll('.add-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      adicionarAoCarrinho(btn.dataset.id);
      btn.textContent = 'Adicionado ✓';
      btn.classList.add('added');
      setTimeout(() => {
        btn.textContent = 'Adicionar ao carrinho';
        btn.classList.remove('added');
      }, 1200);
    });
  });
}

// ─────────────────────────────────────────────────────────
// Renderização do carrinho (painel lateral)
// ─────────────────────────────────────────────────────────
function renderizarCarrinho() {
  const el = document.getElementById('drawerItems');
  const ids = Object.keys(carrinho);

  if (ids.length === 0) {
    el.innerHTML = `<p class="drawer-empty">Seu carrinho está vazio.<br>Escolha um amigurumi para começar 🧶</p>`;
    return;
  }

  el.innerHTML = ids.map(id => {
    const p = PRODUTOS.find(p => p.id === id);
    if (!p) return '';
    const qtd = carrinho[id];
    return `
      <div class="drawer-item">
        <div class="drawer-item-thumb">
          ${p.imagem ? `<img src="${p.imagem}" alt="${p.nome}">` : ICONE_PADRAO}
        </div>
        <div class="drawer-item-info">
          <div class="drawer-item-name">${p.nome}</div>
          <div class="qty-row">
            <button class="qty-btn" type="button" data-id="${id}" data-delta="-1" aria-label="Diminuir quantidade de ${p.nome}">−</button>
            <span aria-live="polite">${qtd}</span>
            <button class="qty-btn" type="button" data-id="${id}" data-delta="1" aria-label="Aumentar quantidade de ${p.nome}">+</button>
            <button class="remove-link" type="button" data-id="${id}">remover</button>
          </div>
        </div>
      </div>
    `;
  }).join('');

  el.querySelectorAll('.qty-btn').forEach(btn => {
    btn.addEventListener('click', () => mudarQuantidade(btn.dataset.id, Number(btn.dataset.delta)));
  });
  el.querySelectorAll('.remove-link').forEach(link => {
    link.addEventListener('click', () => removerDoCarrinho(link.dataset.id));
  });
}

// ─────────────────────────────────────────────────────────
// Abrir / fechar painel do carrinho
// ─────────────────────────────────────────────────────────
const drawer = document.getElementById('drawer');
const overlay = document.getElementById('overlay');
const cartToggle = document.getElementById('cartToggle');

function abrirCarrinho() {
  drawer.classList.add('open');
  overlay.classList.add('open');
  document.body.classList.add('drawer-open');
  drawer.removeAttribute('inert');
  drawer.setAttribute('aria-hidden', 'false');
  cartToggle.setAttribute('aria-expanded', 'true');
  document.getElementById('drawerClose').focus();
}
function fecharCarrinho() {
  drawer.classList.remove('open');
  overlay.classList.remove('open');
  document.body.classList.remove('drawer-open');
  drawer.setAttribute('inert', '');
  drawer.setAttribute('aria-hidden', 'true');
  cartToggle.setAttribute('aria-expanded', 'false');
  cartToggle.focus();
}

cartToggle.addEventListener('click', abrirCarrinho);
document.getElementById('drawerClose').addEventListener('click', fecharCarrinho);
overlay.addEventListener('click', fecharCarrinho);
document.addEventListener('keydown', event => {
  if (!drawer.classList.contains('open')) return;
  if (event.key === 'Escape') {
    fecharCarrinho();
    return;
  }
  if (event.key !== 'Tab') return;

  const focaveis = [...drawer.querySelectorAll('button:not(:disabled), [href], input:not(:disabled), [tabindex]:not([tabindex="-1"])')];
  const primeiro = focaveis[0];
  const ultimo = focaveis[focaveis.length - 1];
  if (!primeiro || !ultimo) return;
  if (event.shiftKey && (document.activeElement === primeiro || !drawer.contains(document.activeElement))) {
    event.preventDefault();
    ultimo.focus();
  } else if (!event.shiftKey && (document.activeElement === ultimo || !drawer.contains(document.activeElement))) {
    event.preventDefault();
    primeiro.focus();
  }
});

// ─────────────────────────────────────────────────────────
// Checkout — chama a função de backend que cria a preferência
// no Mercado Pago e redireciona para o pagamento
// ─────────────────────────────────────────────────────────
document.getElementById('checkoutBtn').addEventListener('click', async () => {
  const btn = document.getElementById('checkoutBtn');
  const itens = Object.entries(carrinho).map(([id, qtd]) => {
    const p = PRODUTOS.find(p => p.id === id);
    return { id: p.id, nome: p.nome, preco: p.preco, quantidade: qtd };
  });

  btn.disabled = true;
  btn.textContent = 'Preparando pagamento...';

  try {
    const resp = await fetch('/api/create-preference', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itens })
    });

    if (resp.status === 409) {
      const erro = await resp.json();
      alert(`"${erro.produto_nome}" agora só tem ${erro.disponivel} unidade(s) disponível(is). Ajuste a quantidade no carrinho.`);
      await carregarEstoque();
      renderizarCarrinho();
      btn.disabled = false;
      btn.textContent = 'Finalizar compra';
      return;
    }

    if (!resp.ok) throw new Error('Falha ao criar o pagamento');

    const data = await resp.json();
    if (data.init_point) {
      window.location.href = data.init_point;
    } else {
      throw new Error('Resposta sem link de pagamento');
    }
  } catch (err) {
    console.error(err);
    alert('Não foi possível iniciar o pagamento agora. Tente novamente em instantes.');
    btn.disabled = false;
    btn.textContent = 'Finalizar compra';
  }
});

// ─────────────────────────────────────────────────────────
// Preenche a seção "Sobre mim" e o botão de WhatsApp com os
// dados definidos no arquivo contato.js
// ─────────────────────────────────────────────────────────
function preencherContato() {
  if (typeof CONTATO === 'undefined') return;

  const textoEl = document.getElementById('sobreTexto');
  if (textoEl) textoEl.textContent = CONTATO.bio;

  const linkInsta = document.getElementById('linkInstagram');
  if (linkInsta) {
    linkInsta.href = CONTATO.instagramUrl;
    document.getElementById('instaTexto').textContent = CONTATO.instagramTexto;
  }

  const linkEmail = document.getElementById('linkEmail');
  if (linkEmail) {
    linkEmail.href = `mailto:${CONTATO.email}`;
    document.getElementById('emailTexto').textContent = CONTATO.email;
  }

  const whatsappBtn = document.getElementById('whatsappFloat');
  if (whatsappBtn) {
    const mensagem = encodeURIComponent(CONTATO.whatsappMensagem || '');
    whatsappBtn.href = `https://wa.me/${CONTATO.whatsapp}?text=${mensagem}`;
  }
}

// ─────────────────────────────────────────────────────────
// Inicialização
// ─────────────────────────────────────────────────────────
preencherContato();
renderizarFiltros();
renderizarGrid();
atualizarContadores();
renderizarCarrinho();
carregarEstoque();
