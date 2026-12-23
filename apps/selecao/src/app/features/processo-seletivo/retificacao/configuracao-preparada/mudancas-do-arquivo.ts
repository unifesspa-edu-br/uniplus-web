import type {
  DocumentoDaConfiguracao,
  DocumentoDaConfiguracaoBanca,
  DocumentoDaConfiguracaoExigencia,
} from '@uniplus/shared-data/selecao';
import { descricaoDaSessao } from '../../wizard/shared/bancas/descricao-da-sessao';
import { diferencasDasBancas, type DiferencaDasBancas } from '../bancas/diferencas-das-bancas';
import { periodoLegivel } from '../data-legivel-da-retificacao';
import { encontrarParte, listarDatas, type ParteDaData } from '../datas-da-retificacao';
import { identidadeDaParte } from '../identidade-da-parte';
import { SEM_NOME_NO_CATALOGO } from '../nome-da-fase';
import { nomeDoFormulario } from '../nome-do-formulario';
import { mesmoConteudo } from './mesmo-conteudo';
import { semCamposSomenteDeLeitura } from './sem-campos-somente-de-leitura';

type Documento = DocumentoDaConfiguracao;
type Formulario = NonNullable<Documento['formularios']>[number];
type Etapa = NonNullable<Documento['etapas']>[number];

export interface SituacaoNoArquivo {
  readonly nome: string;
  readonly itens: readonly string[];
  /** O que se escreve abaixo de cada item, na mesma ordem deles. */
  readonly detalhes?: readonly (readonly string[])[];
  /** Passa do número de linhas quando uma linha reúne várias bancas. */
  readonly total: number;
}
export interface GrupoDeMudancas {
  readonly nome: string;
  readonly situacoes: readonly SituacaoNoArquivo[];
}
/** Os nomes que não estão no documento e vêm dos cadastros. */
export interface NomesDosCadastros {
  readonly exigencia: (exigencia: DocumentoDaConfiguracaoExigencia) => string;
  readonly banca: (banca: DocumentoDaConfiguracaoBanca | undefined) => string;
}

interface BancaNoResumo {
  readonly nome: string;
  readonly sessao: string | undefined;
}

interface Comparacao<T> {
  readonly antes: readonly T[];
  readonly depois: readonly T[];
  readonly chave: (item: T) => string;
}

/** O que entra, sai e muda quando a configuração do arquivo toma o lugar da publicada. */
export function mudancasDoArquivo(
  publicado: Documento,
  arquivo: Documento,
  nomes: NomesDosCadastros,
): GrupoDeMudancas[] {
  return [
    { nome: 'Fases', situacoes: mudancasDasFases(publicado, arquivo) },
    { nome: 'Etapas', situacoes: mudancasDasEtapas(publicado, arquivo) },
    { nome: 'Formulários', situacoes: mudancasDosFormularios(publicado, arquivo) },
    { nome: 'Documentos exigidos', situacoes: mudancasDasExigencias(publicado, arquivo, nomes) },
    { nome: 'Bancas', situacoes: mudancasDasBancas(publicado, arquivo, nomes) },
  ]
    .map((grupo) => ({ ...grupo, situacoes: grupo.situacoes.filter(({ itens }) => itens.length) }))
    .filter(({ situacoes }) => situacoes.length);
}

function novos<T>({ antes, depois, chave }: Comparacao<T>): T[] {
  const existentes = new Set(antes.map(chave));
  return depois.filter((item) => !existentes.has(chave(item)));
}

function retirados<T>({ antes, depois, chave }: Comparacao<T>): T[] {
  return novos({ antes: depois, depois: antes, chave });
}

function mudancasDasFases(publicado: Documento, arquivo: Documento): SituacaoNoArquivo[] {
  const fases = {
    antes: publicado.cronograma?.fases ?? [],
    depois: arquivo.cronograma?.fases ?? [],
    chave: ({ chave }: { chave: string }) => chave,
  };
  const nome = (fase: (typeof fases.antes)[number]) =>
    fase.tipoFaseNome === SEM_NOME_NO_CATALOGO
      ? `Fase ${SEM_NOME_NO_CATALOGO}`
      : identidadeDaParte('fase', fase).nome;
  return [
    situacao('Incluídas', novos(fases).map(comPeriodo(arquivo, 'fase', nome))),
    situacao('Retiradas', retirados(fases).map(nome)),
  ];
}

