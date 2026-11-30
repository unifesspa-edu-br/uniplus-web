import { prazoDoServidor } from './prazo-de-envio';
import {
  type ConsequenciaDoDescumprimentoCodigo,
  type FatoColetadoDto,
  type FormularioDto,
} from '@uniplus/shared-data/selecao';
import { cabecalhoParaEnvio, itensParaEnvio, termosParaEnvio } from './codigos-do-formulario';
export {
  cabecalhoParaEnvio,
  itensParaEnvio,
  itensParaEnvioSemSecao,
  termosParaEnvio,
} from './codigos-do-formulario';
import {
  clausulasDaResposta,
  paginasEmOrdem,
  semDadosBasicos,
  todosOsCampos,
  type ConteudoDoFormulario,
  type PaginaDoFormulario,
  type ExibicaoEObrigatoriedade,
  type GrupoDoFormulario,
  type Impedimento,
  type ItemDoFormulario,
  type PredicadoNoWire,
  type RegrasDoCampo,
  type RestricaoDeValor,
  type TermoDoFormulario,
} from '@uniplus/shared-inscricao/formulario';

import type { FormularioDoProcessoNoRascunho } from '../../processo-seletivo.models';
/**
 * Um formulário do processo entre a forma em que a API o devolve (`FormularioDto`,
 * dentro do processo) e a do editor (`ConteudoDoFormulario`, a das entradas da API). A leitura traz
 * a obrigatoriedade como objeto e campos só de exibição; a escrita os quer como token e predicado,
 * sem o que é do catálogo.
 */

type CondicoesDoDto = FatoColetadoDto['regras']['exibicao'];

function predicado(condicoes: CondicoesDoDto): PredicadoNoWire {
  return condicoes === null || condicoes.length === 0 ? null : clausulasDaResposta(condicoes);
}

type RestricaoDoDto = FatoColetadoDto['regras']['restricoes'][number];

function entradasDoDto(entradas: RestricaoDoDto['entradas']): RestricaoDeValor['entradas'] {
  return (
    entradas?.map((entrada) => ({
      quando: predicado(entrada.quando),
      valores: entrada.valores,
    })) ?? null
  );
}

function restricaoDoDto(restricao: RestricaoDoDto): RestricaoDeValor {
  return {
    tipo: restricao.tipo.codigo,
    minimo: restricao.minimo,
    maximo: restricao.maximo,
    entradas: entradasDoDto(restricao.entradas),
    fatos: restricao.fatos,
    dataMinima: restricao.dataMinima,
    dataMaxima: restricao.dataMaxima,
  };
}

type GrupoDoFormularioDto = FormularioDto['coleta']['grupos'][number];
type TermoDoFormularioDto = FormularioDto['termos'][number];
type PaginaDoFormularioDto = FormularioDto['paginas'][number];
type RegrasDoGrupoOuTermoDto = GrupoDoFormularioDto['regras'];

function regrasDoDto(regras: RegrasDoGrupoOuTermoDto): ExibicaoEObrigatoriedade {
  return {
    exibicao: predicado(regras.exibicao),
    obrigatoriedade: {
      tipo: regras.obrigatoriedade.tipo.codigo,
      predicado: predicado(regras.obrigatoriedade.predicado),
    },
  };
}

function regrasDoCampoDoDto(regras: FatoColetadoDto['regras']): RegrasDoCampo {
  return {
    ...regrasDoDto(regras),
    restricoes: regras.restricoes.length === 0 ? null : regras.restricoes.map(restricaoDoDto),
    impedimento: impedimentoDoDto(regras.impedimento),
  };
}

function itemDoDto(fato: FatoColetadoDto): ItemDoFormulario {
  const { apresentacao } = fato;
  return {
    fatoCodigo: fato.fatoCodigo,
    ordem: fato.ordem,
    paginaCodigo: fato.paginaCodigo,
    apresentacao: {
      rotulo: apresentacao.rotulo,
      tipoDeCampo: apresentacao.tipoDeCampo.codigo,
      ajuda: apresentacao.ajuda,
      pedirConfirmacao: apresentacao.pedirConfirmacao,
    },
    regras: regrasDoCampoDoDto(fato.regras),
  };
}

