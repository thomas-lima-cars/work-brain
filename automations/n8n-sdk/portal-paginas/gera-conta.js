/* Gera a linha de uma conta para a Data Table "Acesso Paineis" (opção B).

   node gera-conta.js --usuario bianca --nome Bianca --senha 1234 [--paginas carteira] [--gravar sim]
                      [--trocar nao] [--consultor Bianca] [--ativo sim]
   node gera-conta.js --lote contas.json         (lista de objetos com os mesmos campos; imprime um JSON por linha)
   node gera-conta.js --teste                     (hash de conferência com sal e senha fixos)

   senha_hash = sha256(SAL + usuario + ':' + senha), usuário em minúsculas. O SAL vem de ~/.paineis-n8n.env
   (SAL=...), criado aqui se não existir. Fora do repo, como as chaves do status manual. A senha não é impressa. */
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { sha256 } = require('./sha256');

const ENV = path.join(os.homedir(), '.paineis-n8n.env');

function lerEnv() {
  const v = {};
  if (fs.existsSync(ENV)) {
    fs.readFileSync(ENV, 'utf8').split(/\r?\n/).forEach((l) => {
      const i = l.indexOf('=');
      if (i > 0) v[l.slice(0, i).trim()] = l.slice(i + 1).trim();
    });
  }
  return v;
}

function sal() {
  const v = lerEnv();
  if (v.SAL) return v.SAL;
  const novo = crypto.randomBytes(24).toString('hex');
  fs.appendFileSync(ENV, 'SAL=' + novo + '\n');
  return novo;
}

function agora() {
  return new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 16).replace('T', ' ');
}

function linha(c, salTxt) {
  const usuario = String(c.usuario || '').trim().toLowerCase();
  if (!usuario || !c.senha) throw new Error('usuario e senha são obrigatórios');
  return {
    usuario: usuario,
    nome: String(c.nome || usuario).trim(),
    senha_hash: sha256(salTxt + usuario + ':' + String(c.senha)),
    paginas: String(c.paginas || 'carteira').trim(),
    pode_gravar: c.gravar === 'nao' ? 'nao' : 'sim',
    pode_trocar_consultor: c.trocar === 'sim' ? 'sim' : 'nao',
    consultor: String(c.consultor || '').trim(),
    ativo: c.ativo === 'nao' ? 'nao' : 'sim',
    criado_em: agora(),
    obs: String(c.obs || '').trim()
  };
}

if (require.main === module) {
  const a = process.argv.slice(2);
  const arg = (n) => { const i = a.indexOf('--' + n); return i >= 0 ? a[i + 1] : undefined; };
  if (a.indexOf('--teste') >= 0) {
    console.log(sha256('sal-de-teste' + 'teste:senha-de-teste'));
  } else if (arg('lote')) {
    const s = sal();
    JSON.parse(fs.readFileSync(arg('lote'), 'utf8')).forEach((c) => console.log(JSON.stringify(linha(c, s))));
  } else {
    console.log(JSON.stringify(linha({
      usuario: arg('usuario'), nome: arg('nome'), senha: arg('senha'), paginas: arg('paginas'), gravar: arg('gravar'),
      trocar: arg('trocar'), consultor: arg('consultor'), ativo: arg('ativo'), obs: arg('obs')
    }, sal())));
  }
}

module.exports = { linha, lerEnv, ENV };
