import type { TestRequest } from '@angular/common/http/testing';
import {
  SentidoDoMotivoCodigo,
  SituacaoDoProcessoSeletivoCodigo,
  TipoMotivoDeDecisaoCodigo,
  type MotivoDeDecisaoDoProcessoDto,
  type ProcessoSeletivoDto,
} from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';
import { ID_AVALIACAO, ID_INSCRICAO, PROCESSO_ID } from './cronograma.testing';

const ROTA_DA_ESCOLHA = `/api/selecao/processos-seletivos/${PROCESSO_ID}/motivos-de-decisao`;
const ETAPA_ID = 'etapa-analise-documental';
const TIPO = TipoMotivoDeDecisaoCodigo.ANALISE_DOCUMENTAL;
const ROTULO_DO_TIPO = { codigo: TIPO, rotulo: 'Análise documental' };

const MOTIVO_DA_ETAPA: MotivoDeDecisaoDoProcessoDto = {
  motivoDeDecisaoId: 'motivo-documentacao-completa',
  lugar: { tipoFaseOrigemId: null, etapaId: ETAPA_ID },
  tipo: ROTULO_DO_TIPO,
  codigo: 'DOCUMENTACAO_COMPLETA',
  descricao: 'Documentação completa.',
  subclassificacao: null,
  sentido: { codigo: SentidoDoMotivoCodigo.FAVORAVEL, rotulo: 'Favorável' },
  vigencia: { versaoDoEditalDeEntrada: 1, versaoDoEditalDeSaida: null },
  justificativaDaInclusao: null,
};

function processoPublicado(): ProcessoSeletivoDto {
  return {
    id: PROCESSO_ID,
    situacao: { codigo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO, rotulo: 'Publicado' },
    cronogramaFases: [],
    etapas: [{ publicacoes: { tiposDeDecisao: [ROTULO_DO_TIPO], recursos: [] } }],
  } as unknown as ProcessoSeletivoDto;
}

/** Duas fases, a primeira com uma etapa que declara análise documental. */
function publicarComEtapa(
  tela: ContextoDoCronograma,
  tipoDaFase: TipoMotivoDeDecisaoCodigo = TIPO,
): void {
  tela.comFases(ID_AVALIACAO, ID_INSCRICAO);
  tela.comEtapasEmFases(['AVALIACAO']);
  const { fases, etapas } = tela.store.draft().cronograma;
  tela.store.patchObjectSection('cronograma', {
    fases: fases.map((fase, i) => (i === 0 ? { ...fase, tiposDeDecisao: [tipoDaFase] } : fase)),
    etapas: etapas.map((etapa) => ({ ...etapa, id: ETAPA_ID, tiposDeDecisao: [TIPO] })),
  });
  tela.store.processoSeletivoId.set(PROCESSO_ID);
  tela.store.remoteSnapshot.set(processoPublicado());
  tela.detectar();
}

describe('Motivos de decisão na consulta do cronograma', () => {
  let tela: ContextoDoCronograma;
  usarCronograma((montada) => {
    tela = montada;
  });

  const leiturasDaEscolha = (): TestRequest[] =>
    tela.controller.match((pedido) => pedido.url.endsWith(ROTA_DA_ESCOLHA));
  const texto = (seletor: string): string =>
    (tela.nativo.querySelector(seletor)?.textContent ?? '').replace(/\s+/g, ' ');
  const textoDaEtapa = (): string => texto('.etapa-bloco sel-motivos-da-etapa-em-consulta');
  const textoDaFase = (): string => texto('sel-motivos-da-fase');

  async function responder(motivos: readonly MotivoDeDecisaoDoProcessoDto[]): Promise<void> {
    leiturasDaEscolha().forEach((leitura) => leitura.flush(motivos));
    await tela.proximoPasso();
    tela.detectar();
  }

  async function falhar(): Promise<void> {
    const corpo = { title: 'Falha informada pela API', status: 500, code: 'falha' };
    leiturasDaEscolha().forEach((leitura) =>
      leitura.flush(corpo, {
        status: 500,
        statusText: 'Erro',
        headers: { 'content-type': 'application/problem+json' },
      }),
    );
    await tela.proximoPasso();
    tela.detectar();
  }

  it('lê a escolha uma vez só para o cronograma inteiro e não lê o cadastro', () => {
    publicarComEtapa(tela);

    const pedidos = tela.controller.match((p) => p.url.includes('motivos-de-decisao'));

    expect(pedidos.map((p) => p.request.url.endsWith(ROTA_DA_ESCOLHA))).toEqual([true]);
    pedidos.forEach((pedido) => pedido.flush([]));
  });

  it('mostra na etapa os motivos dela, com o sentido, no grupo do tipo de decisão', async () => {
    publicarComEtapa(tela);

    await responder([MOTIVO_DA_ETAPA]);

    expect(textoDaEtapa()).toContain('Análise documental');
    expect(textoDaEtapa()).toContain('Documentação completa. (Favorável ao candidato)');
  });

  it('diz na fase que os motivos estão nas etapas, e não que falta motivo', async () => {
    publicarComEtapa(tela);

    await responder([MOTIVO_DA_ETAPA]);

    expect(textoDaFase()).toContain('Motivos escolhidos nas etapas desta fase');
    expect(textoDaFase()).not.toContain('Nenhum motivo escolhido');
  });

  it('diz o mesmo do tipo de decisão que só a etapa declara', async () => {
    publicarComEtapa(tela, TipoMotivoDeDecisaoCodigo.HOMOLOGACAO_DAS_INSCRICOES);

    await responder([MOTIVO_DA_ETAPA]);

    expect(textoDaFase()).toContain('Análise documental');
    expect(textoDaFase()).toContain('Motivos escolhidos nas etapas desta fase');
  });

  it('diz que nenhum motivo foi escolhido quando nem a fase nem a etapa o têm', async () => {
    publicarComEtapa(tela);

    await responder([]);

    expect(textoDaFase()).toContain('Nenhum motivo escolhido');
    expect(textoDaEtapa()).toContain('Nenhum motivo escolhido');
  });

  it('não afirma que falta motivo enquanto a leitura não chega', async () => {
    publicarComEtapa(tela);

    expect(textoDaFase()).toContain('Carregando os motivos');
    expect(textoDaEtapa()).not.toContain('Nenhum motivo escolhido');
    await responder([]);
  });

  it('avisa a falha uma vez e mostra os motivos ao tentar de novo', async () => {
    publicarComEtapa(tela);

    await falhar();

    const tentar = [...tela.nativo.querySelectorAll('button')].filter((botao) =>
      botao.textContent?.includes('Tentar novamente'),
    );
    expect(tentar).toHaveLength(1);
    expect(textoDaEtapa()).toContain('Motivos não carregados');
    expect(textoDaFase()).not.toContain('Nenhum motivo escolhido');
    tentar[0].click();
    await responder([MOTIVO_DA_ETAPA]);
    expect(textoDaEtapa()).toContain('Documentação completa.');
  });
});