function impedimentoDoDto(
  impedimento: FatoColetadoDto['regras']['impedimento'],
): Impedimento | null {
  return impedimento === null
    ? null
    : { quando: predicado(impedimento.quando), mensagem: impedimento.mensagem };
}

function ocorrenciasDoDto(ocorrencias: GrupoDoFormularioDto['ocorrencias']) {
  return {
    minimo: ocorrencias.minimo,
    maximo: ocorrencias.maximo,
    incluiCandidato: ocorrencias.incluiCandidato,
  };
}

function grupoDoDto(grupo: GrupoDoFormularioDto): GrupoDoFormulario {
  return {
    codigo: grupo.codigo,
    ordem: grupo.ordem,
    rotulo: grupo.rotulo,
    paginaCodigo: grupo.paginaCodigo,
    ocorrencias: ocorrenciasDoDto(grupo.ocorrencias),
    regras: regrasDoDto(grupo.regras),
    subitens: grupo.subitens.map(itemDoDto),
  };
}

function termoDoDto(termo: TermoDoFormularioDto): TermoDoFormulario {
  return {
    codigo: termo.codigo,
    ordem: termo.ordem,
    termo: { termoId: termo.termo.termoId, versaoId: termo.termo.versaoId },
    regras: regrasDoDto(termo.regras),
  };
}

function paginaDoDto(pagina: PaginaDoFormularioDto): PaginaDoFormulario {
  const { apresentacao } = pagina;
  return {
    codigo: pagina.codigo,
    ordem: pagina.ordem,
    tipo: pagina.tipo.codigo,
    bloco: pagina.bloco?.codigo ?? null,
    apresentacao: {
      titulo: apresentacao.titulo,
      descricao: apresentacao.descricao,
      aviso: apresentacao.aviso,
    },
    exibicao: predicado(pagina.exibicao),
  };
}

/** O formulário do processo na forma do editor. O processo não tem pressuposto: os outros formulários citam a inscrição. */
export function conteudoDoFormulario(dto: FormularioDto): ConteudoDoFormulario {
  return {
    titulo: dto.titulo,
    paginas: dto.paginas.map(paginaDoDto),
    itens: dto.coleta.itens.map(itemDoDto),
    grupos: dto.coleta.grupos.map(grupoDoDto),
    termos: dto.termos.map(termoDoDto),
    pressupostos: [],
  };
}

/** Um passo da gravação de um formulário, na ordem em que a API o aceita. */
export type PassoDaGravacao = 'cabecalho' | 'itensSemSecao' | 'itens' | 'termos';

/**
 * O formulário como a gravação o compara: a fase pelo id, a obrigatoriedade, a consequência da
 * falta de envio e o conteúdo do editor.
 */
export interface FormularioParaGravar {
  readonly faseId: string | null;
  readonly obrigatorio: boolean;
  readonly consequenciaDaFaltaDeEnvio: ConsequenciaDoDescumprimentoCodigo | null;
  readonly inicioDoEnvio?: string | null;
  readonly fimDoEnvio?: string | null;
  readonly conteudo: ConteudoDoFormulario;
  readonly valoresDoDocumento: readonly string[] | null;
}

export type FormularioLido = Omit<FormularioParaGravar, 'valoresDoDocumento'>;

/** O formulário que o servidor tem, na forma que a gravação o compara. */
export function paraGravarDoServidor(formulario: FormularioDto): FormularioLido {
  return {
    faseId: formulario.faseId,
    obrigatorio: formulario.obrigatorio,
    consequenciaDaFaltaDeEnvio: formulario.consequenciaDaFaltaDeEnvio?.codigo ?? null,
    ...prazoDoServidor(formulario),
    conteudo: conteudoDoFormulario(formulario),
  };
}

const mesmo = (um: unknown, outro: unknown): boolean =>
  JSON.stringify(um) === JSON.stringify(outro);

/** A página sem a posição: o que a distingue de si mesma noutro lugar. */
function semOrdem(pagina: PaginaDoFormulario): PaginaDoFormulario {
  return { ...pagina, ordem: 0 };
}

