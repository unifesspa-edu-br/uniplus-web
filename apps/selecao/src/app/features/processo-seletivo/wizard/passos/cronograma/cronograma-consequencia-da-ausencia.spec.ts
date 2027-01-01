import {
  ConsequenciaDoDescumprimentoCodigo,
  type EtapaProcessoInput,
  type FaseCronogramaInput,
} from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { hidratarDraft } from '../../shared/hidratacao';
import { DRAFT, ETAPA, FASE_COM_RECURSO, dtoComCronograma } from '../../shared/hidratacao.testing';
import { comoComandoDeEtapa, comoComandoDeFase } from './cronograma-para-comando';
import { CatalogoDasConsequenciasDeIndeferimento } from './catalogos/catalogo-das-consequencias-de-indeferimento.service';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';
import {
  ID_AVALIACAO,
  ID_BANCA_HETERO,
  PROCESSO_ID,
  ROTA_ETAPAS,
  ROTA_FASES,
  ROTA_PROCESSO,
  ROTA_DOCUMENTOS,
  PROCESSO_COM_ETAPA_GRAVADA,
} from './cronograma.testing';

const consequencia = {
  codigo: ConsequenciaDoDescumprimentoCodigo.ELIMINA_DO_PROCESSO,
  rotulo: 'Elimina do processo',
  descricao: 'Elimina a pessoa candidata do processo.',
};

function selecionar(tela: ContextoDoCronograma, id: string, valor: string): void {
  const campo = tela.nativo.querySelector<HTMLSelectElement>(`#${id}`);
  if (!campo) throw new Error(`Campo ausente: ${id}`);
  campo.value = valor;
  campo.dispatchEvent(new Event('change'));
  tela.detectar();
}

function bancaDoServidor(comando: NonNullable<EtapaProcessoInput['bancas']>[number]) {
  return {
    ...FASE_COM_RECURSO.bancasRequeridas[0],
    ...comando,
    tipoBancaOrigemId: comando.tipoBancaId,
    consequenciaDaAusencia:
      comando.consequenciaDaAusencia == null
        ? null
        : { codigo: comando.consequenciaDaAusencia, rotulo: consequencia.rotulo },
  };
}

function conferirCampo(tela: ContextoDoCronograma, seletor: string, escolha: string): void {
  const campo = tela.nativo.querySelector<HTMLSelectElement>(seletor);
  expect(campo?.value).toBe(escolha);
  expect(campo?.selectedOptions[0].textContent?.trim()).toBe(
    escolha ? consequencia.rotulo : 'Sem consequência declarada',
  );
}

function cronograma(valor: typeof consequencia | null) {
  const etapa = {
    ...ETAPA,
    bancas: [{ ...FASE_COM_RECURSO.bancasRequeridas[0], consequenciaDaAusencia: valor }],
  };
  const fase = {
    ...FASE_COM_RECURSO,
    bancasRequeridas: FASE_COM_RECURSO.bancasRequeridas.map((banca) => ({
      ...banca,
      consequenciaDaAusencia: valor,
    })),
  };
  return hidratarDraft(DRAFT, dtoComCronograma({ etapas: [etapa], cronogramaFases: [fase] }))
    .cronograma;
}

function criarBancaParaTela() {
  return {
    id: 'snapshot-banca',
    identificadorLocal: 'banca',
    copiaDoTipo: null,
    tipoBancaId: ID_BANCA_HETERO,
    regraDeDeliberacao: null,
    consequenciaDaAusencia: null,
  };
}

function prepararTelaComBancas(tela: ContextoDoCronograma): void {
  const banca = criarBancaParaTela();
  tela.store.processoSeletivoId.set(PROCESSO_ID);
  tela.comFaseAjustada(ID_AVALIACAO, {
    bancasRequeridas: [{ ...banca, categoriasDocumentoIds: [] }],
  });
  tela.comEtapasEmFases(['AVALIACAO']);
  tela.edicao.escreverBancas(tela.cronograma.etapas.at(0), [banca]);
  tela.elementoDaTela.injector
    .get(CatalogoDasConsequenciasDeIndeferimento)
    .consequencias.set([consequencia]);
  tela.expansao.alternarFase(0);
  tela.expansao.alternarEtapa(0);
  tela.detectar();
}

function escolherConsequencias(tela: ContextoDoCronograma, escolha: string): void {
  for (const id of ['etapa-0-banca-banca-ausencia', 'fase-AVALIACAO-ausencia-banca']) {
    selecionar(tela, id, consequencia.codigo);
    if (!escolha) selecionar(tela, id, '');
  }
}

