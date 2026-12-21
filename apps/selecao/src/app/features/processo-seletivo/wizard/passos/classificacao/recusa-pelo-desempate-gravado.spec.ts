import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { NOME_DO_PASSO_DA_FORMULA } from '../../processo-seletivo.data';

import { ValidacaoDoPasso } from '../../processo-seletivo.models';
import { CatalogosDeClassificacao } from './catalogos-de-classificacao.service';
import { GravacaoDaClassificacao } from './gravacao-da-classificacao.service';

import {
  componente,
  controller,
  lerCadastroComPeso,
  linhaDoCadastro,
  montarEliminacao,
  store,
} from '../eliminacao/eliminacao.testing';
import {
  ErroDeCampoDaRecusa,
  prepararClassificacaoLocalComResolucao,
  recusarGravacao,
} from './recusa-da-gravacao.testing';

describe('recusa por um critério de desempate já gravado', () => {
  montarEliminacao();

  const FORA_DO_QUADRO = 'uniplus.selecao.processo_seletivo.desempate_area_enem_fora_do_quadro';
  const SEM_QUADRO = 'uniplus.selecao.processo_seletivo.desempate_area_enem_sem_quadro';
  const MENSAGEM_FORA_DO_QUADRO =
    'O critério de desempate na ordem 2 cita área que o quadro não tem em todos os grupos: Linguagens.';
  const MENSAGEM_SEM_QUADRO = 'O critério na ordem 1 compara nota de área, e falta o quadro.';
  // Com a resolução exigida, a recusa pelo desempate aparece sob o campo dela, no passo da fórmula.
  const naResolucao = (recusa: string) =>
    `Resolução de Peso por Área, no passo ${NOME_DO_PASSO_DA_FORMULA}: ${recusa}`;
  const TEXTO_GENERICO =
    'O servidor recusou a classificação por um critério de desempate já gravado. Confira o passo Desempate.';

  async function recusar(
    codigo: string,
    errors: readonly ErroDeCampoDaRecusa[],
  ): Promise<ValidacaoDoPasso> {
    prepararClassificacaoLocalComResolucao();
    const gravacao = componente.persistir();
    recusarGravacao({ title: 'Título genérico da raiz.', code: codigo, errors });
    return gravacao;
  }

  it('guarda com a recusa a última leitura do cadastro pedida: só uma pedida depois conta como posterior', async () => {
    lerCadastroComPeso(2);
    const catalogos = TestBed.inject(CatalogosDeClassificacao);
    // Uma leitura pedida antes da recusa e respondida depois dela não é posterior.
    catalogos.recarregarPesosAreaEnem(0);
    const emVoo = controller.expectOne((requisicao) =>
      requisicao.url.endsWith('/api/configuracao/pesos-area-enem'),
    );

    await recusar(FORA_DO_QUADRO, [
      { field: 'resolucaoPesoAreaEnem', code: FORA_DO_QUADRO, message: 'Critério 1.' },
    ]);
    emVoo.flush([linhaDoCadastro(2)]);

    expect(store.classificacao.leituraDoCadastroNaRecusaPeloDesempate()).toBe(2);
    expect(catalogos.pesosLidosNaLeitura()).toBe(2);
  });

  it('no campo da resolução, guarda a mensagem da API sob o campo e a nomeia no resumo da Eliminação', async () => {
    const resultado = await recusar(FORA_DO_QUADRO, [
      { field: 'resolucaoPesoAreaEnem', code: FORA_DO_QUADRO, message: MENSAGEM_FORA_DO_QUADRO },
    ]);

    expect(resultado.messages).toEqual([
      naResolucao(`${MENSAGEM_FORA_DO_QUADRO} (código ${FORA_DO_QUADRO})`),
    ]);
    // Guardada à parte da recusa da resolução, e mostrada sob o mesmo campo.
    expect(store.classificacao.recusaPeloDesempatePorArea()).toBe(MENSAGEM_FORA_DO_QUADRO);
    expect(store.classificacao.recusaDaResolucaoPesoAreaEnem()).toBeNull();
  });

  it('a resposta nova pelo desempate substitui a recusa antiga da resolução', async () => {
    store.classificacao.recusaDaResolucaoPesoAreaEnem.set('Recusa antiga da resolução.');

    await recusar(FORA_DO_QUADRO, [
      { field: 'resolucaoPesoAreaEnem', code: FORA_DO_QUADRO, message: MENSAGEM_FORA_DO_QUADRO },
    ]);

    expect(store.classificacao.recusaDaResolucaoPesoAreaEnem()).toBeNull();
    expect(store.classificacao.recusaPeloDesempatePorArea()).toBe(MENSAGEM_FORA_DO_QUADRO);
  });

  it('sem quadro no campo da resolução, guarda a mensagem da API sob o campo e no resumo da Eliminação', async () => {
    const resultado = await recusar(SEM_QUADRO, [
      { field: 'resolucaoPesoAreaEnem', code: SEM_QUADRO, message: MENSAGEM_SEM_QUADRO },
    ]);

    expect(resultado.messages).toEqual([
      naResolucao(`${MENSAGEM_SEM_QUADRO} (código ${SEM_QUADRO})`),
    ]);
    expect(store.classificacao.recusaPeloDesempatePorArea()).toBe(MENSAGEM_SEM_QUADRO);
  });

  it.each(['redação nova, sem maiúscula nem ponto', 'Outra redação, com ponto final.'])(
    'guarda a redação da API sem alterar a letra inicial nem a pontuação: %s',
    async (mensagem) => {
      await recusar(FORA_DO_QUADRO, [
        { field: 'resolucaoPesoAreaEnem', code: FORA_DO_QUADRO, message: mensagem },
      ]);

      expect(store.classificacao.recusaPeloDesempatePorArea()).toBe(mensagem);
    },
  );

  it('sem mensagem, guarda o texto genérico sob o campo', async () => {
    await recusar(FORA_DO_QUADRO, [
      { field: 'resolucaoPesoAreaEnem', code: FORA_DO_QUADRO, message: '' },
    ]);

    expect(store.classificacao.recusaPeloDesempatePorArea()).toBe(TEXTO_GENERICO);
  });

  it('noutro campo, guarda a mensagem da API para o passo Fórmula e a nomeia no resumo da Eliminação', async () => {
    const resultado = await recusar(SEM_QUADRO, [
      { field: 'baseadoEmEnem', code: SEM_QUADRO, message: MENSAGEM_SEM_QUADRO },
    ]);

    expect(resultado.messages).toEqual([
      naResolucao(`${MENSAGEM_SEM_QUADRO} (código ${SEM_QUADRO})`),
    ]);
    expect(store.classificacao.recusaPeloDesempatePorArea()).toBe(MENSAGEM_SEM_QUADRO);
    expect(store.classificacao.recusaDaResolucaoPesoAreaEnem()).toBeNull();
  });

  it.each(['formula', 'eliminacao'] as const)(
    'sem causas e sem explicação, mostra o detalhe no passo %s',
    async (passo) => {
      prepararClassificacaoLocalComResolucao();
      const gravacao = TestBed.inject(GravacaoDaClassificacao).gravar(passo);
      controller
        .expectOne((requisicao) => requisicao.url.endsWith('/classificacao'))
        .flush(
          {
            title: 'Título da recusa.',
            detail: 'Detalhe da recusa.',
            code: 'desconhecido',
            status: 422,
          },
          {
            status: 422,
            statusText: 'Unprocessable Entity',
            headers: { 'content-type': 'application/problem+json' },
          },
        );
      expect((await gravacao).messages).toEqual(['Detalhe da recusa.']);
    },
  );

  it('sem causa de campo, só a raiz, mostra o texto genérico e não o título da raiz', async () => {
    const resultado = await recusar(SEM_QUADRO, []);

    expect(resultado.messages).toEqual([TEXTO_GENERICO]);
  });

  it.each(['baseadoEmEnem', 'resolucaoPesoAreaEnem'])(
    'apontando o campo %s, guarda a mensagem da API também para o passo Fórmula',
    async (campo) => {
      await recusar(SEM_QUADRO, [{ field: campo, code: SEM_QUADRO, message: MENSAGEM_SEM_QUADRO }]);

      expect(store.classificacao.recusaPeloDesempatePorArea()).toBe(MENSAGEM_SEM_QUADRO);
    },
  );

  it('apontando a regra de cálculo, a causa fica no controle dela e não na recusa pelo desempate', async () => {
    await recusar(SEM_QUADRO, [
      { field: 'regraCalculoCodigo', code: SEM_QUADRO, message: MENSAGEM_SEM_QUADRO },
    ]);

    const doControle = TestBed.inject(GravacaoDaClassificacao).recusasDoControle('regraCalculo');
    expect(doControle.map((recusa) => recusa.mensagem)).toEqual([MENSAGEM_SEM_QUADRO]);
    expect(store.classificacao.recusaPeloDesempatePorArea()).toBeNull();
  });

  it('apontando a escolha do ENEM e sem mensagem, guarda o texto genérico do desempate', async () => {
    await recusar(SEM_QUADRO, [{ field: 'baseadoEmEnem', code: SEM_QUADRO, message: '' }]);

    expect(store.classificacao.recusaPeloDesempatePorArea()).toBe(TEXTO_GENERICO);
  });

  it('com outro erro junto, o resumo traz também a mensagem dele', async () => {
    const resultado = await recusar(SEM_QUADRO, [
      { field: 'baseadoEmEnem', code: SEM_QUADRO, message: MENSAGEM_SEM_QUADRO },
      { field: 'nomeDoProcesso', code: 'outro', message: 'Outro.' },
    ]);

    expect(resultado.messages).toEqual([
      naResolucao(`${MENSAGEM_SEM_QUADRO} (código ${SEM_QUADRO})`),
      'Outro. (código outro)',
    ]);
  });

  describe('o reenvio limpa as recusas anteriores', () => {
    const INCOMPLETA =
      'uniplus.selecao.configuracao_classificacao.resolucao_peso_area_enem_incompleta';

    async function recusarComAnteriores(errors: readonly ErroDeCampoDaRecusa[]) {
      store.classificacao.recusaDaResolucaoPesoAreaEnem.set('Da resolução, anterior.');
      store.classificacao.recusaPeloDesempatePorArea.set('Do desempate, anterior.');
      return recusar(FORA_DO_QUADRO, errors);
    }

    it.each(['baseadoEmEnem', 'resolucaoPesoAreaEnem'])(
      '"sem quadro" em %s: a recusa anterior da resolução sai',
      async (campo) => {
        await recusarComAnteriores([
          { field: campo, code: SEM_QUADRO, message: MENSAGEM_SEM_QUADRO },
        ]);

        expect(store.classificacao.recusaDaResolucaoPesoAreaEnem()).toBeNull();
        expect(store.classificacao.recusaPeloDesempatePorArea()).toBe(MENSAGEM_SEM_QUADRO);
      },
    );

    it('causa da resolução sem desempate: a recusa anterior do desempate sai', async () => {
      await recusarComAnteriores([
        { field: 'resolucaoPesoAreaEnem', code: INCOMPLETA, message: 'Resolução incompleta.' },
      ]);

      expect(store.classificacao.recusaDaResolucaoPesoAreaEnem()).toBe('Resolução incompleta.');
      expect(store.classificacao.recusaPeloDesempatePorArea()).toBeNull();
    });

    it('causa só em outro campo: as duas saem', async () => {
      await recusarComAnteriores([{ field: 'nomeDoProcesso', code: 'outro', message: 'Outro.' }]);

      expect(store.classificacao.recusaDaResolucaoPesoAreaEnem()).toBeNull();
      expect(store.classificacao.recusaPeloDesempatePorArea()).toBeNull();
    });

    it('só causas de desempate no campo da resolução: a recusa da resolução sai', async () => {
      await recusarComAnteriores([
        { field: 'resolucaoPesoAreaEnem', code: FORA_DO_QUADRO, message: MENSAGEM_FORA_DO_QUADRO },
      ]);

      expect(store.classificacao.recusaDaResolucaoPesoAreaEnem()).toBeNull();
    });

    it('"sem quadro" nos dois campos: a mensagem aparece uma vez no passo Fórmula', async () => {
      await recusar(SEM_QUADRO, [
        { field: 'baseadoEmEnem', code: SEM_QUADRO, message: MENSAGEM_SEM_QUADRO },
        { field: 'regraCalculoCodigo', code: SEM_QUADRO, message: MENSAGEM_SEM_QUADRO },
      ]);

      expect(store.classificacao.recusaPeloDesempatePorArea()).toBe(MENSAGEM_SEM_QUADRO);
    });

    it('dois critérios recusados juntam as duas mensagens no passo Fórmula', async () => {
      await recusar(FORA_DO_QUADRO, [
        { field: 'baseadoEmEnem', code: SEM_QUADRO, message: 'Critério da ordem 1.' },
        { field: 'resolucaoPesoAreaEnem', code: FORA_DO_QUADRO, message: 'Critério da ordem 2.' },
      ]);

      expect(store.classificacao.recusaPeloDesempatePorArea()).toBe(
        'Critério da ordem 1. Critério da ordem 2.',
      );
    });

    it('o código do desempate no campo da escala não tira a causa da escala', async () => {
      const resultado = await recusar(FORA_DO_QUADRO, [
        { field: 'escalaNotaFinal', code: SEM_QUADRO, message: MENSAGEM_SEM_QUADRO },
        { field: 'escalaNotaFinal', code: 'outra', message: 'Mensagem inventada da escala.' },
      ]);

      const naEscala = `Escala da nota final, no passo ${NOME_DO_PASSO_DA_FORMULA}`;
      expect(resultado.messages).toEqual([
        `${naEscala}: ${MENSAGEM_SEM_QUADRO} (código ${SEM_QUADRO})`,
        `${naEscala}: Mensagem inventada da escala. (código outra)`,
      ]);
      const daEscala = `${MENSAGEM_SEM_QUADRO} Mensagem inventada da escala.`;
      expect(store.classificacao.recusaDaEscalaDaNotaFinal()).toBe(daEscala);
      expect(store.classificacao.recusaPeloDesempatePorArea()).toBeNull();
    });
  });
});