/**
 * Se a única mudança nas páginas foi acrescentar seções: as do servidor continuam todas, iguais e na
 * mesma ordem relativa. Aí o cabeçalho pode ir primeiro, porque os itens gravados continuam
 * dentro de seções que existem e na ordem delas.
 */
function soAcrescentouPaginas(
  servidor: ConteudoDoFormulario,
  desejado: ConteudoDoFormulario,
): boolean {
  const antes = paginasEmOrdem(semDadosBasicos(servidor));
  const depois = paginasEmOrdem(semDadosBasicos(desejado)).filter((pagina) =>
    antes.some((a) => a.codigo === pagina.codigo),
  );
  return (
    antes.length === depois.length &&
    antes.every((pagina, indice) => mesmo(semOrdem(pagina), semOrdem(depois[indice])))
  );
}

/**
 * A ordem dos PUTs de um formulário. A API confere cada parte contra o que está gravado da outra
 * — o cabeçalho contra os itens gravados, os itens contra as páginas gravadas —, então reordenar ou
 * remover seção com itens não tem ordem simples que funcione. Nesse caso os itens vão antes sem
 * seção (o rascunho aceita), o cabeçalho depois, e os itens de novo com a seção. Só o que mudou em
 * relação ao servidor é enviado, cada parte comparada pelo mesmo mapeamento do envio.
 */
export function planoDeGravacao(
  servidor: FormularioLido | null,
  desejado: FormularioComFase,
): readonly PassoDaGravacao[] {
  const passos =
    servidor === null
      ? passosDaPrimeiraGravacao(desejado)
      : passosDeAtualizacao(servidor, desejado);
  const termosMudaram = !mesmo(
    termosParaEnvio(desejado.conteudo),
    servidor === null ? { termos: [] } : termosParaEnvio(servidor.conteudo),
  );
  return termosMudaram ? [...passos, 'termos'] : passos;
}

function passosDaPrimeiraGravacao(desejado: FormularioParaGravar): readonly PassoDaGravacao[] {
  const enviados = itensParaEnvio(
    desejado.conteudo,
    desejado.conteudo,
    desejado.valoresDoDocumento,
  );
  const temItens = enviados === null || enviados.itens.length + (enviados.grupos ?? []).length > 0;
  return temItens ? ['cabecalho', 'itens'] : ['cabecalho'];
}

type FormularioComFase = FormularioParaGravar & { readonly faseId: string };

function cabecalhoMudou(servidor: FormularioLido, desejado: FormularioComFase): boolean {
  return !mesmo(
    cabecalhoParaEnvio(desejado),
    cabecalhoParaEnvio({ ...servidor, faseId: servidor.faseId ?? '' }),
  );
}

function paginasMudaram(servidor: FormularioLido, desejado: FormularioComFase): boolean {
  return !mesmo(
    semDadosBasicos(desejado.conteudo).paginas,
    semDadosBasicos(servidor.conteudo).paginas,
  );
}

function passosDeAtualizacao(
  servidor: FormularioLido,
  desejado: FormularioComFase,
): readonly PassoDaGravacao[] {
  const itensMudaram = itensForamAlterados(servidor, desejado);
  if (paginasMudaram(servidor, desejado) && itensMudaram) {
    return soAcrescentouPaginas(servidor.conteudo, desejado.conteudo)
      ? ['cabecalho', 'itens']
      : ['itensSemSecao', 'cabecalho', 'itens'];
  }
  return [
    ...(cabecalhoMudou(servidor, desejado) ? (['cabecalho'] as const) : []),
    ...(itensMudaram ? (['itens'] as const) : []),
  ];
}

function itensForamAlterados(servidor: FormularioLido, desejado: FormularioComFase): boolean {
  return !mesmo(
    itensParaEnvio(desejado.conteudo, servidor.conteudo, desejado.valoresDoDocumento),
    itensParaEnvio(servidor.conteudo, servidor.conteudo, desejado.valoresDoDocumento),
  );
}

