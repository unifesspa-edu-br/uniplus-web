import { describe, expect, it } from 'vitest';
import { PRELIMINAR_DO_RECURSO, umRecursoDaEtapa } from '../../shared/etapa-do-cronograma.testing';
import {
  ID_AVALIACAO,
  PROCESSO_ID,
  PROCESSO_COM_ETAPA_GRAVADA,
  ROTA_ETAPAS,
  ROTA_FASES,
  ROTA_PROCESSO,
} from './cronograma.testing';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';
import { AjudantesDeRecusasDasFases } from './cronograma-recusas-das-fases.testing';

const SEM_CONTEUDO = { status: 204, statusText: 'No Content' };
const FASES = [
  {
    ordem: 1,
    tipoFaseId: ID_AVALIACAO,
    inicio: '2026-03-01T08:00:00-03:00',
    fim: '2026-03-10T18:00:00-03:00',
    noMesmoMomentoDaAnterior: false,
    unidadeResponsavelId: null,
    produtos: [
      { atoCodigo: 'RESULTADO_PRELIMINAR', papel: 'PRELIMINAR' },
      { atoCodigo: 'RESULTADO_FINAL', papel: 'DEFINITIVO' },
    ],
    bancasRequeridas: [],
    tiposDeDecisao: [],
    regraDeHomologacao: null,
    regraRecurso: {
      admiteInstanciaSuperior: false,
      atoAncoraCodigo: 'RESULTADO_PRELIMINAR',
      efeitoSuspensivo: 'SEM_EFEITO_SUSPENSIVO',
      formularioCodigo: null,
      guardaDaVaga: 'ATE_O_RESULTADO_DEFINITIVO',
      prazoSegundaInstanciaUnidade: null,
      prazoSegundaInstanciaValor: null,
      prazoUnidade: 'DIAS_UTEIS',
      prazoValor: 3,
      procedimentos: [],
      quemPodeRecorrer: 'CADA_UM_CONTRA_O_PROPRIO_RESULTADO',
      regraCodigo: 'REGRA_DO_RECURSO',
      regraVersao: '1',
    },
  },
];
const ETAPAS = [
  {
    nome: 'Etapa 1',
    ordem: 1,
    faseCodigo: 'AVALIACAO',
    tipoEtapaOrigemId: '01960000-0000-7000-0000-0000000000e1',
    carater: 'CLASSIFICATORIA',
    peso: 1,
    notaMinima: null,
    notaMaxima: null,
    passoDoLancamento: null,
    inicio: null,
    fim: null,
    formaDeAvaliacao: null,
    regraConsolidacaoCodigo: null,
    regraConsolidacaoVersao: null,
    itensDeAvaliacao: [],
    escalaDeAtendimento: [],
    condicaoDoPublico: [],
    bancas: [],
    tiposDeDecisao: [],
    produtos: [{ atoCodigo: 'RESULTADO_PRELIMINAR', papel: 'PRELIMINAR' }],
    recursos: [
      {
        admiteInstanciaSuperior: false,
        atoAncoraCodigo: 'RESULTADO_PRELIMINAR',
        efeitoSuspensivo: 'SEM_EFEITO_SUSPENSIVO',
        formularioCodigo: null,
        guardaDaVaga: 'ATE_O_RESULTADO_DEFINITIVO',
        prazoSegundaInstanciaUnidade: null,
        prazoSegundaInstanciaValor: null,
        prazoUnidade: 'DIAS_UTEIS',
        prazoValor: 3,
        procedimentos: [],
        quemPodeRecorrer: 'CADA_UM_CONTRA_O_PROPRIO_RESULTADO',
        regraCodigo: 'REGRA_DO_RECURSO',
        regraVersao: '1',
      },
    ],
  },
];
describe('gravação sem formulário do recurso', () => {
  let tela: ContextoDoCronograma;
  usarCronograma((montada) => {
    tela = montada;
  });

  function preparar(): void {
    tela.comFases(ID_AVALIACAO);
    tela.comEtapasEmFases(['AVALIACAO']);
    new AjudantesDeRecusasDasFases(tela).declararRegraDeRecurso();
    tela.cronograma.etapas.at(0).controls.produtos.setValue([PRELIMINAR_DO_RECURSO]);
    tela.cronograma.etapas.at(0).controls.recursos.setValue([umRecursoDaEtapa()]);
    tela.store.processoSeletivoId.set(PROCESSO_ID);
  }

  async function concluir(): Promise<void> {
    tela.controller.expectOne(ROTA_PROCESSO).flush(PROCESSO_COM_ETAPA_GRAVADA);
    await tela.proximoPasso();
    await tela.gravouExigencias();
  }

  it('envia fase e etapa e aceita as respostas', async () => {
    preparar();
    const gravacao = tela.componente.persistir();
    const fases = tela.controller.expectOne(ROTA_FASES);
    expect(fases.request.body).toEqual(FASES);
    fases.flush(null, SEM_CONTEUDO);
    await tela.proximoPasso();
    const etapas = tela.controller.expectOne(ROTA_ETAPAS);
    expect(etapas.request.body).toEqual(ETAPAS);
    etapas.flush(null, SEM_CONTEUDO);
    await tela.proximoPasso();
    await concluir();
    expect((await gravacao).valid).toBe(true);
  });
});
