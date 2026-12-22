import { HttpHeaders } from '@angular/common/http';
import { apiOk } from '@uniplus/shared-core/http';
import type { ProcessoSeletivoDto } from '@uniplus/shared-data/selecao';
import { TestBed } from '@angular/core/testing';
import { MENSAGEM_SEM_RESPOSTA } from '@uniplus/shared-core/http';
import { beforeEach, describe, expect, it } from 'vitest';
import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';
import {
  montarGravacaoDasEdicoes,
  respostaRecusada,
  TRACE_ID,
} from './gravacao-das-edicoes.testing';

const DE_OUTRA_GRAVACAO = { mensagens: ['Recusa de outra gravação.'], referencias: [] };
const RECUSA_DO_ANO = { code: 'ano', field: 'opcoes[0].codigo', message: 'Ano recusado.' };

describe('GravacaoDasEdicoes — recusa na caixa do passo', () => {
  let montagem: ReturnType<typeof montarGravacaoDasEdicoes>;

  beforeEach(() => {
    montagem = montarGravacaoDasEdicoes();
    montagem.store.classificacao.baseadaEmEnemGravada.set(true);
  });

  async function gravarRecusada(resposta: ReturnType<typeof respostaRecusada>): Promise<void> {
    montagem.definir.mockResolvedValueOnce(resposta);
    await montagem.gravacao.gravar();
  }

  it('lista ano, máximo e causa geral na ordem recebida, com a referência de suporte', async () => {
    await gravarRecusada(
      respostaRecusada({
        errors: [
          { code: 'ano', field: 'opcoes[1].codigo', message: 'Ano recusado.' },
          { code: 'maximo', field: 'quantidadeMaximaDeEscolhas', message: 'Máximo recusado.' },
          { code: 'geral', message: 'Recusa geral.' },
          { code: 'fora', field: 'opcoes[7].codigo', message: 'Posição sem edição.' },
          { code: 'fora', field: 'opcoes[8].codigo', message: 'Posição sem edição.' },
        ],
      }),
    );

    expect(montagem.caixa()).toEqual([
      'ENEM 2025: Ano recusado. (código ano)',
      'Quantidade máxima de edições: Máximo recusado. (código maximo)',
      'Recusa geral. (código geral)',
      'Posição sem edição. (código fora)',
      'Posição sem edição. (código fora)',
    ]);
    expect(montagem.gravacao.recusasDosAnos().get(1)).toEqual(['Ano recusado.']);
    expect(montagem.gravacao.recusasDoMaximo()).toEqual(['Máximo recusado.']);
    expect(montagem.mostrar.mock.calls[0][0].referenciaAoSuporte).toEqual({
      origem: 'servidor',
      codigoDoErro: 'uniplus.selecao.recusa',
      identificadorDoPedido: TRACE_ID,
    });
    expect(montagem.store.draft().classificacao.edicoesEnem).toEqual(['2024', '2025']);
  });

  it('sem causas, mostra a explicação que a recusa traz', async () => {
    await gravarRecusada(respostaRecusada({ detail: 'A inscrição já começou.' }));

    expect(montagem.caixa()).toEqual(['A inscrição já começou.']);
  });

  it('na falha do servidor, mostra só o título e não marca campo algum', async () => {
    await gravarRecusada(
      respostaRecusada({ status: 500, title: 'Erro interno.', errors: [RECUSA_DO_ANO] }, true),
    );

    expect(montagem.caixa()).toEqual(['Erro interno.']);
    expect(montagem.gravacao.recusasDosAnos().size).toBe(0);
    expect(montagem.gravacao.recusasDoMaximo()).toEqual([]);
  });

  it('sem resposta, deixa o gravado desconhecido e registra o enviado na repetição aceita', async () => {
    await gravarRecusada(
      respostaRecusada({ status: 0, code: 'uniplus.client.network_error', traceId: '' }, true),
    );

    expect(montagem.caixa()).toEqual([MENSAGEM_SEM_RESPOSTA]);
    expect(montagem.store.classificacao.edicoesGravadas()).toBeNull();
    montagem.store.patchObjectSection('classificacao', { edicoesEnem: ['2026'] });
    TestBed.inject(GravacaoDoProcesso).confirmarRepeticao({
      recurso: 'opcoesDosDados',
      passo: 'Fórmula e precisão',
    });
    expect(montagem.store.classificacao.edicoesGravadas()).toEqual(['2024', '2025']);
  });

  it('quando o envio lança, mostra o motivo na caixa e libera a tela', async () => {
    montagem.store.classificacao.edicoesGravadas.set(['2024']);
    montagem.definir.mockRejectedValueOnce(new Error('falha'));

    await montagem.gravacao.gravar();

    expect(montagem.caixa()).toEqual([MENSAGEM_SEM_RESPOSTA]);
    expect(montagem.gravacao.gravando()).toBe(false);
    expect(montagem.store.salvando()).toBe(false);
    // Sem resposta, não se sabe o que o servidor gravou.
    expect(montagem.store.classificacao.edicoesGravadas()).toBeNull();
  });

  it('quando o envio lança, a releitura que vem depois decide o que está gravado', async () => {
    // Com os critérios de desempate por reler, a gravação relê o processo ao terminar.
    montagem.store.classificacao.criteriosDesempateGravados.set(null);
    montagem.definir.mockRejectedValueOnce(new Error('falha'));
    montagem.obterDetalhe.mockResolvedValue(
      apiOk({ opcoesDosDados: [] } as unknown as ProcessoSeletivoDto, 200, new HttpHeaders()),
    );

    await montagem.gravacao.gravar();

    expect(montagem.obterDetalhe).toHaveBeenCalled();
    expect(montagem.store.classificacao.edicoesGravadas()).toEqual([]);
  });

  it('descarta a recusa que chega depois da troca de processo', async () => {
    let responder!: (valor: ReturnType<typeof respostaRecusada>) => void;
    montagem.definir.mockReturnValueOnce(new Promise((resolve) => (responder = resolve)));
    const envio = montagem.gravacao.gravar();
    expect(montagem.store.salvando()).toBe(true);

    montagem.store.geracao.update((valor) => valor + 1);
    responder(respostaRecusada({ errors: [RECUSA_DO_ANO] }));
    await envio;

    expect(montagem.mostrar).not.toHaveBeenCalled();
    expect(montagem.gravacao.recusasDosAnos().size).toBe(0);
    expect(montagem.gravacao.gravando()).toBe(false);
  });

  it('ao limpar, tira da caixa a recusa destas edições', async () => {
    await gravarRecusada(respostaRecusada({ errors: [RECUSA_DO_ANO] }));
    expect(montagem.caixa()).toEqual(['ENEM 2024: Ano recusado. (código ano)']);

    montagem.gravacao.limpar();

    expect(montagem.caixa()).toBeNull();
  });

  it('ao limpar, mantém na caixa a recusa de outra gravação', async () => {
    await gravarRecusada(respostaRecusada({ errors: [RECUSA_DO_ANO] }));
    montagem.store.definirErroDoPasso(DE_OUTRA_GRAVACAO);

    montagem.gravacao.limpar();

    expect(montagem.store.erroDoPasso()).toBe(DE_OUTRA_GRAVACAO);
  });

  it('a gravação aceita não apaga a recusa de outra gravação', async () => {
    montagem.store.definirErroDoPasso(DE_OUTRA_GRAVACAO);
    montagem.definir.mockResolvedValueOnce({ ok: true });

    await montagem.gravacao.gravar();

    expect(montagem.gravacao.sucesso()).toBe(true);
    expect(montagem.store.erroDoPasso()).toBe(DE_OUTRA_GRAVACAO);
    expect(montagem.mostrar).not.toHaveBeenCalled();
  });
});
