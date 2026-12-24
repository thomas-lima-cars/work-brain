/* Nó "Chamada": a chamada da vez, a 1ª (Planejar) ou a próxima (Guardar Página). */
const j = $input.first().json;
const c = j.proxima || j;
if (!c.metodo || c.metodo.indexOf('Listar') !== 0) throw new Error('Chamada sem metodo de leitura');
if ($runIndex > 400) throw new Error('O laco passou de 400 chamadas');
return [{ json: c }];
