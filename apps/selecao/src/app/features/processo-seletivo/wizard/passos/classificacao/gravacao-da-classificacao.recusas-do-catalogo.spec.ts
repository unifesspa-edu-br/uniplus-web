import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { NOME_DO_PASSO_DA_FORMULA } from '../../processo-seletivo.data';

import {
  ROTA_CLASSIFICACAO,
  ROTA_DETALHE,
  aguardarReleitura,
  comRegrasDeEliminacao,
  componente,
  controller,
  detalheSemClassificacao,
  montarEliminacao,
  store,
  prepararClassificacaoLocal,
} from '../eliminacao/eliminacao.testing';
import { recusasDoCorte } from '../eliminacao/recusas-da-eliminacao';
import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';
import { GravacaoDaClassificacao } from './gravacao-da-classificacao.service';
import {
  aceitarGravacao,
  falharPorRede,
  prepararClassificacaoLocalComResolucao,
  recusarGravacao,
} from './recusa-da-gravacao.testing';

const NAO_ENCONTRADA = 'uniplus.selecao.configuracao_classificacao.regra_nao_encontrada';
const ELIM = 'uniplus.selecao.regra_eliminacao';
const CORTE = 'ELIMINACAO_CORTE_EM_AREA';
const AUSENCIA_NA_ETAPA = 'ELIMINACAO_AUSENCIA_NA_ETAPA';
const NOTA_MINIMA = 'ELIMINACAO_NOTA_MINIMA_ETAPA';

interface Erro {
  readonly field: string;
  readonly code: string;
  readonly message: string;
}

