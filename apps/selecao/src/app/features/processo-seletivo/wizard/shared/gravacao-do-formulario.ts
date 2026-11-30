import { HttpContext } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiResult, ProblemDetails, STATUS_HTTP } from '@uniplus/shared-core/http';
import { FormulariosDoProcessoApi } from '@uniplus/shared-data/selecao';

import {
  cabecalhoParaEnvio,
  itensParaEnvio,
  itensParaEnvioSemSecao,
  planoDeGravacao,
  termosParaEnvio,
  type FormularioParaGravar,
  type FormularioLido,
  type PassoDaGravacao,
} from '../passos/formulario/formulario-do-processo';
import { camposComImpedimentoIncompleto } from '../passos/formulario/impedimentos-do-formulario';
import { GravacaoDoProcesso, RecursoDoProcesso } from './gravacao/gravacao-do-processo';
import type {
  ResultadoDaGravacaoDoFormulario,
  ResultadoGravacao,
} from './gravacao/resultado-da-gravacao';

/** Limite digitado no formulário que não é número: a gravação nem sai, porque a API recusa número em texto. */
const LIMITE_QUE_NAO_E_NUMERO: ProblemDetails = {
  type: 'about:blank',
  title: 'Há limites ou deslocamentos do formulário que não são números.',
  status: STATUS_HTTP.RECUSA_DE_NEGOCIO,
  code: 'uniplus.client.numero_invalido',
  traceId: '',
};

/** Impedimento sem a condição ou sem a mensagem: a gravação nem sai, para não inventar o que falta. */
const IMPEDIMENTO_INCOMPLETO: ProblemDetails = {
  type: 'about:blank',
  title: 'Há impedimento de campo do formulário sem a condição ou sem a mensagem ao candidato.',
  status: STATUS_HTTP.RECUSA_DE_NEGOCIO,
  code: 'uniplus.client.impedimento_incompleto',
  traceId: '',
};

type FormularioDesejado = FormularioParaGravar & { readonly faseId: string };

/** Por onde a gravação passa: o registro de idempotência e a API do formulário. */
export interface DestinoDaGravacaoDoFormulario {
  readonly gravacao: GravacaoDoProcesso;
  readonly api: FormulariosDoProcessoApi;
  readonly aplicacaoDeModelo?: boolean;
}

interface AlvoDoFormulario {
  readonly processoSeletivoId: string;
  readonly codigo: string;
}

/**
 * Grava o formulário seguindo o plano: só o que difere do servidor, na ordem em
 * que a API aceita cada parte. Para no primeiro passo recusado; os anteriores ficaram gravados, e
 * quem chama relê o processo para comparar a próxima tentativa com o que ficou.
 *
 * Antes do primeiro passo confere que os itens podem ser enviados: o cabeçalho não se grava se eles
 * não puderem. Cada parte tem a sua chave, e o corpo leva o código: a mesma lista enviada a dois
 * formulários é outro comando.
 */
export async function gravarFormulario(
  destino: DestinoDaGravacaoDoFormulario,
  alvo: AlvoDoFormulario,
  servidor: FormularioLido | null,
  desejado: FormularioDesejado,
): Promise<ResultadoDaGravacaoDoFormulario> {
  const problem = problemaDosItens(servidor, desejado);
  if (problem !== null) return { ok: false, problem, cabecalhoAceito: servidor !== null };
  return gravarOsPassos(destino, alvo, servidor, desejado);
}

function problemaDosItens(
  servidor: FormularioLido | null,
  desejado: FormularioDesejado,
): ProblemDetails | null {
  const { conteudo, valoresDoDocumento } = desejado;
  const lido = servidor?.conteudo ?? conteudo;
  if (itensParaEnvio(conteudo, lido, valoresDoDocumento) !== null) return null;
  return camposComImpedimentoIncompleto(conteudo).length > 0
    ? IMPEDIMENTO_INCOMPLETO
    : LIMITE_QUE_NAO_E_NUMERO;
}

async function gravarOsPassos(
  destino: DestinoDaGravacaoDoFormulario,
  alvo: AlvoDoFormulario,
  servidor: FormularioLido | null,
  desejado: FormularioDesejado,
): Promise<ResultadoDaGravacaoDoFormulario> {
  let cabecalhoAceito = servidor !== null;
  const contexto = { ...desejado, lido: servidor?.conteudo ?? desejado.conteudo };
  for (const passo of planoDeGravacao(servidor, desejado)) {
    const resultado = await gravarPasso(destino, alvo, passo, contexto);
    if (passo === 'cabecalho' && resultado.ok) cabecalhoAceito = true;
    if (!resultado.ok) return { ...resultado, cabecalhoAceito };
  }
  return { ok: true, cabecalhoAceito };
}

