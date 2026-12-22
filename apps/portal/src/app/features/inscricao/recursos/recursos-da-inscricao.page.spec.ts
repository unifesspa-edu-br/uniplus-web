import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { CenarioDasPaginas, ENDERECO_DA_LISTA, textoDe } from './recurso.page.testing';
import { PRAZO_TERMINADO, naLista, recusar } from './recurso.testing';

describe('RecursosDaInscricaoPage', () => {
  let cenario: CenarioDasPaginas;

  beforeEach(async () => {
    cenario = await CenarioDasPaginas.preparar();
    await cenario.ir(ENDERECO_DA_LISTA);
  });

  afterEach(() => {
    cenario.api.verify();
    cenario.encerrar();
  });

  it('avisa que está carregando enquanto a API não responde', () => {
    expect(textoDe(cenario.tela.querySelector('[role="status"]'))).toContain('Carregando');
    cenario.responderLista();
  });

  it('mostra o resultado, o prazo, as decisões, o que foi enviado e a ação', async () => {
    cenario.responderLista(naLista());
    await cenario.atualizar();

    const prazo = textoDe(cenario.tela.querySelector('li'));
    expect(prazo).toContain('Resultado da classificação');
    expect(prazo).toContain('até as 23h59 de 28/01/2027 (horário de Belém)');
    expect(prazo).toContain('Classificação (Resultado Final)');
    expect(prazo).toContain('Você ainda não enviou recurso');
    expect(textoDe(cenario.acao('Apresentar recurso'))).toBe(
      'Apresentar recurso: Resultado da classificação publicado em 26/01/2027, 18:00, horário de Belém',
    );
  });

  it('com o prazo terminado, mostra o motivo da API e nenhuma ação', async () => {
    cenario.responderLista(naLista(PRAZO_TERMINADO));
    await cenario.atualizar();

    const prazo = cenario.tela.querySelector('li');
    expect(textoDe(prazo)).toContain('Depois do fim do prazo, o recurso não é aceito');
    expect(prazo?.querySelectorAll('a')).toHaveLength(0);
  });

  it('sem prazo de recurso, explica quando ele aparece', async () => {
    cenario.responderLista();
    await cenario.atualizar();

    expect(textoDe(cenario.tela)).toContain('Nenhum recurso disponível.');
  });

  it('a falha passageira permite tentar de novo', async () => {
    cenario.pedidoDaLista().error(new ProgressEvent('error'));
    await cenario.atualizar();

    await cenario.clicar('Tentar novamente');
    cenario.responderLista(naLista());
    await cenario.atualizar();

    expect(cenario.acao('Apresentar recurso')).toBeDefined();
    expect(cenario.acao('Tentar novamente')).toBeUndefined();
  });

  it('a recusa que não muda repetindo aparece com o motivo, sem nova tentativa', async () => {
    recusar(cenario.pedidoDaLista(), { status: 404, detail: 'Você não tem inscrição.' });
    await cenario.atualizar();

    expect(textoDe(cenario.tela)).toContain('Você não tem inscrição.');
    expect(cenario.acao('Tentar novamente')).toBeUndefined();
  });
});