/** A etapa sem data acontece dentro da fase dela, o que é comum; a fase é que precisa de data. */
function comPeriodo<T extends { chave: string }>(
  arquivo: Documento,
  parte: ParteDaData,
  nome: (item: T) => string,
): (item: T) => string {
  const datas = listarDatas(arquivo);
  return (item) => {
    const periodo = encontrarParte({ parte, chave: item.chave }, datas);
    if (parte === 'etapa' && !periodo?.inicio && !periodo?.fim)
      return `${nome(item)}, sem data própria`;
    return `${nome(item)}: ${periodoLegivel(periodo?.inicio, periodo?.fim)}`;
  };
}

function mudancasDasEtapas(publicado: Documento, arquivo: Documento): SituacaoNoArquivo[] {
  const etapas = {
    antes: publicado.etapas ?? [],
    depois: arquivo.etapas ?? [],
    chave: ({ chave }: Etapa) => chave,
  };
  const nome = (documento: Documento) => (etapa: Etapa) =>
    `${nomeDaEtapa(etapa)} — fase ${nomeDaFaseDaEtapa(documento, etapa)}`;
  return [
    situacao('Incluídas', novos(etapas).map(comPeriodo(arquivo, 'etapa', nome(arquivo)))),
    situacao('Retiradas', retirados(etapas).map(nome(publicado))),
    situacao('Mudam de fase', mudancasDeFase(publicado, arquivo)),
  ];
}

function mudancasDeFase(publicado: Documento, arquivo: Documento): string[] {
  return (arquivo.etapas ?? []).flatMap((etapa) => {
    const anterior = publicado.etapas?.find(({ chave }) => chave === etapa.chave);
    if (!anterior || anterior.faseChave === etapa.faseChave) return [];
    const antes = nomeDaFaseDaEtapa(publicado, anterior);
    return `${nomeDaEtapa(etapa)}: passa da fase ${antes} para a fase ${nomeDaFaseDaEtapa(arquivo, etapa)}`;
  });
}

function nomeDaEtapa(etapa: Etapa): string {
  return identidadeDaParte('etapa', etapa).nome;
}

function nomeDaFaseDaEtapa(documento: Documento, etapa: Etapa): string {
  const fase = documento.cronograma?.fases?.find(({ chave }) => chave === etapa.faseChave);
  return fase ? identidadeDaParte('fase', fase).nome : 'não informada';
}

function mudancasDosFormularios(publicado: Documento, arquivo: Documento): SituacaoNoArquivo[] {
  return incluidosRetiradosEAlterados<Formulario>(publicado, arquivo, {
    itens: (documento) => documento.formularios ?? [],
    chave: ({ codigo }) => codigo,
    nome: ({ titulo }) => nomeDoFormulario(titulo),
    iguais: mesmoConteudo,
  });
}

function mudancasDasExigencias(
  publicado: Documento,
  arquivo: Documento,
  nomes: NomesDosCadastros,
): SituacaoNoArquivo[] {
  return incluidosRetiradosEAlterados<DocumentoDaConfiguracaoExigencia>(publicado, arquivo, {
    itens: (documento) => documento.documentosExigidos?.exigencias ?? [],
    chave: ({ chave }) => chave,
    nome: nomes.exigencia,
    iguais: mesmaExigencia,
  });
}

/** Sem tamanho no arquivo, vale o do tipo de documento, que a versão publicada já traz preenchido. */
function mesmaExigencia(
  publicada: DocumentoDaConfiguracaoExigencia,
  doArquivo: DocumentoDaConfiguracaoExigencia,
): boolean {
  const { tamanhoMaximoBytes } = doArquivo;
  return mesmoConteudo(
    tamanhoMaximoBytes == null ? { ...publicada, tamanhoMaximoBytes } : publicada,
    doArquivo,
  );
}