type FormularioNaGravacao = FormularioDesejado & { readonly lido: FormularioDesejado['conteudo'] };

type Gravador = (
  destino: DestinoDaGravacaoDoFormulario,
  alvo: AlvoDoFormulario,
  desejado: FormularioNaGravacao,
) => Promise<ResultadoDoPasso>;

type ResultadoDoPasso = ResultadoGravacao & Pick<ResultadoDaGravacaoDoFormulario, 'corpoEnviado'>;

const GRAVADORES: Readonly<Record<PassoDaGravacao, Gravador>> = {
  cabecalho: gravarCabecalho,
  itens: (destino, alvo, desejado) => gravarItens(destino, alvo, desejado, false),
  itensSemSecao: (destino, alvo, desejado) => gravarItens(destino, alvo, desejado, true),
  termos: gravarTermos,
};

function gravarPasso(
  destino: DestinoDaGravacaoDoFormulario,
  alvo: AlvoDoFormulario,
  passo: PassoDaGravacao,
  desejado: FormularioNaGravacao,
): Promise<ResultadoDoPasso> {
  return GRAVADORES[passo](destino, alvo, desejado);
}

async function gravarCabecalho(
  { gravacao, api, aplicacaoDeModelo }: DestinoDaGravacaoDoFormulario,
  { processoSeletivoId, codigo }: AlvoDoFormulario,
  desejado: FormularioNaGravacao,
): Promise<ResultadoDoPasso> {
  const corpo = cabecalhoParaEnvio(desejado);
  const resultado = await gravarParte(
    { gravacao, api, aplicacaoDeModelo },
    'cabecalhoDoFormulario',
    { codigo, corpo },
    (pedido, contexto) =>
      api.definirCabecalhoDoFormulario(processoSeletivoId, pedido.codigo, pedido.corpo, contexto),
  );
  return { ...resultado, corpoEnviado: corpo };
}

async function gravarItens(
  { gravacao, api, aplicacaoDeModelo }: DestinoDaGravacaoDoFormulario,
  { processoSeletivoId, codigo }: AlvoDoFormulario,
  desejado: FormularioNaGravacao,
  semSecao: boolean,
): Promise<ResultadoDoPasso> {
  const corpo = corpoDosItens(desejado, semSecao);
  if (corpo === null) return { ok: false, problem: LIMITE_QUE_NAO_E_NUMERO };
  return enviarItens({ gravacao, api, aplicacaoDeModelo }, { processoSeletivoId, codigo }, corpo);
}

async function enviarItens(
  destino: DestinoDaGravacaoDoFormulario,
  alvo: AlvoDoFormulario,
  corpo: NonNullable<ReturnType<typeof corpoDosItens>>,
): Promise<ResultadoDoPasso> {
  const enviar = destino.api.definirItensDoFormulario.bind(destino.api, alvo.processoSeletivoId);
  const resultado = await gravarParte(
    destino,
    'itensDoFormulario',
    { codigo: alvo.codigo, corpo },
    (pedido, contexto) => enviar(pedido.codigo, pedido.corpo, contexto),
  );
  return { ...resultado, corpoEnviado: corpo };
}

function corpoDosItens(desejado: FormularioNaGravacao, semSecao: boolean) {
  const { conteudo, lido, valoresDoDocumento } = desejado;
  return semSecao
    ? itensParaEnvioSemSecao(conteudo)
    : itensParaEnvio(conteudo, lido, valoresDoDocumento);
}

async function gravarTermos(
  { gravacao, api, aplicacaoDeModelo }: DestinoDaGravacaoDoFormulario,
  { processoSeletivoId, codigo }: AlvoDoFormulario,
  desejado: FormularioNaGravacao,
): Promise<ResultadoDoPasso> {
  const corpo = termosParaEnvio(desejado.conteudo);
  const resultado = await gravarParte(
    { gravacao, api, aplicacaoDeModelo },
    'termosDoFormulario',
    { codigo, corpo },
    (pedido, contexto) =>
      api.definirTermosDoFormulario(processoSeletivoId, pedido.codigo, pedido.corpo, contexto),
  );
  return { ...resultado, corpoEnviado: corpo };
}

function gravarParte<C>(
  destino: DestinoDaGravacaoDoFormulario,
  recurso: RecursoDoProcesso,
  corpo: C,
  enviar: (corpo: C, contexto: HttpContext) => Observable<ApiResult<void>>,
) {
  return destino.aplicacaoDeModelo
    ? destino.gravacao.gravar(recurso, corpo, (contexto) => enviar(corpo, contexto))
    : destino.gravacao.gravarPasso(recurso, corpo, enviar, 'Formulário');
}
