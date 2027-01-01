import type { EtapaProcessoInput, FaseCronogramaInput } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import type { BancaDeclarada, BancaRequeridaDaFase } from '../../modelos/banca.models';
import { faseDoServidor } from '../../shared/cronograma-do-servidor.testing';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';
import {
  ID_AVALIACAO,
  ID_BANCA_HETERO,
  PROCESSO_COM_ETAPA_GRAVADA,
  PROCESSO_ID,
  ROTA_DOCUMENTOS,
  ROTA_ETAPAS,
  ROTA_FASES,
  ROTA_PROCESSO,
} from './cronograma.testing';

const AVISO =
  'O cronograma foi alterado fora desta tela durante a gravação. A tela passou a mostrar o que está gravado; confira as fases e as bancas antes de gravar de novo.';
const BANCA_GRAVADA_ID = '01960000-0000-7000-0000-0000000000b9';
const LIMITE_DA_TELA = 10;
const LIMITE_DO_OUTRO = 20;
const SEM_CONTEUDO = { status: 204, statusText: 'No Content' };

function bancaDaTela(limite: number): BancaDeclarada {
  return {
    id: BANCA_GRAVADA_ID,
    identificadorLocal: 'banca',
    copiaDoTipo: null,
    tipoBancaId: ID_BANCA_HETERO,
    consequenciaDaAusencia: null,
    regraDeDeliberacao: null,
    limiteDeCadastrosPorAvaliador: limite,
  };
}

function bancaDaFaseDaTela(limite: number): BancaRequeridaDaFase {
  return { ...bancaDaTela(limite), categoriasDocumentoIds: [] };
}

function bancaGravada(limite: number) {
  return {
    ...faseDoServidor().bancasRequeridas[0],
    id: BANCA_GRAVADA_ID,
    tipoBancaOrigemId: ID_BANCA_HETERO,
    regraDeDeliberacao: null,
    candidatosAtendidos: [],
    limiteDeCadastrosPorAvaliador: limite,
  };
}

function processoRelido(limiteDaFase: number, limiteDaEtapa: number) {
  const etapa = PROCESSO_COM_ETAPA_GRAVADA.etapas[0];
  return {
    ...PROCESSO_COM_ETAPA_GRAVADA,
    etapas: [
      {
        ...etapa,
        identificacao: { ...etapa.identificacao, faseCodigo: 'AVALIACAO' },
        bancas: [bancaGravada(limiteDaEtapa)],
      },
    ],
    cronogramaFases: [
      faseDoServidor({
        codigo: 'AVALIACAO',
        tipoFase: { origemId: ID_AVALIACAO, agrupaEtapas: true },
        bancasRequeridas: [bancaGravada(limiteDaFase)],
      }),
    ],
  };
}

function prepararTela(tela: ContextoDoCronograma): void {
  tela.store.processoSeletivoId.set(PROCESSO_ID);
  tela.comFaseAjustada(ID_AVALIACAO, {
    bancasRequeridas: [bancaDaFaseDaTela(LIMITE_DA_TELA)],
  });
  tela.comEtapasEmFases(['AVALIACAO']);
  tela.edicao.escreverBancas(tela.cronograma.etapas.at(0), [bancaDaTela(LIMITE_DA_TELA)]);
  tela.detectar();
}

type BancasEnviadas = {
  readonly fase: FaseCronogramaInput['bancasRequeridas'];
  readonly etapa: EtapaProcessoInput['bancas'];
};

async function enviarFasesEEtapas(
  tela: ContextoDoCronograma,
  aoEnviar?: (bancas: BancasEnviadas) => void,
) {
  const gravacao = tela.componente.persistir();
  const pedidoFases = tela.controller.expectOne(ROTA_FASES);
  const bancasDaFase = (pedidoFases.request.body as FaseCronogramaInput[])[0].bancasRequeridas;
  pedidoFases.flush(null, SEM_CONTEUDO);
  await tela.proximoPasso();
  const pedidoEtapas = tela.controller.expectOne(ROTA_ETAPAS);
  const bancasDaEtapa = (pedidoEtapas.request.body as EtapaProcessoInput[])[0].bancas;
  aoEnviar?.({ fase: bancasDaFase, etapa: bancasDaEtapa });
  pedidoEtapas.flush(null, SEM_CONTEUDO);
  await tela.proximoPasso();
  return { gravacao };
}

async function concluirGravacao(tela: ContextoDoCronograma): Promise<void> {
  tela.controller.expectOne(ROTA_PROCESSO).flush(PROCESSO_COM_ETAPA_GRAVADA);
  await tela.proximoPasso();
  tela.controller.expectOne(ROTA_DOCUMENTOS).flush(null, SEM_CONTEUDO);
}

