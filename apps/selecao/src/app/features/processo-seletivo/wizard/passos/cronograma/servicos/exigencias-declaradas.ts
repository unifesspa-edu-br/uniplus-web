import { comEscopoPeloCodigo } from '@uniplus/shared-data/configuracao';
import { rotulosDeModalidade } from '@uniplus/shared-inscricao/formulario';
import { rotulosDasModalidades } from '../../../modalidades-do-processo';
import type { ExigenciaDeDocumento, FaseDoCronograma } from '../../../processo-seletivo.models';
import type { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { comAlcanceDeTodasAsFases } from '../../../shared/exigencias/alcance-das-exigencias';
import {
  exigenciasLocalizadas,
  type ExigenciaLocalizada,
  type RepeticaoDaExigencia,
} from '../../../shared/exigencias/consulta-das-exigencias';
import { nomeDoTipoDeDocumento } from '../../../shared/exigencias/nome-do-tipo-de-documento';
import { sufixoDaPosicao } from '../../../shared/exigencias/nomes-das-exigencias';
import {
  exigenciaDecideResultado,
  temNormaResolvida,
} from '../../../shared/exigencias/exigencias-documentais';
import { faltaOFormulario } from '../../../shared/exigencias/formulario-da-exigencia';
import {
  dominiosDoGatilho,
  dadosParaGatilho,
  type DadoEscolhivel,
  nomesDoCatalogo,
  podeAlcancarModalidade,
  problemasDoGatilho,
  recusasDeFaseDoGatilho,
} from '../../../shared/gatilho-de-exigencia';
import {
  orientacaoDaRecusaDaRepeticao,
  type NomesDaOrientacao,
} from '../../../shared/orientacao-da-recusa-do-dado';
import {
  camposDaRepeticao,
  codigosDosFormulariosDaFase,
  fasesNoCronograma,
  recusaDaRepeticao,
  type LugarDaExigencia,
  type ProducaoDosDados,
} from '../../../shared/producao-dos-dados';
import { producaoDoRascunho } from '../../../shared/producao-do-rascunho';
import type { CatalogoDeDocumentos } from '../catalogos/catalogo-de-documentos.service';
import type { CatalogoDeFases } from '../catalogos/catalogo-de-fases.service';
import type { CatalogoDeDados } from '../catalogos/catalogo-de-dados.service';
import type { ExigenciaDeclarada } from '../conferencia-das-exigencias-declaradas';

/** O que a conferência das exigências lê dos catálogos, para nomear documento, dado e fase. */
export type CatalogosDasExigencias = Pick<CatalogoDeDocumentos, 'tiposDocumento'> &
  Pick<CatalogoDeDados, 'dados'> &
  Pick<CatalogoDeFases, 'fasePorId' | 'nomeDaFase'>;

/** O que se consulta ao julgar cada exigência, lido uma vez do rascunho e dos catálogos. */
interface ContextoDasExigencias {
  readonly nomePorId: ReadonlyMap<string, string>;
  readonly fasePorCodigo: ReadonlyMap<string, FaseDoCronograma>;
  readonly ofertadas: readonly string[];
  readonly dadoPorCodigo: ReadonlyMap<string, DadoEscolhivel>;
  readonly nomePorCodigo: ReadonlyMap<string, string>;
  readonly producao: ProducaoDosDados;
  readonly nomes: NomesDaOrientacao;
}

/**
 * Os dados que o gatilho pode citar, conferidos contra o MESMO catálogo que a superfície da fase
 * oferece: o que a tela não soube propor, ela também não sabe validar, e apontar um dado que o
 * editor não mostra deixaria o operador sem o que fazer.
 */
function dadosDoGatilhoPorCodigo(
  store: Pick<ProcessoSeletivoStore, 'draft'>,
  catalogos: CatalogosDasExigencias,
  ofertadas: readonly string[],
): ReadonlyMap<string, DadoEscolhivel> {
  const dados = catalogos.dados();
  const condicoes = store.draft().atendimento.condicoes.map((condicao) => condicao.codigo);
  const dominios = dominiosDoGatilho(dados, condicoes, ofertadas);
  const rotulos = rotulosDeModalidade(dados, rotulosDasModalidades(store.draft()));
  const dadosDoGatilho = dadosParaGatilho(dados, dominios, rotulos);
  return new Map(dadosDoGatilho.map((dado) => [dado.codigo, dado]));
}

function contextoDasExigencias(
  fases: readonly FaseDoCronograma[],
  store: Pick<ProcessoSeletivoStore, 'draft' | 'modalidadesDoProcesso' | 'oferta'>,
  catalogos: CatalogosDasExigencias,
): ContextoDasExigencias {
  const ofertadas = [...new Set(store.modalidadesDoProcesso())];
  return {
    ...nomesEFases(fases, catalogos),
    ofertadas,
    dadoPorCodigo: dadosDoGatilhoPorCodigo(store, catalogos, ofertadas),
    ...nomesDosDados(catalogos),
    producao: producaoDasExigencias(fases, store, catalogos),
  };
}

function nomesDosDados(catalogos: CatalogosDasExigencias) {
  const nomePorCodigo = nomesDoCatalogo(catalogos.dados());
  const nomes: NomesDaOrientacao = {
    dado: (codigo) => nomePorCodigo.get(codigo) ?? codigo,
    fase: catalogos.nomeDaFase(),
  };
  return { nomePorCodigo, nomes };
}

function nomesEFases(fases: readonly FaseDoCronograma[], catalogos: CatalogosDasExigencias) {
  return {
    nomePorId: new Map(catalogos.tiposDocumento().map((tipo) => [tipo.id, tipo.nome])),
    fasePorCodigo: new Map(fases.map((fase) => [fase.codigo, fase])),
  };
}

function producaoDasExigencias(
  fases: readonly FaseDoCronograma[],
  store: Pick<ProcessoSeletivoStore, 'draft' | 'oferta'>,
  catalogos: CatalogosDasExigencias,
): ProducaoDosDados {
  return producaoDoRascunho(
    store.draft().formulario,
    fasesNoCronograma(fases, catalogos.fasePorId()),
    comEscopoPeloCodigo(catalogos.dados()),
    store.oferta.derivacoesDaOferta(),
  );
}

/** Os problemas da fase e do gatilho que a exigência carrega, sem repetir a mesma orientação. */
function problemasDeFaseDaExigencia(
  exigencia: LugarDaExigencia & ExigenciaDeDocumento,
  repeticao: RepeticaoDaExigencia | null,
  contexto: ContextoDasExigencias,
): readonly string[] {
  const { producao, nomes } = contexto;
  const recusas = recusasDeFaseDoGatilho(
    exigencia,
    producao,
    nomes,
    camposDaRepeticao(repeticao?.grupo ?? null, producao),
  ).map((recusa) => recusa.orientacao);
  return [...new Set([...problemaDaRepeticao(repeticao, exigencia, producao, nomes), ...recusas])];
}

/**
 * As exigências que o rascunho declara, na forma que a conferência entende: o nome que a
 * pessoa lê, se a exigência decide o resultado e se a norma que a sustenta está resolvida.
 *
 * Percorre as exigências, não os tipos de documento: a norma é declarada POR exigência, e o
 * mesmo documento pode decidir o resultado numa fase e não na outra. Confere o que a gravação
 * envia: o documento que vale em todas as fases é materializado também na fase acrescentada
 * depois do regime, e só assim a cópia dela é conferida antes do envio.
 */
export function exigenciasDeclaradas(
  fases: readonly FaseDoCronograma[],
  store: Pick<ProcessoSeletivoStore, 'draft' | 'modalidadesDoProcesso' | 'oferta'>,
  catalogos: CatalogosDasExigencias,
): readonly ExigenciaDeclarada[] {
  const contexto = contextoDasExigencias(fases, store, catalogos);
  const localizadas = exigenciasLocalizadas(materializadasNas(fases, store));
  return localizadas.map(({ documento, repeticao }, indice) =>
    exigenciaDeclarada(documento, repeticao, contexto, posicaoNaFase(localizadas, indice)),
  );
}

function materializadasNas(
  fases: readonly FaseDoCronograma[],
  store: Pick<ProcessoSeletivoStore, 'draft'>,
) {
  return comAlcanceDeTodasAsFases(
    store.draft().documentos,
    fases.map((fase) => fase.codigo),
  );
}

/** O que a fase em que a exigência cai diz dela: se existe e se tem o formulário. */
function situacaoNaFase(exigencia: ExigenciaDeDocumento, contexto: ContextoDasExigencias) {
  const fase = contexto.fasePorCodigo.get(exigencia.faseCodigo);
  if (fase === undefined) {
    return { faseViva: false, semFormulario: false };
  }
  return {
    faseViva: true,
    semFormulario:
      faltaOFormulario(
        exigencia.formularioCodigo,
        codigosDosFormulariosDaFase(contexto.producao, fase.codigo),
      ) !== null,
  };
}

/** O sufixo que a lista da fase usa para o documento repetido nela: " (1º de 2)". */
function posicaoNaFase(localizadas: readonly ExigenciaLocalizada[], indice: number): string {
  const { documento } = localizadas[indice];
  const iguais = localizadas.filter(
    (outra) =>
      outra.documento.faseCodigo === documento.faseCodigo &&
      outra.documento.tipoDocumentoId === documento.tipoDocumentoId,
  );
  return sufixoDaPosicao(iguais.indexOf(localizadas[indice]), iguais.length);
}

function exigenciaDeclarada(
  exigencia: ExigenciaDeDocumento,
  repeticao: RepeticaoDaExigencia | null,
  contexto: ContextoDasExigencias,
  posicao: string,
): ExigenciaDeclarada {
  return {
    ...identificacaoDaExigencia(exigencia, contexto, posicao),
    decideResultado: exigenciaDecideResultado(exigencia),
    normaResolvida: temNormaResolvida(exigencia.basesLegais),
    ...caracteristicasDaExigencia(exigencia, contexto),
    ...problemasDaExigencia(exigencia, repeticao, contexto),
  };
}

/** Como a pessoa localiza a exigência: o documento, a posição entre os iguais e a fase. */
function identificacaoDaExigencia(
  exigencia: ExigenciaDeDocumento,
  contexto: ContextoDasExigencias,
  posicao: string,
) {
  const { tipoDocumentoId, tipoDocumentoNome, faseCodigo } = exigencia;
  const nomeDaFase = contexto.nomes.fase(faseCodigo);
  return {
    nome: nomeDoTipoDeDocumento(contexto.nomePorId.get(tipoDocumentoId), tipoDocumentoNome),
    faseNome: nomeDaFase === faseCodigo ? 'fase não informada' : nomeDaFase,
    posicaoNaFase: posicao,
    faseCodigo,
  };
}

function caracteristicasDaExigencia(
  exigencia: ExigenciaDeDocumento,
  contexto: ContextoDasExigencias,
) {
  const { faseViva, semFormulario } = situacaoNaFase(exigencia, contexto);
  return {
    faseViva,
    alcancaModalidade: contexto.ofertadas.some((codigo) =>
      podeAlcancarModalidade(exigencia, codigo),
    ),
    semFormulario,
  };
}

function problemasDaExigencia(
  exigencia: ExigenciaDeDocumento,
  repeticao: RepeticaoDaExigencia | null,
  contexto: ContextoDasExigencias,
) {
  return {
    problemasDeGatilho: problemasDoGatilho(
      exigencia,
      contexto.dadoPorCodigo,
      contexto.nomePorCodigo,
    ),
    problemasDeFase: problemasDeFaseDaExigencia(exigencia, repeticao, contexto),
  };
}

/** A repetição que não vale onde o documento é cobrado, dita com o que fazer; nada quando vale ou não há. */
function problemaDaRepeticao(
  repeticao: RepeticaoDaExigencia | null,
  lugar: LugarDaExigencia,
  producao: ProducaoDosDados,
  nomes: NomesDaOrientacao,
): readonly string[] {
  const recusa = repeticao === null ? null : recusaDaRepeticao(repeticao.grupo, lugar, producao);
  return recusa === null || repeticao === null
    ? []
    : [orientacaoDaRecusaDaRepeticao(recusa, producao, nomes, repeticao.herdada)];
}