interface Leitura<T> {
  readonly itens: (documento: Documento) => readonly T[];
  readonly chave: (item: T) => string;
  readonly nome: (item: T) => string;
  readonly iguais: (publicado: T, doArquivo: T) => boolean;
}

function incluidosRetiradosEAlterados<T>(
  publicado: Documento,
  arquivo: Documento,
  leitura: Leitura<T>,
): SituacaoNoArquivo[] {
  const { itens, chave, nome } = leitura;
  const comparacao = { antes: itens(publicado), depois: itens(arquivo), chave };
  return [
    situacao('Incluídos', novos(comparacao).map(nome)),
    situacao('Retirados', retirados(comparacao).map(nome)),
    situacao('Alterados', alterados(publicado, arquivo, leitura).map(nome)),
  ];
}

/** Compara sem o que a API só devolve, e entrega os itens do arquivo com os nomes para mostrar. */
function alterados<T>(
  publicado: Documento,
  arquivo: Documento,
  { itens, chave, iguais }: Leitura<T>,
): T[] {
  const editaveis = itens(semCamposSomenteDeLeitura(arquivo));
  const anteriores = new Map(
    itens(semCamposSomenteDeLeitura(publicado)).map((item) => [chave(item), item]),
  );
  return itens(arquivo).filter((_, posicao) => {
    const anterior = anteriores.get(chave(editaveis[posicao]));
    return anterior !== undefined && !iguais(anterior, editaveis[posicao]);
  });
}

function mudancasDasBancas(
  publicado: Documento,
  arquivo: Documento,
  nomes: NomesDosCadastros,
): SituacaoNoArquivo[] {
  const diferencas = diferencasDasBancas(publicado, arquivo);
  const lista = (procurado: 'incluida' | 'retirada') =>
    diferencas.flatMap((item) => (item.estado === procurado ? [bancaNoResumo(item, nomes)] : []));
  const incluidas = lista('incluida');
  return [
    { ...situacaoDasBancas('Incluídas', incluidas), detalhes: sessoesDasBancas(incluidas) },
    situacaoDasBancas('Retiradas', lista('retirada')),
  ];
}

function situacao(nome: string, itens: readonly string[]): SituacaoNoArquivo {
  return { nome, itens, total: itens.length };
}

function bancaNoResumo(
  { banca, parte }: DiferencaDasBancas,
  nomes: NomesDosCadastros,
): BancaNoResumo {
  const sessao = banca?.formaDaSessao;
  return {
    nome: `${nomes.banca(banca)}, ${parte.tipo} ${parte.nome}`,
    sessao: sessao?.forma ? descricaoDaSessao(sessao) : undefined,
  };
}

/** Várias bancas do mesmo tipo no mesmo lugar têm o mesmo nome: a linha sai uma vez, com o total. */
function situacaoDasBancas(nome: string, bancas: readonly BancaNoResumo[]): SituacaoNoArquivo {
  const itens = porNome(bancas).map(([banca, { length }]) =>
    length === 1 ? banca : `${banca}: ${length} ${nome.toLocaleLowerCase('pt-BR')}`,
  );
  return { nome, itens, total: bancas.length };
}

/** A forma e o local da sessão, uma vez por local; o total só aparece quando não vale para todas. */
function sessoesDasBancas(bancas: readonly BancaNoResumo[]): string[][] {
  return porNome(bancas).map(([, iguais]) => {
    const sessoes = iguais.flatMap(({ sessao }) => sessao ?? []);
    return [...new Set(sessoes)].map((sessao) => {
      const quantidade = sessoes.filter((outra) => outra === sessao).length;
      const texto = sessao.charAt(0).toLocaleUpperCase('pt-BR') + sessao.slice(1);
      if (quantidade === iguais.length) return texto;
      return `${texto} (${quantidade} ${quantidade === 1 ? 'banca' : 'bancas'})`;
    });
  });
}

function porNome(bancas: readonly BancaNoResumo[]): [string, readonly BancaNoResumo[]][] {
  const nomes = [...new Set(bancas.map(({ nome }) => nome))];
  return nomes.map((nome) => [nome, bancas.filter((banca) => banca.nome === nome)]);
}