function limiteDaBancaDaEtapa(tela: ContextoDoCronograma): number | undefined {
  return tela.store.draft().cronograma.etapas[0].bancas[0].limiteDeCadastrosPorAvaliador;
}

function limiteDaBancaDaFase(tela: ContextoDoCronograma): number | undefined {
  return tela.store.draft().cronograma.fases[0].bancasRequeridas[0].limiteDeCadastrosPorAvaliador;
}

describe('Cronograma: divergência nas declarações da banca', () => {
  let tela: ContextoDoCronograma;
  usarCronograma((contexto) => {
    tela = contexto;
  });

  it('avisa quando o limite da banca da etapa mudou e envia o valor lido ao gravar de novo', async () => {
    prepararTela(tela);
    const { gravacao } = await enviarFasesEEtapas(tela);
    tela.controller.expectOne(ROTA_PROCESSO).flush(processoRelido(LIMITE_DA_TELA, LIMITE_DO_OUTRO));
    await tela.proximoPasso();

    tela.detectar();
    expect(tela.releituraDosIdentificadores.aviso()).toBe(AVISO);
    expect(tela.nativo.querySelector('[role="alert"]')?.textContent).toBe(AVISO);
    expect(limiteDaBancaDaEtapa(tela)).toBe(LIMITE_DO_OUTRO);
    expect(limiteDaBancaDaFase(tela)).toBe(LIMITE_DA_TELA);
    expect(await gravacao).toEqual({ valid: false, messages: [AVISO] });

    const segunda = await enviarFasesEEtapas(tela, ({ fase, etapa }) => {
      expect(fase?.[0].limiteDeCadastrosPorAvaliador).toBe(LIMITE_DA_TELA);
      expect(etapa?.[0].limiteDeCadastrosPorAvaliador).toBe(LIMITE_DO_OUTRO);
    });
    tela.controller.expectOne(ROTA_PROCESSO).flush(processoRelido(LIMITE_DA_TELA, LIMITE_DO_OUTRO));
    await tela.proximoPasso();
    await concluirGravacao(tela);
    expect((await segunda.gravacao).valid).toBe(true);
  });

  it('avisa quando o limite da banca da fase mudou e envia o valor lido ao gravar de novo', async () => {
    prepararTela(tela);
    const { gravacao } = await enviarFasesEEtapas(tela);
    tela.controller.expectOne(ROTA_PROCESSO).flush(processoRelido(LIMITE_DO_OUTRO, LIMITE_DA_TELA));
    await tela.proximoPasso();

    tela.detectar();
    expect(tela.releituraDosIdentificadores.aviso()).toBe(AVISO);
    expect(tela.nativo.querySelector('[role="alert"]')?.textContent).toBe(AVISO);
    expect(limiteDaBancaDaFase(tela)).toBe(LIMITE_DO_OUTRO);
    expect(limiteDaBancaDaEtapa(tela)).toBe(LIMITE_DA_TELA);
    expect(await gravacao).toEqual({ valid: false, messages: [AVISO] });

    const segunda = await enviarFasesEEtapas(tela, ({ fase, etapa }) => {
      expect(fase?.[0].limiteDeCadastrosPorAvaliador).toBe(LIMITE_DO_OUTRO);
      expect(etapa?.[0].limiteDeCadastrosPorAvaliador).toBe(LIMITE_DA_TELA);
    });
    tela.controller.expectOne(ROTA_PROCESSO).flush(processoRelido(LIMITE_DO_OUTRO, LIMITE_DA_TELA));
    await tela.proximoPasso();
    await concluirGravacao(tela);
    expect((await segunda.gravacao).valid).toBe(true);
  });

  it('grava até o fim, sem aviso, quando as bancas das fases e das etapas não mudaram', async () => {
    prepararTela(tela);
    const { gravacao } = await enviarFasesEEtapas(tela);
    tela.controller.expectOne(ROTA_PROCESSO).flush(processoRelido(LIMITE_DA_TELA, LIMITE_DA_TELA));
    await tela.proximoPasso();
    await concluirGravacao(tela);

    expect(await gravacao).toEqual({ valid: true });
    tela.detectar();
    expect(tela.releituraDosIdentificadores.aviso()).toBeNull();
    expect(tela.nativo.querySelector('[role="alert"]')).toBeNull();
    expect(limiteDaBancaDaFase(tela)).toBe(LIMITE_DA_TELA);
    expect(limiteDaBancaDaEtapa(tela)).toBe(LIMITE_DA_TELA);
  });
});
