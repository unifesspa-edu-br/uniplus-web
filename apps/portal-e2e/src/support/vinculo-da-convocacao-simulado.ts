import type { Page, Route } from '@playwright/test';
import type {
  ConsultaDeVinculoDto,
  FormularioDaConvocacaoDto,
  SituacaoDoVinculoAtivoCodigo,
} from '@uniplus/shared-data/selecao';
import { responder, type RespostaDaApi } from './convocacao-simulada';
import {
  abrirFormularioComDocumentos,
  FormularioComDocumentos,
  LAUDO,
} from './documentos-da-convocacao-simulados';
import {
  abrirFormularioQueEnvia,
  CAMINHO_DO_ENVIO,
  FormularioQueRecebeEnvios,
} from './envio-da-convocacao-simulado';

export const REQUERIMENTO = 'Requerimento de cancelamento de vínculo';
export const TITULO_DA_RECUSA = 'Vínculo de graduação ainda não verificado';
export const DETALHE_DA_RECUSA =
  'Ainda não conseguimos verificar se você tem vínculo ativo de graduação na Unifesspa. Use «Verificar de novo» e envie depois da verificação.';
export const DOCUMENTO_QUE_FALTA = 'Envie o laudo médico.';

const CAMINHO_DA_CONSULTA = /\/inscricao\/convocacoes\/[^/]+\/consulta-de-vinculo$/;
// 20h de 02/02 em Belém e já 03/02 no fuso do navegador dos testes.
const CONSULTADA_EM = '2027-02-02T23:00:00Z';

type Situacao = 'PENDENTE' | 'COM_VINCULO' | 'SEM_VINCULO';

const SITUACOES: Record<Situacao, ConsultaDeVinculoDto['situacao']> = {
  PENDENTE: { codigo: 'PENDENTE' as SituacaoDoVinculoAtivoCodigo, rotulo: 'Ainda não verificado' },
  COM_VINCULO: { codigo: 'COM_VINCULO' as SituacaoDoVinculoAtivoCodigo, rotulo: 'Com vínculo' },
  SEM_VINCULO: { codigo: 'SEM_VINCULO' as SituacaoDoVinculoAtivoCodigo, rotulo: 'Sem vínculo' },
};

const DO_VINCULO = {
  code: 'uniplus.selecao.preenchimento_da_convocacao.vinculo_nao_verificado',
  message: DETALHE_DA_RECUSA,
};
const DO_DOCUMENTO = {
  field: `documentos.exigencia-${LAUDO}`,
  code: 'uniplus.selecao.inscricao.documento_obrigatorio_ausente',
  message: DOCUMENTO_QUE_FALTA,
};

/** O topo é o da primeira recusa; com mais de uma, `errors` traz todas, a do vínculo por último. */
function recusaDoEnvio(topo: object): RespostaDaApi {
  return {
    status: 422,
    contentType: 'application/problem+json',
    corpo: {
      type: 'https://exemplo.unifesspa.edu.br/erros/envio-sem-verificacao',
      status: 422,
      traceId: '0'.repeat(32),
      ...topo,
    },
  };
}

const SO_A_DO_VINCULO = recusaDoEnvio({
  code: DO_VINCULO.code,
  title: TITULO_DA_RECUSA,
  detail: DETALHE_DA_RECUSA,
});
const A_DO_DOCUMENTO_E_A_DO_VINCULO = recusaDoEnvio({
  code: DO_DOCUMENTO.code,
  title: 'Falta um documento obrigatório',
  detail: DO_DOCUMENTO.message,
  errors: [DO_DOCUMENTO, DO_VINCULO],
});

function consultaDeVinculo(situacao: Situacao): ConsultaDeVinculoDto {
  const pendente = situacao === 'PENDENTE';
  return {
    situacao: SITUACOES[situacao],
    consultadaEm: pendente ? null : CONSULTADA_EM,
    podeVerificar: pendente,
  };
}

/** Responde a cada pedido de verificação e conta os que chegaram. */
async function simularConsulta(
  page: Page,
  guardado: { consultas: number; readonly situacao: Situacao },
): Promise<void> {
  await page.route(CAMINHO_DA_CONSULTA, (rota) => {
    if (rota.request().method() === 'POST') guardado.consultas += 1;
    return responder(rota, {
      status: 200,
      contentType: 'application/vnd.uniplus.consulta-de-vinculo.v1+json',
      corpo: consultaDeVinculo(guardado.situacao),
    });
  });
}

/** Com vínculo, a API acrescenta o requerimento aos documentos obrigatórios. */
class FormularioComDocumentosEVinculo extends FormularioComDocumentos {
  consultas = 0;

  constructor(readonly situacao: Situacao) {
    super();
  }

  protected override conteudo(): FormularioDaConvocacaoDto {
    const conteudo = super.conteudo();
    const consulta = { ...conteudo, consultaDeVinculo: consultaDeVinculo(this.situacao) };
    if (this.situacao !== 'COM_VINCULO') return consulta;
    const [fase] = conteudo.documentos.fases;
    const [primeiro] = fase.documentos;
    const requerimento = { ...primeiro, exigenciaId: 'requerimento', nome: REQUERIMENTO };
    const documentos = [...fase.documentos, requerimento];
    return { ...consulta, documentos: { fases: [{ ...fase, documentos }] } };
  }

  override responderAosDocumentos(rota: Route): RespostaDaApi {
    if (!rota.request().url().endsWith('/avaliacoes')) return super.responderAosDocumentos(rota);
    return { status: 200, contentType: 'application/json', corpo: this.conteudo().documentos };
  }
}

/** Enquanto a verificação não termina, a API recusa o envio. */
class FormularioComVerificacaoPendente extends FormularioQueRecebeEnvios {
  consultas = 0;
  situacao: Situacao = 'PENDENTE';

  protected override conteudo(): FormularioDaConvocacaoDto {
    return { ...super.conteudo(), consultaDeVinculo: consultaDeVinculo(this.situacao) };
  }

  override receberEnvio(rota: Route): RespostaDaApi {
    const pendente = this.situacao === 'PENDENTE';
    if (pendente && rota.request().method() === 'POST') return SO_A_DO_VINCULO;
    return super.receberEnvio(rota);
  }
}

export async function abrirFormularioComVinculoVerificado(
  page: Page,
  situacao: 'COM_VINCULO' | 'SEM_VINCULO',
): Promise<FormularioComDocumentosEVinculo> {
  const guardado = new FormularioComDocumentosEVinculo(situacao);
  await simularConsulta(page, guardado);
  await abrirFormularioComDocumentos(page, [], guardado);
  return guardado;
}

export async function abrirFormularioComVinculoPendente(
  page: Page,
): Promise<FormularioComVerificacaoPendente> {
  const guardado = new FormularioComVerificacaoPendente();
  await simularConsulta(page, guardado);
  await abrirFormularioQueEnvia(page, guardado);
  return guardado;
}

/**
 * Na tela o laudo está enviado, para a seção dos documentos deixar seguir; o envio é recusado pelo
 * laudo e, por último, pelo vínculo não verificado.
 */
export async function abrirFormularioComRecusaDoLaudoEVinculoPendente(
  page: Page,
): Promise<FormularioComDocumentosEVinculo> {
  const guardado = new FormularioComDocumentosEVinculo('PENDENTE').comOLaudoEnviado();
  await page.route(CAMINHO_DO_ENVIO, (rota) => responder(rota, A_DO_DOCUMENTO_E_A_DO_VINCULO));
  await simularConsulta(page, guardado);
  await abrirFormularioComDocumentos(page, [], guardado);
  return guardado;
}
