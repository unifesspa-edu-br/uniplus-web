import {
  dadosCitadosPeloConteudo,
  SECAO_DADOS_BASICOS,
  todosOsCampos,
  type ConteudoDoFormulario,
  type ItemDoFormulario,
} from '@uniplus/shared-inscricao/formulario';
import { codigoComNome } from '@uniplus/shared-utils';
import type {
  CriterioDesempateConfigurado,
  DerivacaoDeDado,
  ExigenciaDeDocumento,
  ExigenciasDoRascunho,
  FormularioDoProcessoNoRascunho,
  WizardDraft,
} from '../../processo-seletivo.models';
import { todasAsExigencias } from '../../shared/exigencias/consulta-das-exigencias';
import type { RegraDaModalidadeOfertada } from '../../shared/regras-das-modalidades';
import {
  desempateUsaDataDeNascimento,
  DADO_DATA_NASCIMENTO,
} from '../desempate/desempate-por-idade';
import { dadosColetadosPor } from './formulario-do-processo';
import { conteudoDaInscricao, formularioDaInscricao } from './formularios-do-rascunho';

/** O que o processo cita, fora do próprio formulário: exigências, derivação, desempate e os formulários que não são a inscrição. */
export interface CitantesNoProcesso {
  readonly documentos: ExigenciasDoRascunho;
  readonly derivacao: readonly DerivacaoDeDado[];
  readonly desempate: readonly CriterioDesempateConfigurado[];
  /** Os formulários que não são a inscrição, cujas regras citam o que a inscrição coleta. */
  readonly outrosFormularios?: readonly FormularioDoProcessoNoRascunho[];
  /** As regras de aplicabilidade das modalidades ofertadas, como o servidor as congelou. */
  readonly modalidades?: readonly RegraDaModalidadeOfertada[];
}

export function citantesDoRascunho(
  rascunho: Pick<WizardDraft, 'documentos' | 'formulario' | 'desempate'>,
  modalidades: readonly RegraDaModalidadeOfertada[],
  fasesDaInscricao: ReadonlySet<string>,
): CitantesNoProcesso {
  const inscricao = formularioDaInscricao(rascunho.formulario, fasesDaInscricao);
  return {
    documentos: rascunho.documentos,
    derivacao: rascunho.formulario.derivacao,
    desempate: rascunho.desempate,
    outrosFormularios: rascunho.formulario.formularios.filter((outro) => outro !== inscricao),
    modalidades,
  };
}

/** Como a frase de recusa nomeia o documento e o dado. */
export interface NomesDosCitantes {
  readonly documento: (
    exigencia: Pick<ExigenciaDeDocumento, 'tipoDocumentoId' | 'tipoDocumentoNome'>,
  ) => string;
  readonly dado: (codigo: string) => string;
}

/** Para quem só quer saber QUEM cita, não como a frase o nomeia. */
const SEM_NOMES: NomesDosCitantes = {
  documento: (exigencia) => exigencia.tipoDocumentoId,
  dado: (codigo) => codigo,
};

/**
 * Quem, no processo, cita cada dado: os documentos cujo gatilho o usa, as regras de derivação que
 * dependem dele, o desempate por maior idade, que ordena pela data de nascimento, e os formulários
 * que não são a inscrição, cujas regras citam o que a inscrição coleta. É a fonte única
 * do que o formulário de inscrição precisa coletar (o campo entra sozinho) e do que não pode sair
 * dele (a remoção é recusada com o motivo). As citações de dentro do formulário ficam com o editor.
 */
export function quemCitaNoProcesso(
  processo: CitantesNoProcesso,
  nomes: NomesDosCitantes = SEM_NOMES,
): ReadonlyMap<string, readonly string[]> {
  const citacoes: Citacao[] = [
    ...citacoesDosDocumentos(processo, nomes),
    ...citacoesDaDerivacao(processo, nomes),
    ...citacoesDasModalidades(processo),
    ...citacoesDoDesempate(processo),
    ...citacoesDosOutrosFormularios(processo),
  ];

  return agruparPorDado(citacoes);
}

function agruparPorDado(citacoes: Citacao[]): ReadonlyMap<string, readonly string[]> {
  const citantes = new Map<string, string[]>();
  for (const { dado, quem } of citacoes) {
    const atuais = citantes.get(dado) ?? [];
    if (!atuais.includes(quem)) citantes.set(dado, [...atuais, quem]);
  }
  return citantes;
}

/** Um dado e quem o cita. */
interface Citacao {
  readonly dado: string;
  readonly quem: string;
}

function citacoesDosDocumentos(processo: CitantesNoProcesso, nomes: NomesDosCitantes): Citacao[] {
  return todasAsExigencias(processo.documentos).flatMap((exigencia) =>
    exigencia.condicoes.map((condicao) => ({
      dado: condicao.dado,
      quem: `o documento “${nomes.documento(exigencia)}”`,
    })),
  );
}