describe('recusas do catálogo guardadas pela gravação da classificação', () => {
  montarEliminacao();

  it('não altera a recusa das edições ao confirmar a repetição das opções', () => {
    TestBed.inject(GravacaoDaClassificacao);
    store.classificacao.recusaDasEdicoesDoEnem.set('Falha anterior.');
    TestBed.inject(GravacaoDoProcesso).confirmarRepeticao({
      recurso: 'opcoesDosDados',
      passo: NOME_DO_PASSO_DA_FORMULA,
    });
    expect(store.classificacao.recusaDasEdicoesDoEnem()).toBe('Falha anterior.');
  });

  it('limpa a recusa das edições ao confirmar a repetição da classificação', async () => {
    prepararClassificacaoLocal();
    const envio = componente.persistir();
    falharPorRede(ROTA_CLASSIFICACAO);
    await aguardarReleitura();
    controller.expectOne(ROTA_DETALHE).flush(detalheSemClassificacao());
    await envio;
    store.classificacao.recusaDasEdicoesDoEnem.set('Falha anterior.');
    TestBed.inject(GravacaoDoProcesso).confirmarRepeticao({
      recurso: 'classificacao',
      passo: NOME_DO_PASSO_DA_FORMULA,
    });
    expect(store.classificacao.recusaDasEdicoesDoEnem()).toBeNull();
  });

  async function recusar(errors: readonly Erro[]) {
    const gravacao = componente.persistir();
    recusarGravacao({ title: 'Campos inválidos.', code: 'uniplus.selecao.validacao', errors });
    return gravacao;
  }

  const servico = () => TestBed.inject(GravacaoDaClassificacao);
  const daFormula = (message: string): Erro => ({
    field: 'regraCalculoCodigo',
    code: NAO_ENCONTRADA,
    message,
  });
  const daRegra = (posicao: number, message: string): Erro => ({
    field: `regrasEliminacao[${posicao}].regraCodigo`,
    code: `${ELIM}.regra_tipo_invalido`,
    message,
  });

  /** A resposta com `status` e uma lista de causas com campo, no formato da API. */
  function responderFalha(status: number, errors: readonly Erro[]): void {
    const corpo = { type: 'about:blank', status, title: 'Falha.', code: 'uniplus.falha', errors };
    controller
      .expectOne(ROTA_CLASSIFICACAO)
      .flush(
        { ...corpo, traceId: 'trace-falha' },
        { status, statusText: 'Falha', headers: { 'content-type': 'application/problem+json' } },
      );
  }

  /** O servidor responde com `status` e uma lista de causas com campo; no 5xx a tela relê o processo. */
  async function falharComCausas(
    status: number,
    errors: readonly Erro[] = [daRegra(0, 'De uma resposta que não é recusa de validação.')],
  ): Promise<void> {
    const resposta = componente.persistir();
    responderFalha(status, errors);
    if (status >= 500) controller.expectNone(ROTA_DETALHE);
    await resposta;
  }

  it('guarda a recusa no controle e a resposta recusada seguinte a substitui', async () => {
    prepararClassificacaoLocal();
    await recusar([daFormula('Primeira recusa.'), daRegra(1, 'Regra um.')]);
    expect(
      servico()
        .recusasDoControle('regraCalculo')
        .map((r) => r.mensagem),
    ).toEqual(['Primeira recusa.']);
    expect(servico().recusasDoControle('regraEliminacao.1')).toHaveLength(1);

    await recusar([{ ...daFormula('Segunda recusa.'), field: 'regraOrdemAlocacaoCodigo' }]);

    expect(servico().recusasDoControle('regraCalculo')).toEqual([]);
    expect(servico().recusasDoControle('regraEliminacao.1')).toEqual([]);
    expect(servico().recusasDoControle('regraOrdemAlocacao')[0].mensagem).toBe('Segunda recusa.');
  });

  it('a gravação aceita limpa todas as recusas do catálogo', async () => {
    prepararClassificacaoLocal();
    await recusar([daFormula('Recusa.'), daRegra(0, 'Da regra.')]);

    const aceita = componente.persistir();
    aceitarGravacao();
    await aceita;

    expect(servico().recusasDoControle('regraCalculo')).toEqual([]);
    expect(servico().recusasDoControle('regraEliminacao.0')).toEqual([]);
  });

  it('esquecer o controle retira só a recusa dele', async () => {
    prepararClassificacaoLocal();
    await recusar([daFormula('Da fórmula.'), daRegra(0, 'Da regra.')]);

    servico().esquecerRecusasDoControle('regraEliminacao.0');

    expect(servico().recusasDoControle('regraEliminacao.0')).toEqual([]);
    expect(servico().recusasDoControle('regraCalculo')).toHaveLength(1);
  });

  it('remover a regra reindexa as recusas das regras seguintes e mantém as da fórmula', async () => {
    prepararClassificacaoLocal();
    await recusar([daFormula('Da fórmula.'), daRegra(0, 'Da zero.'), daRegra(2, 'Da dois.')]);

    servico().removerRecusasDaRegraDeEliminacao(1);

    expect(servico().recusasDoControle('regraEliminacao.0')[0].mensagem).toBe('Da zero.');
    expect(servico().recusasDoControle('regraEliminacao.1')[0].mensagem).toBe('Da dois.');
    expect(servico().recusasDoControle('regraEliminacao.2')).toEqual([]);
    expect(servico().recusasDoControle('regraCalculo')[0].mensagem).toBe('Da fórmula.');
  });

  it('remover a primeira regra apaga a recusa dela e a da terceira vira a da segunda', async () => {
    prepararClassificacaoLocal();
    await recusar([daRegra(0, 'Da zero.'), daRegra(2, 'Da dois.')]);

    servico().removerRecusasDaRegraDeEliminacao(0);

    expect(servico().recusasDoControle('regraEliminacao.0')).toEqual([]);
    expect(servico().recusasDoControle('regraEliminacao.1')[0].mensagem).toBe('Da dois.');
    expect(servico().recusasDoControle('regraEliminacao.2')).toEqual([]);
  });

  it.each([409, 422])(
    'a recusa %i com causa em regraCalculoCodigo marca o campo Regra de cálculo',
    async (status) => {
      prepararClassificacaoLocal();

      await falharComCausas(status, [daFormula('Regra recusada.')]);

      const mensagens = servico()
        .recusasDoControle('regraCalculo')
        .map((r) => r.mensagem);
      expect(mensagens).toEqual(['Regra recusada.']);
    },
  );

  async function gravarSemResposta() {
    const primeira = componente.persistir();
    const pedido = controller.expectOne(ROTA_CLASSIFICACAO);
    const original = {
      corpo: structuredClone(pedido.request.body),
      chave: pedido.request.headers.get('Idempotency-Key'),
    };
    pedido.flush({ title: 'Falha.', status: 503 }, { status: 503, statusText: 'Falha' });
    await aguardarReleitura();
    falharPorRede(ROTA_DETALHE);
    await primeira;
    controller.expectNone(ROTA_DETALHE);
    return original;
  }

  async function verificarBloqueio(): Promise<void> {
    const bloqueada = componente.persistir();
    controller.expectNone(ROTA_CLASSIFICACAO);
    await bloqueada;
    controller.expectNone(ROTA_DETALHE);
  }

  async function repetirPedido(original: { corpo: unknown; chave: string | null }): Promise<void> {
    const repeticao = TestBed.inject(GravacaoDoProcesso).repetirGravacaoPendente();
    const repetido = controller.expectOne(ROTA_CLASSIFICACAO);
    expect(repetido.request.body).toEqual(original.corpo);
    expect(repetido.request.headers.get('Idempotency-Key')).toBe(original.chave);
    repetido.flush(null, { status: 204, statusText: 'No Content' });
    await repeticao;
  }

  async function recusarDepoisDaRepeticao(): Promise<void> {
    const seguinte = componente.persistir();
    recusarGravacao({
      title: 'Campos inválidos.',
      code: 'uniplus.selecao.validacao',
      errors: [daRegra(0, 'Nova.')],
    });
    await aguardarReleitura();
    falharPorRede(ROTA_DETALHE);
    await seguinte;
  }

  it('bloqueia nova gravação após falha e repete o pedido antes da recusa no campo', async () => {
    prepararClassificacaoLocal();
    await recusar([daFormula('Da fórmula.')]);
    expect(servico().recusasDoControle('regraCalculo')).toHaveLength(1);
    const original = await gravarSemResposta();
    expect(servico().recusasDoControle('regraCalculo')).toEqual([]);
    expect(servico().recusasDoControle('regraEliminacao.0')).toEqual([]);
    await verificarBloqueio();
    await repetirPedido(original);
    await recusarDepoisDaRepeticao();
    expect(servico().recusasDoControle('regraEliminacao.0')).toHaveLength(1);
  });

  it('o reenvio tira a recusa mesmo quando a falha de rede deixa a gravação sem resposta', async () => {
    prepararClassificacaoLocal();
    await recusar([daFormula('Da fórmula.')]);
    expect(servico().recusasDoControle('regraCalculo')).toHaveLength(1);

    const pelaRede = componente.persistir();
    falharPorRede(ROTA_CLASSIFICACAO);
    await aguardarReleitura();
    falharPorRede(ROTA_DETALHE);
    await pelaRede;
    controller.expectNone(ROTA_DETALHE);

    expect(servico().recusasDoControle('regraCalculo')).toEqual([]);
  });

  it('o campo com caminho prefixado vai ao controle da regra e ao resumo', async () => {
    prepararClassificacaoLocal();
    comRegrasDeEliminacao(NOTA_MINIMA, NOTA_MINIMA, NOTA_MINIMA, NOTA_MINIMA);
    const prefixada = {
      ...daRegra(3, 'Mensagem inventada.'),
      field: '$.regrasEliminacao[3].regraCodigo',
    };

    const resultado = await recusar([prefixada]);

    expect(servico().recusasDoControle('regraEliminacao.3')[0].mensagem).toBe(
      'Mensagem inventada.',
    );
    expect(resultado.messages).toEqual([
      `Regra de eliminação 4: Mensagem inventada. (código ${prefixada.code})`,
    ]);
  });

  it('a troca de processo esquece as recusas do catálogo', async () => {
    prepararClassificacaoLocal();
    await recusar([daFormula('Do processo anterior.'), daRegra(0, 'Da regra anterior.')]);

    store.reset();

    expect(servico().recusasDoControle('regraCalculo')).toEqual([]);
    expect(servico().recusasDoControle('regraEliminacao.0')).toEqual([]);
  });

  it('a troca de processo esquece a recusa do corte junto do campo', async () => {
    prepararClassificacaoLocalComResolucao();
    comRegrasDeEliminacao(CORTE);
    await recusar([
      {
        field: 'regrasEliminacao[0].areaCodigo',
        code: 'uniplus.selecao.configuracao_classificacao.corte_em_area_repetido',
        message: 'Mensagem inventada do corte.',
      },
    ]);
    expect(servico().recusaDoCampo(0, 'area')).toBe('Mensagem inventada do corte.');

    store.reset();

    expect(servico().recusaDoCampo(0, 'area')).toBeNull();
  });

  it('cada recusa do corte mostra a mensagem da API; sem mensagem, o texto genérico', async () => {
    prepararClassificacaoLocalComResolucao();
    comRegrasDeEliminacao(CORTE, AUSENCIA_NA_ETAPA);
    const prefixo = 'uniplus.selecao.configuracao_classificacao.';

    await recusar([
      {
        field: 'regrasEliminacao[0].areaCodigo',
        code: `${prefixo}corte_em_area_repetido`,
        message: 'a redação nova, sem ponto',
      },
      {
        field: 'regrasEliminacao[1]',
        code: `${prefixo}ausencia_na_etapa_repetida`,
        message: '',
      },
    ]);

    expect(servico().recusaDoCampo(0, 'area')).toBe('a redação nova, sem ponto');
    expect(servico().recusaDoCampo(1, 'etapa')).toBe(
      'O servidor recusou a regra de eliminação. Confira os campos da regra.',
    );
  });

  const CORTE_EM_AREA = { regraCodigo: CORTE };
  const AUSENCIA = { regraCodigo: AUSENCIA_NA_ETAPA };

  it('junta no campo da regra todas as causas dele, com código conhecido ou não', () => {
    const recusas = recusasDoCorte(
      [
        { field: 'regrasEliminacao[0].minimo', code: 'desconhecido', message: 'Primeira.' },
        { field: 'regrasEliminacao[0].minimo', code: 'outro', message: 'Segunda.' },
      ],
      [CORTE_EM_AREA],
    );

    expect([...recusas]).toEqual([['0.minimo', 'Primeira. Segunda.']]);
  });

  it('o campo do corte com o sufixo em maiúsculas chega ao controle da área', () => {
    const corte = 'uniplus.selecao.configuracao_classificacao.corte_em_area_fora_do_quadro';

    const recusas = recusasDoCorte(
      [{ field: '$.RegrasEliminacao[2].AreaCodigo', code: corte, message: 'Mensagem inventada.' }],
      [AUSENCIA, AUSENCIA, CORTE_EM_AREA],
    );

    expect([...recusas.keys()]).toEqual(['2.area']);
  });

  it('a causa de um campo que a regra não mostra, ou de uma regra que não existe, não fica em campo', () => {
    const recusas = recusasDoCorte(
      [
        { field: 'regrasEliminacao[0].areaCodigo', code: 'outro', message: 'Sem área.' },
        { field: 'regrasEliminacao[1].minimo', code: 'outro', message: 'Sem regra.' },
      ],
      [AUSENCIA],
    );

    expect(recusas.size).toBe(0);
  });

  it('a recusa com controle fica no controle; o resumo da Eliminação traz as duas causas', async () => {
    prepararClassificacaoLocal();
    comRegrasDeEliminacao(NOTA_MINIMA, NOTA_MINIMA);

    const resultado = await recusar([
      daFormula('Mensagem inventada da regra.'),
      daRegra(1, 'Mensagem inventada da eliminação.'),
    ]);

    expect(resultado.messages).toEqual([
      `Regra de cálculo, no passo ${NOME_DO_PASSO_DA_FORMULA}: Mensagem inventada da regra. (código uniplus.selecao.configuracao_classificacao.regra_nao_encontrada)`,
      `Regra de eliminação 2: Mensagem inventada da eliminação. (código uniplus.selecao.regra_eliminacao.regra_tipo_invalido)`,
    ]);
    expect(servico().recusasDoControle('regraCalculo')[0].mensagem).toBe(
      'Mensagem inventada da regra.',
    );
    expect(servico().recusasDoControle('regraEliminacao.1')[0].mensagem).toBe(
      'Mensagem inventada da eliminação.',
    );
  });

  it.each([
    'etapa_ref_e_nota_minima_obrigatorios',
    'area_e_minimo_obrigatorios',
    'etapa_ref_obrigatorio',
    'parametros_incompativeis_com_regra',
  ])('o parâmetro %s mostra a mensagem que a API deu', async (sufixo) => {
    prepararClassificacaoLocal();

    const resultado = await recusar([
      { field: 'regrasEliminacao[2]', code: `${ELIM}.${sufixo}`, message: 'Texto da API.' },
    ]);

    expect(resultado.messages).toEqual([
      `Regra de eliminação 3: Texto da API. (código ${ELIM}.${sufixo})`,
    ]);
  });
});