/** Os fatos que o formulário coleta: os itens, os campos dos grupos e os próprios códigos dos grupos. */
export function fatosColetadosPor(conteudo: ConteudoDoFormulario): readonly string[] {
  return [
    ...todosOsCampos(conteudo).map((campo) => campo.fatoCodigo),
    ...(conteudo.grupos ?? []).map((grupo) => grupo.codigo),
  ];
}

/** Registra o que entrou agora para que possa sair quando deixar de ser exigido. */
export function fatosAcrescentados(
  antes: ConteudoDoFormulario,
  depois: ConteudoDoFormulario,
): readonly string[] {
  const anteriores = new Set(fatosColetadosPor(antes));
  return fatosColetadosPor(depois).filter((codigo) => !anteriores.has(codigo));
}

/** Os fatos que os formulários do servidor coletam, fora o do código dado. */
export function fatosDosOutrosFormularios(
  formularios: readonly FormularioDto[],
  codigo: string,
): readonly string[] {
  return [
    ...new Set(
      formularios
        .filter((formulario) => formulario.codigo !== codigo)
        .flatMap((formulario) => fatosColetadosPor(conteudoDoFormulario(formulario))),
    ),
  ];
}

/** O processo como a leitura dos formulários o precisa: os formulários e as fases, para resolver a fase pelo código. */
export interface ProcessoComFormularios {
  readonly formularios: readonly FormularioDto[];
  readonly cronogramaFases: readonly {
    readonly id: string;
    readonly codigo: string;
    readonly faseCanonica: { readonly coletaInscricao: boolean };
  }[];
}

/** O formulário do servidor na forma do rascunho: o conteúdo pelo mesmo mapeamento da gravação e a fase pelo código. */
export function formularioDoServidor(
  dto: ProcessoComFormularios,
  formulario: FormularioDto,
): FormularioDoProcessoNoRascunho {
  return {
    codigo: formulario.codigo,
    gravado: true,
    faseCodigo: dto.cronogramaFases.find((f) => f.id === formulario.faseId)?.codigo ?? '',
    obrigatorio: formulario.obrigatorio,
    consequenciaDaFaltaDeEnvio: formulario.consequenciaDaFaltaDeEnvio?.codigo ?? null,
    ...prazoDoServidor(formulario),
    conteudo: conteudoDoFormulario(formulario),
    modeloOrigemCodigo: formulario.modeloOrigem?.codigo ?? null,
  };
}

/**
 * O formulário de inscrição do servidor: o obrigatório da fase que coleta inscrição. Nulo quando o
 * processo ainda não o tem.
 */
export function formularioDaInscricaoDoServidor(dto: ProcessoComFormularios): FormularioDto | null {
  const fasesDaInscricao = new Set(
    dto.cronogramaFases.filter((fase) => fase.faseCanonica.coletaInscricao).map((fase) => fase.id),
  );
  return (
    dto.formularios.find(
      (formulario) =>
        formulario.obrigatorio &&
        formulario.faseId !== null &&
        fasesDaInscricao.has(formulario.faseId),
    ) ?? null
  );
}

/**
 * Se os formulários do rascunho diferem dos gravados no que a gravação enviaria — conteúdo, e
 * formulário acrescentado ou removido. A fase fica de fora: não muda o que uma simulação avalia.
 */
export function rascunhoDifereDoGravado(
  gravados: readonly FormularioDto[],
  rascunho: readonly { readonly codigo: string; readonly conteudo: ConteudoDoFormulario }[],
  valoresDoDocumento: readonly string[] | null,
): boolean {
  if (gravados.length !== rascunho.length) return true;
  return rascunho.some(({ codigo, conteudo }) => {
    const gravado = gravados.find((formulario) => formulario.codigo === codigo);
    return gravado === undefined || gravacaoMudaria(gravado, conteudo, valoresDoDocumento);
  });
}

function gravacaoMudaria(
  gravado: FormularioDto,
  conteudo: ConteudoDoFormulario,
  valoresDoDocumento: readonly string[] | null,
): boolean {
  const servidor = { ...paraGravarDoServidor(gravado), faseId: '' };
  return planoDeGravacao(servidor, { ...servidor, conteudo, valoresDoDocumento }).length > 0;
}
