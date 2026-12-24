return $('Validar Cancelamento').first().json.arquivos.map((a) => ({
  json: { caminho: a.caminho, nome: a.nome },
  binary: { data: { data: a.b64, mimeType: a.mime, fileName: a.arq } }
}));
