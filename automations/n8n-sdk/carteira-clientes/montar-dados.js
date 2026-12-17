/* Nó Code "Montar Dados" do workflow Carteira Clientes (Partes 4 e 5 do PLANO). O mesmo texto em duas cadeias:
   a do Recarregar (GET paineis/carteira-dados, responde o JSON) e a da página (GET paineis/carteira, o JSON vai para
   dentro do HTML no lugar de __DADOS__).

   Entra: as linhas da Data Table "Carteira Clientes" ($input), o resultado do Conferir Acesso (__CONFERIR__) e os
   usuários (__USUARIOS__, para a lista de consultores). Sai: UM item { corpo } com o JSON em texto:
     { ok, lido_em, importado_em, eu: { usuario, nome, pode_gravar, pode_trocar_consultor, consultor },
       listas: { canal: [...], ..., consultores: [...] }, campos: [{ col, rot, edit, lista, sug, max, ... }],
       linhas: [[...], ...] }   ← cada linha é um array na ordem de `campos` (encolhe o JSON)
   O "<" vira < no texto: o JSON continua válido e pode ir dentro de um <script> sem fechá-lo. */
/*__CAMPOS__*/
/*__COMUM__*/
const eu = $('__CONFERIR__').first().json;
const usuarios = $('__USUARIOS__').all().map((i) => i.json);
const linhas = $input.all().map((i) => i.json).filter((r) => r && r.cnpj);

const campos = ENVIA.map((c) => {
  const m = { col: c.col, rot: c.rot };
  ['edit', 'lista', 'sug', 'max', 'data', 'num', 'longo', 'controle'].forEach((k) => { if (c[k] !== undefined) m[k] = c[k]; });
  return m;
});
const listas = {};
Object.keys(LISTAS).forEach((k) => { listas[k] = LISTAS[k]; });
listas.consultores = consultoresDe(linhas, usuarios);

let importado = '';
linhas.forEach((r) => { if (txt(r.importado_em) > importado) importado = txt(r.importado_em); });
linhas.sort((a, b) => txt(a.razao_social).localeCompare(txt(b.razao_social), 'pt-BR'));

const dados = {
  ok: true,
  lido_em: agoraBr(),
  importado_em: importado,
  eu: {
    usuario: eu.usuario, nome: eu.nome, pode_gravar: !!eu.pode_gravar,
    pode_trocar_consultor: !!eu.pode_trocar_consultor, consultor: txt(eu.consultor)
  },
  listas: listas,
  campos: campos,
  linhas: linhas.map(paraLinha)
};
return [{ json: { corpo: JSON.stringify(dados).replace(/</g, '\\u003c') } }];
