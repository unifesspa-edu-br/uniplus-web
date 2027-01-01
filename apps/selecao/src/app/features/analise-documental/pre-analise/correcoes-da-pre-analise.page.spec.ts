import { SituacaoDoCadastroCodigo } from '@uniplus/shared-data/selecao';
import { ligarRelogioControlado } from '@uniplus/shared-testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  BOTAO_DA_RENDA,
  LISTA_MARCADA,
  TelaDaPreAnalise,
  URL_DAS_CONCLUSOES,
  URL_DO_RASCUNHO,
  cadastroEmPreAnalise,
} from './pre-analise.testing';

describe('recusas e situação da pré-análise', () => {
  let tela: TelaDaPreAnalise;
  beforeEach(() => {
    ligarRelogioControlado();
    tela = new TelaDaPreAnalise();
  });
  afterEach(() => {
    try {
      tela.desmontar();
    } finally {
      vi.useRealTimers();
    }
  });

  it.each(['motivoId', 'explicacao'])('liga a recusa de %s ao campo', async (campo) => {
    await tela.abrir();
    await tela.pedirReenvio(BOTAO_DA_RENDA, 'Texto.');
    await tela.recusar(tela.unicoPedido(URL_DO_RASCUNHO), 422, {
      errors: [{ field: `pedidos[0].${campo}`, code: 'x', message: 'Valor recusado.' }],
    });
    const elemento = campo === 'motivoId' ? tela.campoDoMotivo() : tela.campoDaExplicacao();
    expect(tela.motivoDo(elemento)).toContain('Valor recusado.');
    expect(elemento.getAttribute('aria-invalid')).toBe('true');
    await tela.responder(cadastroEmPreAnalise());
  });

  it('explica a indisponibilidade do botão enquanto grava o parecer', async () => {
    await tela.abrir();
    await tela.clicar('Escrever parecer preliminar');
    await tela.escolher(tela.um<HTMLSelectElement>('sel-parecer-preliminar select'), 'm1');
    await tela.clicar('Gravar parecer preliminar');
    const botao = tela.botao('Gravar parecer preliminar');
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(botao.getAttribute('aria-busy')).toBe('true');
    expect(tela.motivoDo(botao)).toContain('Gravando o parecer preliminar.');
    await tela.clicar('Gravar parecer preliminar');
    await tela.gravarRascunho();
  });

  it.each([
    [SituacaoDoCadastroCodigo.DISPONIVEL, 'Disponível'],
    [SituacaoDoCadastroCodigo.EM_ANALISE, 'Em pré-análise'],
    [SituacaoDoCadastroCodigo.CONCLUIDA, 'Pré-análise concluída'],
  ])('mostra a situação %s', async (situacao, rotulo) => {
    await tela.abrir(cadastroEmPreAnalise({ situacao }));
    expect(tela.um('sel-situacao-da-pre-analise').textContent).toContain(rotulo);
  });

  it.each([403, 0])('confere acesso após recusa da conclusão: resposta %s', async (status) => {
    const cadastro = cadastroEmPreAnalise({ itensDeConferencia: LISTA_MARCADA });
    await tela.abrir(cadastro);
    await tela.prepararConclusao(cadastro);
    await tela.clicar('Concluir');
    await tela.recusar(tela.unicoPedido(URL_DAS_CONCLUSOES), 403, {});
    const consulta = tela.pedidoDoCadastro();
    if (status === 0) {
      consulta.error(new ProgressEvent('error'));
      await tela.assentar();
    } else await tela.recusar(consulta, status, {});
    if (status === 403) expect(tela.texto()).toContain('Não foi possível concluir a pré-análise');
    else expect(tela.texto()).toContain('Não foi possível confirmar');
  });
});
