/* Nó Code "Separar Anexos" (24/12): um item por anexo novo do cancelamento, com o arquivo em binário, para o Subir Anexo
   gravar no SharePoint (Painel de Resultados/_dados/cancelamentos/<negociação>/). */
return $('Validar Cancelamento').first().json.arquivos.map((a) => ({
  json: { caminho: a.caminho, nome: a.nome },
  binary: { data: { data: a.b64, mimeType: a.mime, fileName: a.arq } }
}));
