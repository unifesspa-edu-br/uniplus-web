import type { ValorJson } from '@uniplus/shared-inscricao/formulario';
import type {
  AvaliacaoDaInscricaoDto,
  ComprovanteDaInscricaoDto,
  InscricaoDto,
} from '@uniplus/shared-data/selecao';
import { ORDEM_LISTA_DE_ESPERA } from '../config/tipos';
import { ANOTACAO_RESUMO, type ResumoCenario } from '../relatorio/resumo-cenario';
import { ErroMensagemSegura } from '../relatorio/erro-mensagem-segura';
import { higienizarTextoRelatorio } from '../relatorio/mascarar-pii';
import type { APIRequestContext, TestInfo } from '@playwright/test';
import type { CenarioRegressao, ConfiguracaoAmbienteRegressao } from '../config/tipos';
import { obterTokenAcesso } from './autenticacao-api';
import {
  avaliarRespostas,
  iniciarInscricao,
  limparInscricaoAnterior,
  obterComprovanteInscricao,
  obterFormulariosInscricao,
  obterInscricaoAtual,
  submeterInscricao,
  type AutenticacaoEnvio,
  type DestinoInscricao,
  type FormularioApresentadoDto,
  type ResultadoEnvioApi,
  type OfertaDoProcesso,
  type TermoDoFormulario,
} from './cliente-selecao-api';
import { resolverProcessoParaExecucao } from './processo-isolado';
import { montarRespostas, avaliarRegrasDoFormulario } from './respostas-do-cenario';
import { resolverOferta } from './ofertas-do-cenario';
import { descreverEnvio } from './conferencia-de-recusa';

type OfertasEscolhidas = { readonly primeira: string; readonly segunda: string | null };

const GUID_INEXISTENTE = '00000000-0000-0000-0000-000000000099';

export interface ResultadoCenarioExecutado {
  readonly envio: ResultadoEnvioApi;
  readonly avaliacao: AvaliacaoDaInscricaoDto;
  readonly comprovante: ComprovanteDaInscricaoDto | null;
  readonly fadaGravado: boolean | null;
  readonly termosAceitosGravados: readonly string[];
}

export function codigosDasModalidades(avaliacao: AvaliacaoDaInscricaoDto): string[] {
  return avaliacao.modalidades?.itens.map((item) => item.codigo) ?? [];
}

function resolverOfertasDoCenario(
  cenario: CenarioRegressao,
  ofertas: readonly OfertaDoProcesso[],
): OfertasEscolhidas {
  return {
    primeira: resolverOferta(cenario.opcoesDeCurso.primeira, ofertas),
    segunda: cenario.opcoesDeCurso.segunda
      ? resolverOferta(cenario.opcoesDeCurso.segunda, ofertas)
      : null,
  };
}

function montarEscolhaListaDeEspera(
  cenario: CenarioRegressao,
  primeiraId: string,
  segundaId: string | null,
): string | null {
  const escolha = cenario.opcoesDeCurso.listaDeEspera;
  if (escolha === 'PRIMEIRA') {
    return primeiraId;
  }
  if (escolha === 'SEGUNDA') {
    return segundaId;
  }
  return escolha === 'FORA_DAS_OPCOES' ? GUID_INEXISTENTE : null;
}

function converterAceite(formularioCodigo: string, termo: TermoDoFormulario) {
  return {
    formularioCodigo,
    codigo: termo.codigo,
    versaoId: termo.versaoId,
    hashVersao: termo.conteudo?.hashVersao ?? '',
  };
}

function termosDeFormulario(form: FormularioApresentadoDto): readonly TermoDoFormulario[] {
  return form.formulario?.termos ?? [];
}

function avaliarTermos(
  form: FormularioApresentadoDto,
  avaliacao: AvaliacaoDaInscricaoDto,
  respostas: Readonly<Record<string, ValorJson>>,
) {
  if (!form.formulario) throw new ErroMensagemSegura('Formulário não apresentado.');
  const modalidades = codigosDasModalidades(avaliacao);
  return avaliarRegrasDoFormulario(form.formulario, { ...respostas }, { MODALIDADE: modalidades });
}

export function montarAceitesDosFormularios(
  cenario: CenarioRegressao,
  formularios: readonly FormularioApresentadoDto[],
  avaliacao: AvaliacaoDaInscricaoDto,
  respostas: Readonly<Record<string, ValorJson>>,
): readonly Record<string, unknown>[] {
  return formularios.flatMap((form) => {
    const regras = avaliarTermos(form, avaliacao, respostas);
    return aceitarTermosVisiveis(form, regras, cenario);
  });
}

function aceitarTermosVisiveis(
  form: FormularioApresentadoDto,
  regras: ReturnType<typeof avaliarTermos>,
  cenario: CenarioRegressao,
): readonly Record<string, unknown>[] {
  const visiveis = new Set(
    regras.termos.filter((item) => item.visivel === 'VERDADEIRO').map((item) => item.codigo),
  );
  return termosDeFormulario(form)
    .filter((termo) => visiveis.has(termo.codigoNasRegras))
    .filter(
      (termo) => cenario.aceitarTermosObrigatorios || termo.codigo !== cenario.omitirTermoCodigo,
    )
    .map((termo) => converterAceite(form.codigo, termo));
}

function descreverListaGravada(comprovante: ComprovanteDaInscricaoDto | null): string | null {
  const ordem = comprovante?.escolhasDeCurso?.ordemDaOpcaoNaListaDeEspera ?? null;
  if (ordem === ORDEM_LISTA_DE_ESPERA.PRIMEIRA) {
    return 'PRIMEIRA';
  }
  if (ordem === ORDEM_LISTA_DE_ESPERA.SEGUNDA) {
    return 'SEGUNDA';
  }
  return comprovante ? 'NENHUMA' : null;
}

