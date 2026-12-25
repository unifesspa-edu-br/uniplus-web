import type { LeituraDoCadastro } from './leitura-do-cadastro';

/** O cadastro em tela e a versão dele, como vão em um comando; nulo antes da leitura. */
export function cadastroDoComando(leitura: LeituraDoCadastro) {
  const emTela = leitura.emTela();
  return emTela ? { ...emTela, etag: leitura.etag() } : null;
}