function citacoesDaDerivacao(processo: CitantesNoProcesso, nomes: NomesDosCitantes): Citacao[] {
  return processo.derivacao.flatMap((config) =>
    dadosCitadosPelaDerivacao(config.regras)
      .filter((dado) => dado !== config.codigoDado)
      .map((dado) => ({
        dado,
        quem: `as regras que calculam “${nomes.dado(config.codigoDado)}”`,
      })),
  );
}

function citacoesDasModalidades(processo: CitantesNoProcesso): Citacao[] {
  return (processo.modalidades ?? []).flatMap((modalidade) =>
    dadosCitadosPeloPredicado(modalidade.regra).map((dado) => ({
      dado,
      quem: `a regra de quem concorre em ${codigoComNome(modalidade.codigo, modalidade.nome)}`,
    })),
  );
}

function citacoesDoDesempate(processo: CitantesNoProcesso): Citacao[] {
  return desempateUsaDataDeNascimento(processo.desempate)
    ? [{ dado: DADO_DATA_NASCIMENTO, quem: 'o desempate por maior idade' }]
    : [];
}

/** O que o formulário cita dos próprios campos não depende da inscrição. */
function citacoesDosOutrosFormularios(processo: CitantesNoProcesso): Citacao[] {
  return (processo.outrosFormularios ?? []).flatMap((outra) => {
    const proprios = new Set(dadosColetadosPor(outra.conteudo));
    return [...dadosCitadosPeloConteudo(outra.conteudo)]
      .filter((dado) => !proprios.has(dado))
      .map((dado) => ({ dado, quem: `o formulário ${outra.codigo}` }));
  });
}

/** O motivo, por dado, de o campo não poder sair: alguém no processo o cita. */
export function remocoesTravadasPor(
  citantes: ReadonlyMap<string, readonly string[]>,
): ReadonlyMap<string, string> {
  return new Map(
    [...citantes].map(([dado, quem]) => [
      dado,
      `Não pode sair: ${quem.join(', ')} ${quem.length > 1 ? 'dependem' : 'depende'} deste dado. Desfaça a dependência antes de remover o campo.`,
    ]),
  );
}

/**
 * Os campos que o formulário coleta e nada no certame usa: nenhuma exigência os cita, nenhuma
 * regra de derivação nem regra de modalidade ofertada depende deles, o desempate não os usa e nenhuma regra do próprio formulário
 * nem dos outros formulários os cita. Os dados básicos ficam de fora: a API os
 * coleta em toda inscrição.
 *
 * Não é erro — um edital pode querer coletar algo por outra razão —, e por isso não bloqueia a
 * gravação. É aviso porque a maior parte destes campos entrou sozinha, por causa de um gatilho
 * que depois foi apagado: a remoção automática só alcança o que ESTA sessão acrescentou.
 * Enquanto sobrevive, é dado pessoal pedido ao candidato sem finalidade declarada.
 */
export function camposSemUsoDeclarado(
  rascunho: Pick<WizardDraft, 'documentos' | 'formulario' | 'desempate'>,
  modalidades: readonly RegraDaModalidadeOfertada[],
  fasesDaInscricao: ReadonlySet<string>,
): readonly ItemDoFormulario[] {
  const citantes = quemCitaNoProcesso(citantesDoRascunho(rascunho, modalidades, fasesDaInscricao));
  return camposSemCitacao(conteudoDaInscricao(rascunho.formulario, fasesDaInscricao), citantes);
}

/** Os dados básicos ficam de fora, pois são coletados em toda inscrição. */
function camposSemCitacao(
  conteudo: ConteudoDoFormulario,
  citantes: ReadonlyMap<string, readonly string[]>,
): readonly ItemDoFormulario[] {
  const citados = new Set([...citantes.keys(), ...dadosCitadosPeloConteudo(conteudo)]);
  return todosOsCampos(conteudo).filter(
    (campo) => campo.paginaCodigo !== SECAO_DADOS_BASICOS && !citados.has(campo.dadoCodigo),
  );
}

/**
 * Os dados que as regras de derivação de um dado citam, lidas na forma opaca em que elas
 * trafegam — a mesma do contrato, uma lista de cláusulas por regra.
 */
export function dadosCitadosPelaDerivacao(regras: unknown): readonly string[] {
  if (!Array.isArray(regras)) return [];
  return regras.flatMap((regra: unknown) =>
    typeof regra === 'object' && regra !== null && 'quando' in regra
      ? dadosCitadosPeloPredicado((regra as { quando: unknown }).quando)
      : [],
  );
}

/**
 * Os dados citados num predicado em forma normal disjuntiva — a lista de cláusulas, cada uma com
 * as suas condições. O `quando` de uma regra de derivação chega ao rascunho como valor opaco.
 */
export function dadosCitadosPeloPredicado(predicado: unknown): readonly string[] {
  if (!Array.isArray(predicado)) return [];
  return predicado.flatMap((clausula: unknown) =>
    Array.isArray(clausula)
      ? clausula.flatMap((condicao: unknown) =>
          typeof condicao === 'object' &&
          condicao !== null &&
          'dado' in condicao &&
          typeof (condicao as { dado: unknown }).dado === 'string'
            ? [(condicao as { dado: string }).dado]
            : [],
        )
      : [],
  );
}