async function capturarBancasEnviadas(tela: ContextoDoCronograma) {
  const pedidoFases = tela.controller.expectOne(ROTA_FASES);
  const fase = (pedidoFases.request.body as FaseCronogramaInput[])[0];
  pedidoFases.flush(null, { status: 204, statusText: 'No Content' });
  await tela.proximoPasso();
  const pedidoEtapas = tela.controller.expectOne(ROTA_ETAPAS);
  const etapa = (pedidoEtapas.request.body as EtapaProcessoInput[])[0];
  pedidoEtapas.flush(null, { status: 204, statusText: 'No Content' });
  await tela.proximoPasso();
  const bancaDaEtapa = etapa.bancas?.[0];
  const bancaDaFase = fase.bancasRequeridas?.[0];
  if (!bancaDaEtapa || !bancaDaFase) throw new Error('Banca ausente do comando.');
  return { bancaDaEtapa, bancaDaFase };
}

function montarReleitura(bancas: Awaited<ReturnType<typeof capturarBancasEnviadas>>) {
  const etapa = PROCESSO_COM_ETAPA_GRAVADA.etapas[0];
  const etapaLida = {
    ...etapa,
    identificacao: { ...etapa.identificacao, faseCodigo: 'AVALIACAO' },
    bancas: [bancaDoServidor(bancas.bancaDaEtapa)],
  };
  const faseLida = {
    ...FASE_COM_RECURSO,
    codigo: 'AVALIACAO',
    tipoFase: { ...FASE_COM_RECURSO.tipoFase, origemId: ID_AVALIACAO, agrupaEtapas: true },
    bancasRequeridas: [{ ...bancaDoServidor(bancas.bancaDaFase), candidatosAtendidos: [] }],
  };
  return { etapaLida, faseLida };
}

async function responderReleitura(
  tela: ContextoDoCronograma,
  relido: ReturnType<typeof montarReleitura>,
) {
  tela.controller.expectOne(ROTA_PROCESSO).flush({
    ...PROCESSO_COM_ETAPA_GRAVADA,
    etapas: [relido.etapaLida],
    cronogramaFases: [relido.faseLida],
  });
  await tela.proximoPasso();
  tela.controller.expectOne(ROTA_PROCESSO).flush(PROCESSO_COM_ETAPA_GRAVADA);
  await tela.proximoPasso();
  tela.controller.expectOne(ROTA_DOCUMENTOS).flush(null, { status: 204, statusText: 'No Content' });
}

function conferirCampos(tela: ContextoDoCronograma, escolha: string): void {
  tela.detectar();
  for (const seletor of [
    'select[id^="etapa-0-banca-"][id$="-ausencia"]',
    'select[id^="fase-AVALIACAO-ausencia-"]',
  ]) {
    conferirCampo(tela, seletor, escolha);
  }
}

describe('consequência da ausência nas bancas', () => {
  let tela: ContextoDoCronograma;
  usarCronograma((contexto) => {
    tela = contexto;
  });

  it.each([
    ['escolher', consequencia.codigo],
    ['limpar', ''],
  ] as const)(
    '%s a consequência nas bancas e a mostra após a releitura',
    async (_acao, escolha) => {
      prepararTelaComBancas(tela);
      escolherConsequencias(tela, escolha);
      const gravacao = tela.componente.persistir();
      const bancas = await capturarBancasEnviadas(tela);
      expect(bancas.bancaDaEtapa.consequenciaDaAusencia).toBe(escolha || null);
      expect(bancas.bancaDaFase.consequenciaDaAusencia).toBe(escolha || null);
      const relido = montarReleitura(bancas);
      await responderReleitura(tela, relido);
      expect((await gravacao).valid).toBe(true);
      conferirCampos(tela, escolha);
    },
  );

  it.each(['etapa', 'fase'] as const)(
    'preserva a consequência lida da banca da %s ao salvar sem alterá-la',
    (origem) => {
      const { etapas, fases } = cronograma(consequencia);
      const valor =
        origem === 'etapa'
          ? comoComandoDeEtapa(etapas[0]).bancas?.[0].consequenciaDaAusencia
          : comoComandoDeFase(fases[0]).bancasRequeridas?.[0].consequenciaDaAusencia;
      expect(valor).toBe(consequencia.codigo);
    },
  );

  it('envia null para bancas sem consequência e ao limpar a escolha', () => {
    const { etapas, fases } = cronograma(null);
    expect(comoComandoDeEtapa(etapas[0]).bancas?.[0].consequenciaDaAusencia).toBeNull();
    expect(comoComandoDeFase(fases[0]).bancasRequeridas?.[0].consequenciaDaAusencia).toBeNull();
    const anterior = cronograma(consequencia);
    const limpa = {
      ...anterior.etapas[0],
      bancas: anterior.etapas[0].bancas.map((banca) => ({
        ...banca,
        consequenciaDaAusencia: null,
      })),
    };
    expect(comoComandoDeEtapa(limpa).bancas?.[0].consequenciaDaAusencia).toBeNull();
  });
});
