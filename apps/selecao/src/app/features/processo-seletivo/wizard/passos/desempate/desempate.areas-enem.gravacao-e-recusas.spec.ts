import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';

import { NOME_DO_PASSO_DA_FORMULA } from '../../processo-seletivo.data';
import { IDENTIFICADOR_DO_PEDIDO_DE_TESTE } from '../../shared/gravacao/recusa-do-servidor.testing';
import { ReleituraDoSnapshot } from '../../shared/releitura-do-snapshot.service';
import {
  PROCESSO_ID,
  ROTA_DESEMPATE,
  ROTA_DETALHE,
  criterio,
} from './desempate.areas-enem.dados.testing';
import {
  montar,
  comQuadroGravado,
  type Montagem,
  conferirERestaurar,
} from './desempate.areas-enem.montagem.testing';

describe('DesempatePassoComponent — ordem das áreas do ENEM: gravação e recusas', () => {
  afterEach(conferirERestaurar);

  describe('gravação e recusas do servidor', () => {
    const FORA_DO_QUADRO = 'uniplus.selecao.processo_seletivo.desempate_area_enem_fora_do_quadro';
    const CITADA_POR_OUTRO =
      'uniplus.selecao.processo_seletivo.area_enem_citada_por_outro_criterio';

    const SEM_QUADRO = 'uniplus.selecao.processo_seletivo.desempate_area_enem_sem_quadro';
    const NAO_COMUM = 'não é comum a todos os grupos da resolução de Peso por Área';
    const JA_CITADA = 'já é citada por outro critério de desempate';
    const CORRIJA_OS_CAMPOS =
      'O servidor recusou os critérios de desempate. Corrija os campos marcados.';

    function recusaNaTela(m: Montagem, id: string): string | undefined {
      m.fixture.detectChanges();
      return m.el.querySelector(`#${id}`)?.textContent?.trim();
    }

    async function gravarComRecusa(
      m: Montagem,
      codigo: string,
      errors: readonly { field?: string; code: string; message: string }[],
    ) {
      m.store.processoSeletivoId.set(PROCESSO_ID);
      comQuadroGravado(m);
      const gravacao = m.componente.persistir();
      m.controller
        .expectOne((r) => r.url.endsWith(ROTA_DESEMPATE))
        .flush(
          {
            type: 'about:blank',
            title: 'Título genérico da raiz.',
            status: 422,
            code: codigo,
            traceId: IDENTIFICADOR_DO_PEDIDO_DE_TESTE,
            errors,
          },
          {
            status: 422,
            statusText: 'Unprocessable Entity',
            headers: { 'content-type': 'application/problem+json' },
          },
        );
      return gravacao;
    }

    it('sem resposta conclusiva da gravação, o desempate gravado fica desconhecido até a releitura', async () => {
      const m = await montar();
      m.store.processoSeletivoId.set(PROCESSO_ID);
      comQuadroGravado(m);
      m.store.patchSection('desempate', [criterio(['REDACAO'])]);

      const gravacao = m.componente.persistir();
      m.controller
        .expectOne((r) => r.url.endsWith(ROTA_DESEMPATE))
        .error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown Error' });
      await new Promise((resolve) => setTimeout(resolve));

      expect(m.store.classificacao.criteriosDesempateGravados()).toBeNull();
      m.controller
        .expectOne((r) => r.url.endsWith(ROTA_DETALHE))
        .flush({
          id: PROCESSO_ID,
          classificacao: null,
          opcoesDeclaradas: [],
          criteriosDesempate: [
            {
              ordem: 1,
              regra: { codigo: 'DESEMPATE_MAIOR_NOTA_AREA_ENEM', versao: '1' },
              parametros: { areas: ['REDACAO'] },
            },
          ],
        });
      await gravacao;

      expect(m.store.classificacao.criteriosDesempateGravados()).toEqual([criterio(['REDACAO'])]);
    });

    const FORA_E_CITADA = [
      { field: 'criterios[1].areas[0]', code: FORA_DO_QUADRO, message: 'x' },
      { field: 'criterios[0].areas[0]', code: CITADA_POR_OUTRO, message: 'x' },
    ];

    it('explica junto das áreas de cada critério a área fora do quadro que o servidor recusa', async () => {
      const m = await montar();
      // A tela não vê problema; o servidor, com o que ele tem gravado, vê.
      m.store.patchSection('desempate', [criterio(['REDACAO']), criterio(['MATEMATICA'])]);

      const resultado = await gravarComRecusa(m, FORA_DO_QUADRO, FORA_E_CITADA);

      expect(resultado).toMatchObject({ valid: false, messages: [CORRIJA_OS_CAMPOS] });
      const [daSegunda, daPrimeira] = ['desemp-areas-erro-1', 'desemp-areas-erro-0'];
      expect(recusaNaTela(m, daSegunda)).toBe(`A área Matemática ${NAO_COMUM}.`);
      expect(recusaNaTela(m, daPrimeira)).toBe(`A área Redação ${JA_CITADA}.`);
    });

    const SO_DA_IDADE = [
      {
        field: 'criterios[0].parametros.idadeMinima',
        code: 'outro',
        message: 'A idade mínima precisa ser maior que zero.',
      },
    ];

    it('com a única causa na idade mínima, mostra-a no campo e o resumo aponta os campos', async () => {
      const m = await montar();
      const idoso = { regraCodigo: 'DESEMPATE_IDOSO', regraVersao: '1.0', idadeMinima: '60' };
      m.store.patchSection('desempate', [{ ...criterio([]), ...idoso }]);

      const resultado = await gravarComRecusa(m, 'uniplus.validacao', SO_DA_IDADE);

      expect(resultado).toMatchObject({ valid: false, messages: [CORRIJA_OS_CAMPOS] });
      expect(recusaNaTela(m, 'desemp-idade-erro-0')).toBe(
        'A idade mínima precisa ser maior que zero.',
      );
      const campo = m.el.querySelector('#desemp-idade-0');
      expect(campo?.getAttribute('aria-describedby')).toBe('desemp-idade-erro-0');
    });

    const DA_REGRA_E_FORA_DA_TELA = [
      { field: 'criterios[0].regraCodigo', code: SEM_QUADRO, message: 'x' },
      { field: 'criterios[0].regraVersao', code: 'outro', message: 'Versão recusada.' },
      { field: 'criterios[0].parametros.etapaRef', code: SEM_QUADRO, message: 'Etapa recusada.' },
      { code: 'geral', message: 'Recusa geral.' },
    ];

    it('junta na regra as causas dela e leva ao resumo, com a mensagem da API, as que a tela não mostra', async () => {
      const m = await montar();
      m.store.patchSection('desempate', [criterio(['REDACAO'])]);

      const resultado = await gravarComRecusa(m, SEM_QUADRO, DA_REGRA_E_FORA_DA_TELA);

      const daEtapa = 'Critério de desempate 1: Etapa recusada.';
      expect(resultado).toMatchObject({ messages: [daEtapa, 'Recusa geral.'] });
      expect(recusaNaTela(m, 'desemp-regra-erro-0')).toBe(
        `A classificação gravada não tem o quadro de Peso por Área; escolha a resolução no passo ${NOME_DO_PASSO_DA_FORMULA}, se ainda não escolheu, e grave a classificação. Versão recusada.`,
      );
    });

    it('leva ao suporte o código e o identificador do pedido que o servidor recusou', async () => {
      const m = await montar();
      m.store.patchSection('desempate', [criterio(['REDACAO'])]);

      const resultado = await gravarComRecusa(m, SEM_QUADRO, []);

      expect(resultado).toMatchObject({
        referenciaAoSuporte: {
          origem: 'servidor',
          codigoDoErro: SEM_QUADRO,
          identificadorDoPedido: IDENTIFICADOR_DO_PEDIDO_DE_TESTE,
        },
      });
    });

    it('uma releitura do processo anterior à gravação não desfaz os critérios gravados', async () => {
      const m = await montar();
      m.store.processoSeletivoId.set(PROCESSO_ID);
      comQuadroGravado(m);
      const antiga = TestBed.inject(ReleituraDoSnapshot).reler();
      const leituraAntiga = m.controller.expectOne((r) =>
        r.url.endsWith(`/api/selecao/processos-seletivos/${PROCESSO_ID}`),
      );
      m.store.patchSection('desempate', [criterio(['REDACAO'])]);

      const gravacao = m.componente.persistir();
      m.controller
        .expectOne((r) => r.url.endsWith(ROTA_DESEMPATE))
        .flush(null, { status: 204, statusText: 'No Content' });
      await gravacao;
      leituraAntiga.flush({
        id: PROCESSO_ID,
        classificacao: null,
        criteriosDesempate: [],
        opcoesDeclaradas: [],
      });
      await antiga;

      expect(m.store.classificacao.criteriosDesempateGravados()?.[0].areas).toEqual(['REDACAO']);
    });

    it('com a classificação desconhecida, relê o processo depois de gravar, já que descartou a releitura em curso', async () => {
      const m = await montar({
        antesDeMontar: (store) => {
          store.processoSeletivoId.set(PROCESSO_ID);
          store.classificacao.marcarDesconhecida();
        },
      });
      m.store.patchSection('desempate', [
        { ...criterio([]), regraCodigo: 'DESEMPATE_MAIOR_IDADE' },
      ]);

      const gravacao = m.componente.persistir();
      m.controller
        .expectOne((r) => r.url.endsWith(ROTA_DESEMPATE))
        .flush(null, { status: 204, statusText: 'No Content' });
      await new Promise((resolve) => setTimeout(resolve));

      m.controller
        .expectOne((r) => r.url.endsWith(`/api/selecao/processos-seletivos/${PROCESSO_ID}`))
        .flush({
          id: PROCESSO_ID,
          classificacao: null,
          criteriosDesempate: [],
          opcoesDeclaradas: [],
        });
      await expect(gravacao).resolves.toEqual({ valid: true });
      expect(m.store.classificacao.motivoDaReleitura()).not.toBe('desconhecida');
    });

    const PREFIXO = 'uniplus.selecao.criterio_desempate.';
    const DAS_AREAS = [
      { field: 'criterios[0].areas[0]', code: `${PREFIXO}area_repetida`, message: 'x' },
      { field: 'criterios[1].areas[0]', code: `${PREFIXO}area_invalida`, message: 'x' },
      { field: 'criterios[1].areas', code: `${PREFIXO}areas_obrigatorias`, message: 'x' },
      { field: 'criterios[0].areas', code: `${PREFIXO}areas_em_excesso`, message: 'x' },
    ];

    it('junta junto das áreas de cada critério todas as recusas do servidor a elas', async () => {
      const m = await montar();
      m.store.patchSection('desempate', [criterio(['REDACAO']), criterio(['MATEMATICA'])]);

      const resultado = await gravarComRecusa(m, `${PREFIXO}area_repetida`, DAS_AREAS);

      expect(resultado).toMatchObject({ valid: false, messages: [CORRIJA_OS_CAMPOS] });
      expect(recusaNaTela(m, 'desemp-areas-erro-0')).toBe(
        'A área Redação aparece mais de uma vez na ordem de desempate. O critério cita mais áreas do que o desempate admite.',
      );
      expect(recusaNaTela(m, 'desemp-areas-erro-1')).toBe(
        'A área Matemática não é uma área do ENEM. Acrescente ao menos uma área do ENEM.',
      );
    });

    describe('recusa junto das áreas', () => {
      const DAS_DUAS = [
        { field: 'criterios[0].areas[0]', code: 'outro', message: 'Da primeira.' },
        { field: 'criterios[1].areas[0]', code: 'outro', message: 'Da segunda.' },
      ];

      async function recusarAsDuas(): Promise<Montagem> {
        const m = await montar();
        m.store.patchSection('desempate', [criterio(['REDACAO']), criterio(['MATEMATICA'])]);
        await gravarComRecusa(m, FORA_DO_QUADRO, DAS_DUAS);
        return m;
      }

      function clicar(m: Montagem, id: string): void {
        m.el.querySelector<HTMLButtonElement>(`#${id}`)?.click();
      }

      it('liga o seletor de área ao texto da recusa', async () => {
        const m = await recusarAsDuas();
        expect(recusaNaTela(m, 'desemp-areas-erro-0')).toBe('Da primeira.');
        const seletor = m.el.querySelector('#desemp-area-nova-0');
        expect(seletor?.getAttribute('aria-invalid')).toBe('true');
        expect(seletor?.getAttribute('aria-describedby')).toContain('desemp-areas-erro-0');
      });

      it('sai ao mexer nas áreas do critério, e a do outro critério fica', async () => {
        const m = await recusarAsDuas();
        expect(recusaNaTela(m, 'desemp-areas-erro-0')).toBe('Da primeira.');
        clicar(m, 'desemp-area-remover-0-0');
        expect(recusaNaTela(m, 'desemp-areas-erro-0')).toBe('');
        expect(recusaNaTela(m, 'desemp-areas-erro-1')).toBe('Da segunda.');
      });

      it('acompanha o critério quando ele muda de posição', async () => {
        const m = await recusarAsDuas();
        expect(recusaNaTela(m, 'desemp-areas-erro-0')).toBe('Da primeira.');
        clicar(m, 'desemp-descer-0');
        expect(recusaNaTela(m, 'desemp-areas-erro-0')).toBe('Da segunda.');
        expect(recusaNaTela(m, 'desemp-areas-erro-1')).toBe('Da primeira.');
      });

      it('sai no reenvio; a recusa sem causas dá o título', async () => {
        const m = await recusarAsDuas();
        expect(recusaNaTela(m, 'desemp-areas-erro-0')).toBe('Da primeira.');
        const resultado = await gravarComRecusa(m, 'uniplus.validacao', []);
        expect(resultado.messages).toEqual(['Título genérico da raiz.']);
        expect(recusaNaTela(m, 'desemp-areas-erro-0')).toBe('');
      });

      it('sai quando o editor passa a outro processo', async () => {
        const m = await recusarAsDuas();
        expect(recusaNaTela(m, 'desemp-areas-erro-0')).toBe('Da primeira.');
        m.store.reset();
        m.store.patchSection('desempate', [criterio(['REDACAO']), criterio(['MATEMATICA'])]);
        expect(recusaNaTela(m, 'desemp-areas-rotulo-0')).toBe('Ordem das áreas do ENEM');
        expect(recusaNaTela(m, 'desemp-areas-erro-0')).toBe('');
      });
    });
  });
});
