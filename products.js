// ─────────────────────────────────────────────────────────
// CATÁLOGO DE PRODUTOS
// Edite esta lista para adicionar, remover ou mudar seus amigurumi.
// Cada produto precisa de: id (único), nome, preco (em reais, número),
// descricao, imagem (caminho do arquivo dentro da pasta /images) e categoria.
//
// Para trocar uma foto: coloque o arquivo dentro da pasta "images"
// e escreva o nome do arquivo no campo "imagem" (ex: "images/coelho.jpg").
// Se o campo "imagem" ficar vazio (""), o site mostra um ícone no lugar.
// ─────────────────────────────────────────────────────────

const PRODUTOS = [
  { id: "p01", nome: "Abelha Amigurumi", preco: 50, categoria: "Amigurumis", descricao: "Amigurumi artesanal feito à mão sob encomenda.", imagem: "" },
  { id: "p02", nome: "Alien mini amigurumi", preco: 50, categoria: "Amigurumis", descricao: "Amigurumi artesanal feito à mão sob encomenda.", imagem: "" },
  { id: "p03", nome: "Bala no Alvo Amigurumi", preco: 130, categoria: "Amigurumis", descricao: "Amigurumi artesanal feito à mão sob encomenda.", imagem: "" },
  { id: "p04", nome: "Bala no alvo mini", preco: 30, categoria: "Amigurumis", descricao: "Amigurumi artesanal feito à mão sob encomenda.", imagem: "" },
  { id: "p05", nome: "Banguela Amigurumi", preco: 80, categoria: "Amigurumis", descricao: "Amigurumi artesanal feito à mão sob encomenda.", imagem: "" },
  { id: "p06", nome: "Blusa infantil", preco: 50, categoria: "Infantil", descricao: "Peça de crochê artesanal feita à mão sob encomenda.", imagem: "" },
  { id: "p07", nome: "Bolsa crochê Rosa", preco: 200, categoria: "Acessórios", descricao: "Peça de crochê artesanal feita à mão sob encomenda.", imagem: "" },
  { id: "p08", nome: "Buzz Lightyear Toy Story Mini Amigurumi", preco: 40, categoria: "Amigurumis", descricao: "Amigurumi artesanal feito à mão sob encomenda.", imagem: "" },
  { id: "p09", nome: "Capa de Botijão", preco: 50, categoria: "Crochê para casa", descricao: "Peça de crochê artesanal feita à mão sob encomenda.", imagem: "" },
  { id: "p10", nome: "Conjunto infantil", preco: 120, categoria: "Infantil", descricao: "Peça de crochê artesanal feita à mão sob encomenda.", imagem: "" },
  { id: "p11", nome: "Corset Crochê", preco: 120, categoria: "Vestuário", descricao: "Peça de crochê artesanal feita à mão sob encomenda.", imagem: "" },
  { id: "p12", nome: "Dinossauro Amigurumi", preco: 130, categoria: "Amigurumis", descricao: "Amigurumi artesanal feito à mão sob encomenda.", imagem: "" },
  { id: "p13", nome: "Garfinho mini amigurumi", preco: 50, categoria: "Amigurumis", descricao: "Amigurumi artesanal feito à mão sob encomenda.", imagem: "" },
  { id: "p14", nome: "Ghostface chaveiro Amigurumi", preco: 25, categoria: "Chaveiros", descricao: "Chaveiro artesanal de crochê feito à mão sob encomenda.", imagem: "" },
  { id: "p15", nome: "Guirlanda vermelha", preco: 40, categoria: "Decoração", descricao: "Peça de crochê artesanal feita à mão sob encomenda.", imagem: "" },
  { id: "p16", nome: "Jardineira Mike Wazowski Infantil", preco: 130, categoria: "Infantil", descricao: "Peça de crochê artesanal feita à mão sob encomenda.", imagem: "" },
  { id: "p17", nome: "Jessie Toy Story mini Amigurumi", preco: 40, categoria: "Amigurumis", descricao: "Amigurumi artesanal feito à mão sob encomenda.", imagem: "" },
  { id: "p18", nome: "Jogo de Banheiro Harmonia 4 peças", preco: 120, categoria: "Crochê para casa", descricao: "Conjunto artesanal de crochê feito à mão sob encomenda.", imagem: "" },
  { id: "p19", nome: "Jogo de Mesa Sousplat 4 Lugares", preco: 200, categoria: "Crochê para casa", descricao: "Conjunto artesanal de crochê feito à mão sob encomenda.", imagem: "" },
  { id: "p20", nome: "Jogo de Mesa Sousplat Tulipa 4 Lugares", preco: 150, categoria: "Crochê para casa", descricao: "Conjunto artesanal de crochê feito à mão sob encomenda.", imagem: "" },
  { id: "p21", nome: "Kit de higiene de bebê crochê", preco: 150, categoria: "Bebê", descricao: "Conjunto artesanal de crochê feito à mão sob encomenda.", imagem: "" },
  { id: "p22", nome: "Nossa Senhora Aparecida Amigurumi", preco: 120, categoria: "Amigurumis", descricao: "Amigurumi artesanal feito à mão sob encomenda.", imagem: "" },
  { id: "p23", nome: "Pintinho amarelinho chaveiro", preco: 25, categoria: "Chaveiros", descricao: "Chaveiro artesanal de crochê feito à mão sob encomenda.", imagem: "" },
  { id: "p24", nome: "Pluto Amigurumi", preco: 130, categoria: "Amigurumis", descricao: "Amigurumi artesanal feito à mão sob encomenda.", imagem: "" },
  { id: "p25", nome: "Rex mini amigurumi", preco: 50, categoria: "Amigurumis", descricao: "Amigurumi artesanal feito à mão sob encomenda.", imagem: "" },
  { id: "p26", nome: "Saia infantil", preco: 50, categoria: "Infantil", descricao: "Peça de crochê artesanal feita à mão sob encomenda.", imagem: "" },
  { id: "p27", nome: "Senhor batata mini amigurumi", preco: 50, categoria: "Amigurumis", descricao: "Amigurumi artesanal feito à mão sob encomenda.", imagem: "" },
  { id: "p28", nome: "Slinky Amigurumi (Toy Story)", preco: 130, categoria: "Amigurumis", descricao: "Amigurumi artesanal feito à mão sob encomenda.", imagem: "" },
  { id: "p29", nome: "Ursinho Pooh amigurumi", preco: 100, categoria: "Amigurumis", descricao: "Amigurumi artesanal feito à mão sob encomenda.", imagem: "" },
  { id: "p30", nome: "Vasinho de Planta Amigurumi", preco: 30, categoria: "Decoração", descricao: "Amigurumi artesanal feito à mão sob encomenda.", imagem: "" },
  { id: "p31", nome: "Woody Toy Story Mini Amigurumi", preco: 40, categoria: "Amigurumis", descricao: "Amigurumi artesanal feito à mão sob encomenda.", imagem: "" },
];
