import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { montarLista, PaginaDaLista, problema } from './calendarios.testing';

describe('Recusa de vigência sem cobertura', () => {
  let pagina: PaginaDaLista;

  beforeEach(async () => {
    pagina = await montarLista();
  });
  afterEach(() => pagina.http.verify());

  it('mostra no diálogo a mensagem da API para cobertura não declarada', async () => {
    const requisicao = await pagina.confirmarVigencia();
    const mensagem =
      'Este calendário não declara o período que cobre. Cadastre um novo calendário com a cobertura e marque-o como vigente.';
    requisicao.flush(
      ...problema(422, {
        code: 'uniplus.configuracao.calendario_dias_uteis.cobertura_nao_declarada',
        detail: mensagem,
      }),
    );
    await pagina.propagar();
    expect(pagina.confirmacao('vigencia').textContent).toContain(mensagem);
  });
});
