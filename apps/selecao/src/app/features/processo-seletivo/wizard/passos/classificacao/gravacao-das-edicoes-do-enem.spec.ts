import { OrigemCandidatosCodigo } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { edicoesPorGravar } from './edicoes-do-enem';
import { TestBed } from '@angular/core/testing';
import { GravacaoDasEdicoes } from './gravacao-das-edicoes.service';
import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';
import { MOSTRAR_RECUSA_DO_PASSO } from '../../shared/recusas/mostrar-recusa-do-passo';
import { OrigemCandidatosSelecionada } from '../../processo-seletivo.models';
import { falharPorRede, recusarGravacao } from './recusa-da-gravacao.testing';
import {
  detalheSemClassificacao as detalhe,
  ROTA_CLASSIFICACAO,
  ROTA_DETALHE,
  aguardarReleitura,
  componente,
  controller,
  montarEliminacao,
  store,
} from '../eliminacao/eliminacao.testing';

describe('gravação da classificação', () => {
  montarEliminacao([{ provide: MOSTRAR_RECUSA_DO_PASSO, useValue: () => undefined }]);

  describe('edições do ENEM aceitas', () => {
    const ROTA_EDICOES = `${ROTA_DETALHE}/dados/EDICOES_DO_ENEM/opcoes`;

    function prepararImportadaComEnem(
      origem: OrigemCandidatosSelecionada,
      edicoesEnem: readonly string[] = ['2025', '2026'],
    ): void {
      store.patchObjectSection('identificacao', { origemCandidatos: origem });
      store.patchObjectSection('classificacao', {
        regraCalculoCodigo: 'CLASSIFICACAO_IMPORTADA',
        regraCalculoVersao: '1.0',
        regraOrdemAlocacaoCodigo: 'ALOCACAO_PRIMEIRA_OPCAO_PRIORITARIA',
        regraOrdemAlocacaoVersao: 'v1',
        baseadoEmEnem: true,
        edicoesEnem,
      });
    }

    async function aceitarClassificacao(): Promise<void> {
      controller
        .expectOne(ROTA_CLASSIFICACAO)
        .flush(null, { status: 204, statusText: 'No Content' });
      await aguardarReleitura();
      for (const releitura of controller.match(ROTA_DETALHE)) releitura.flush(detalhe());
      controller.expectNone(ROTA_EDICOES);
    }

    function gravarEdicoes(): Promise<void> {
      return TestBed.runInInjectionContext(() => new GravacaoDasEdicoes()).gravar();
    }

    it('grava a classificação e depois as edições na ação própria, na ordem exibida', async () => {
      prepararImportadaComEnem(OrigemCandidatosCodigo.INSCRICAO_PROPRIA);

      const gravacao = componente.persistir();
      await aceitarClassificacao();
      await expect(gravacao).resolves.toEqual({ valid: true });
      const envio = gravarEdicoes();
      const edicoes = controller.expectOne(ROTA_EDICOES);
      expect(edicoes.request.method).toBe('PUT');
      expect(edicoes.request.body).toEqual({
        opcoes: [
          { codigo: '2025', rotulo: 'ENEM 2025' },
          { codigo: '2026', rotulo: 'ENEM 2026' },
        ],
        quantidadeMaximaDeEscolhas: null,
      });
      edicoes.flush(null, { status: 204, statusText: 'No Content' });

      await envio;
    });

    it('repete a ação própria das edições com a mesma chave e fecha a gravação', async () => {
      prepararImportadaComEnem(OrigemCandidatosCodigo.INSCRICAO_PROPRIA);
      const classificacao = componente.persistir();
      await aceitarClassificacao();
      await classificacao;
      const servico = TestBed.inject(GravacaoDasEdicoes);
      const envio = servico.gravar();
      const original = controller.expectOne(ROTA_EDICOES);
      original.error(new ProgressEvent('error'));
      await envio;
      const gravacao = TestBed.inject(GravacaoDoProcesso);
      const repeticao = gravacao.repetirGravacaoPendente();
      const repetido = controller.expectOne(ROTA_EDICOES);
      expect(repetido.request.body).toEqual(original.request.body);
      expect(repetido.request.headers.get('Idempotency-Key')).toBe(
        original.request.headers.get('Idempotency-Key'),
      );
      controller.expectNone(ROTA_CLASSIFICACAO);
      repetido.flush(null, { status: 204, statusText: 'No Content' });
      await repeticao;
      gravacao.confirmarRepeticao({ recurso: 'opcoesDosDados', passo: 'Fórmula e precisão' });
      expect(store.classificacao.edicoesGravadas()).toEqual(['2025', '2026']);
      expect(servico.sucesso()).toBe(true);
    });

    it('a recusa das edições não invalida a classificação gravada', async () => {
      prepararImportadaComEnem(OrigemCandidatosCodigo.INSCRICAO_PROPRIA);
      const gravacao = componente.persistir();
      await aceitarClassificacao();
      await expect(gravacao).resolves.toEqual({ valid: true });
      const envio = gravarEdicoes();
      recusarEdicoes();
      await envio;
      expect(rascunho()).toEqual(['2025', '2026']);
    });

    it('a falha das edições preserva a classificação aceita', async () => {
      prepararImportadaComEnem(OrigemCandidatosCodigo.INSCRICAO_PROPRIA);
      const gravacao = componente.persistir();
      await aceitarClassificacao();
      await expect(gravacao).resolves.toEqual({ valid: true });
      const envio = gravarEdicoes();
      falharPorRede(ROTA_EDICOES);
      await envio;
      expect(rascunho()).toEqual(['2025', '2026']);
    });

    const recusa = { title: 'Classificação recusada.', code: 'uniplus.selecao.recusa' };
    const semConteudo = { status: 204, statusText: 'No Content' };
    const INSCRICAO = OrigemCandidatosCodigo.INSCRICAO_PROPRIA;
    const rascunho = (): readonly string[] => store.draft().classificacao.edicoesEnem;
    const gravadas = (): readonly string[] | null => store.classificacao.edicoesGravadas();

    function recusarEdicoes(): void {
      controller.expectOne(ROTA_EDICOES).flush(
        { type: 'about:blank', status: 422, traceId: 't', ...recusa },
        {
          status: 422,
          statusText: 'Unprocessable Entity',
          headers: { 'content-type': 'application/problem+json' },
        },
      );
    }

    async function persistirRecusada(): Promise<void> {
      const recusada = componente.persistir();
      recusarGravacao(recusa);
      await recusada;
    }

    async function persistirAceitando(): Promise<{ aceita: Promise<unknown>; corpo: string[] }> {
      const aceita = componente.persistir();
      await aceitarClassificacao();
      await expect(aceita).resolves.toEqual({ valid: true });
      const envio = gravarEdicoes();
      const edicoes = controller.expectOne(ROTA_EDICOES);
      edicoes.flush(null, semConteudo);
      return {
        aceita: envio,
        corpo: edicoes.request.body.opcoes.map((o: { codigo: string }) => o.codigo),
      };
    }

    describe('classificação não gravada', () => {
      it('recusada, não chama a gravação das edições e o rascunho as mantém', async () => {
        prepararImportadaComEnem(INSCRICAO);

        await persistirRecusada();

        controller.expectNone(ROTA_EDICOES);
        expect(rascunho()).toEqual(['2025', '2026']);
        expect(gravadas()).toEqual([]);
      });

      it('com falha de rede, o rascunho mantém as edições por gravar', async () => {
        prepararImportadaComEnem(INSCRICAO);

        const gravacao = componente.persistir();
        falharPorRede(ROTA_CLASSIFICACAO);
        await aguardarReleitura();
        for (const leitura of controller.match(ROTA_DETALHE)) leitura.flush(detalhe());

        await expect(gravacao).resolves.toMatchObject({ valid: false });
        controller.expectNone(ROTA_EDICOES);
        expect(edicoesPorGravar(store.draft(), gravadas())).toBe(true);
      });
    });

    it('após recusa da classificação e remoção, a ação própria envia só as edições restantes', async () => {
      prepararImportadaComEnem(INSCRICAO, ['2024', '2025', '2026']);
      await persistirRecusada();
      expect(rascunho()).toEqual(['2024', '2025', '2026']);

      store.patchObjectSection('classificacao', { edicoesEnem: ['2024', '2026'] });
      const { aceita, corpo } = await persistirAceitando();

      await expect(aceita).resolves.toBeUndefined();
      expect(corpo).toEqual(['2024', '2026']);
      expect(gravadas()).toEqual(['2024', '2026']);
    });

    it('a resposta tardia de um processo anterior não altera as edições do novo', async () => {
      prepararImportadaComEnem(INSCRICAO);
      const gravacao = componente.persistir();
      await aceitarClassificacao();
      await expect(gravacao).resolves.toEqual({ valid: true });
      const envio = gravarEdicoes();
      const edicoes = controller.expectOne(ROTA_EDICOES);

      store.geracao.update((valor) => valor + 1);
      edicoes.flush(null, semConteudo);

      await envio;
      expect(gravadas()).toEqual([]);
    });

    describe('edições do servidor depois de uma resposta às edições', () => {
      async function persistirComEdicoesFalhando(falha: () => void): Promise<void> {
        prepararImportadaComEnem(INSCRICAO, ['2024', '2025']);
        store.classificacao.edicoesGravadas.set(['2024']);
        const gravacao = componente.persistir();
        await aceitarClassificacao();
        await expect(gravacao).resolves.toEqual({ valid: true });
        const envio = gravarEdicoes();
        falha();
        await envio;
      }

      it('sem resposta conclusiva, o servidor pode ter outra lista e o aviso fica', async () => {
        await persistirComEdicoesFalhando(() => falharPorRede(ROTA_EDICOES));

        store.patchObjectSection('classificacao', { edicoesEnem: ['2024'] });

        expect(gravadas()).toBeNull();
        expect(edicoesPorGravar(store.draft(), gravadas())).toBe(true);
      });

      it('com recusa clara do servidor, mantém a lista que ele tinha', async () => {
        await persistirComEdicoesFalhando(() => recusarEdicoes());

        expect(gravadas()).toEqual(['2024']);
      });
    });

    it('as edições aceitas pela ação própria passam a ser as que o servidor tem', async () => {
      prepararImportadaComEnem(INSCRICAO);

      await (
        await persistirAceitando()
      ).aceita;

      expect(gravadas()).toEqual(['2025', '2026']);
    });

    it('lista vazia não chama a gravação das edições', async () => {
      prepararImportadaComEnem(INSCRICAO, []);

      const gravacao = componente.persistir();
      await aceitarClassificacao();

      await expect(gravacao).resolves.toEqual({ valid: true });
      controller.expectNone(ROTA_EDICOES);
    });

    it('a classificação gravada sem ENEM deixa o servidor sem edições', async () => {
      prepararImportadaComEnem(INSCRICAO);
      store.classificacao.edicoesGravadas.set(['2025', '2026']);
      store.classificacao.baseadaEmEnemGravada.set(true);
      store.patchObjectSection('classificacao', { baseadoEmEnem: false });

      const gravacao = componente.persistir();
      await aceitarClassificacao();
      await gravacao;

      expect(gravadas()).toEqual([]);
    });

    it('não grava edições no processo que só importa o resultado', async () => {
      prepararImportadaComEnem(OrigemCandidatosCodigo.IMPORTACAO_EXTERNA);

      const gravacao = componente.persistir();
      await aceitarClassificacao();

      await expect(gravacao).resolves.toEqual({ valid: true });
      controller.expectNone(ROTA_EDICOES);
    });
  });
});