export function registrarResumo(testInfo: TestInfo, executado: ResultadoCenarioExecutado): void {
  const modalidades = codigosDasModalidades(executado.avaliacao).map(higienizarTextoRelatorio);
  const resumo: ResumoCenario = {
    envio: descreverEnvio(executado.envio),
    modalidadesGravadas: modalidades,
    fadaGravado: executado.fadaGravado,
    listaDeEsperaGravada: descreverListaGravada(executado.comprovante),
    termosAceitos: executado.termosAceitosGravados.map(higienizarTextoRelatorio),
  };
  testInfo.annotations.push({ type: ANOTACAO_RESUMO, description: JSON.stringify(resumo) });
}

async function prepararSessaoInscricao(
  request: APIRequestContext,
  destino: DestinoInscricao,
  token: string,
) {
  await limparInscricaoAnterior(request, destino, token);
  const inscricao = await iniciarInscricao(request, destino, token);
  const formularios = await obterFormulariosInscricao(request, destino, token);
  return { inscricao, formularios };
}

function montarCorpoSubmissao(
  cenario: CenarioRegressao,
  ofertas: OfertasEscolhidas,
  aceites: readonly Record<string, unknown>[],
  respostas: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const espera = montarEscolhaListaDeEspera(cenario, ofertas.primeira, ofertas.segunda);
  return {
    ...corpoAvaliacao(respostas, ofertas),
    ofertaCursoListaDeEsperaId: espera,
    aceites,
  };
}

function extrairFadaGravado(gravada: InscricaoDto | null): boolean | null {
  const fadaValor = gravada?.formulario?.respostas?.['SOLICITA_FATOR_ATENUACAO'];
  return typeof fadaValor === 'boolean' ? fadaValor : null;
}

async function lerEstadoGravado(
  request: APIRequestContext,
  destino: DestinoInscricao,
  token: string,
  envio: ResultadoEnvioApi,
) {
  if (!envio.recibo) {
    return { envio, comprovante: null, fadaGravado: null };
  }
  const [comprovante, gravada] = await Promise.all([
    obterComprovanteInscricao(request, destino.apiBaseUrl, envio.recibo, token),
    obterInscricaoAtual(request, destino, token),
  ]);
  return { envio, comprovante, fadaGravado: extrairFadaGravado(gravada) };
}

async function submeterEColetarEstadoGravado(
  request: APIRequestContext,
  destino: DestinoInscricao,
  auth: AutenticacaoEnvio,
  corpo: Record<string, unknown>,
) {
  const envio = await submeterInscricao(request, destino, auth, corpo);
  return lerEstadoGravado(request, destino, auth.token, envio);
}

function corpoAvaliacao(respostas: Readonly<Record<string, unknown>>, ofertas: OfertasEscolhidas) {
  return {
    respostas,
    ofertaCursoId: ofertas.primeira,
    ofertaCursoSegundaOpcaoId: ofertas.segunda,
  };
}

async function avaliarInscricaoDoCenario(
  request: APIRequestContext,
  destino: DestinoInscricao,
  token: string,
  cenario: CenarioRegressao,
) {
  const { inscricao, formularios } = await prepararSessaoInscricao(request, destino, token);
  const ofertas = resolverOfertasDoCenario(cenario, inscricao.escolhasDeCurso?.ofertas ?? []);
  const respostas = montarRespostas(cenario, formularios, token);
  const corpo = corpoAvaliacao(respostas, ofertas);
  const avaliacao = await avaliarRespostas(request, destino, token, corpo);
  return { inscricao, formularios, ofertas, avaliacao, respostas };
}

function aceitesDaPreparacao(
  cenario: CenarioRegressao,
  prep: Awaited<ReturnType<typeof avaliarInscricaoDoCenario>>,
) {
  return montarAceitesDosFormularios(cenario, prep.formularios, prep.avaliacao, prep.respostas);
}

async function avaliarESubmeter(
  request: APIRequestContext,
  destino: DestinoInscricao,
  token: string,
  cenario: CenarioRegressao,
): Promise<ResultadoCenarioExecutado> {
  const prep = await avaliarInscricaoDoCenario(request, destino, token, cenario);
  const aceites = aceitesDaPreparacao(cenario, prep);
  const corpo = montarCorpoSubmissao(cenario, prep.ofertas, aceites, prep.respostas);
  const auth = { token, etag: prep.inscricao.eTag };
  const gravado = await submeterEColetarEstadoGravado(request, destino, auth, corpo);
  const termosAceitosGravados =
    gravado.comprovante?.formulario?.termosAceitos?.map((t) => t.codigo) ?? [];
  return { ...gravado, avaliacao: prep.avaliacao, termosAceitosGravados };
}

export async function executarCenarioViaApi(
  request: APIRequestContext,
  config: ConfiguracaoAmbienteRegressao,
  cenario: CenarioRegressao,
  testInfo: TestInfo,
): Promise<ResultadoCenarioExecutado> {
  const processoId = await resolverProcessoParaExecucao(request, config, cenario.edital);
  const token = await obterTokenAcesso(request, config, 'candidato');
  const destino = { apiBaseUrl: config.apiBaseUrl, processoId };
  const resultado = await avaliarESubmeter(request, destino, token, cenario);
  registrarResumo(testInfo, resultado);
  return resultado;
}
