import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type {
  DocumentoDaConfiguracao,
  DocumentoDaConfiguracaoBanca,
} from '@uniplus/shared-data/selecao';
import {
  DocumentoDaConfiguracaoBancasFormaDaSessaoForma,
  DocumentoDaConfiguracaoBancasFormaDeAtribuicaoAosAvaliadores,
  DocumentoDaConfiguracaoBancasRegraDeDeliberacaoCriterio,
  DocumentoDaConfiguracaoBancasRegraDeDeliberacaoDesempate,
  DocumentoDaConfiguracaoBancasRegraDeDeliberacaoEncerramento,
  DocumentoDaConfiguracaoBancasRegraDeDeliberacaoModo,
  DocumentoDaConfiguracaoBancasRegraDeDeliberacaoSemUnanimidade,
  DocumentoDaConfiguracaoComunsConsequenciaDoDescumprimento,
  DocumentoDaConfiguracaoCondicoesCondicaoOperador,
} from '@uniplus/shared-data/selecao';

export type Banca = DocumentoDaConfiguracaoBanca;
export type Item = NonNullable<Banca['itensDeConferencia']>[number];
export type Regra = NonNullable<Banca['regraDeDeliberacao']>;

function condicaoFicticia(chave: string): NonNullable<Item['condicoes']>[number][number] {
  return {
    codigoDoDado: `DADO_${chave.toUpperCase()}`,
    operador: DocumentoDaConfiguracaoCondicoesCondicaoOperador.IGUAL,
    operadorRotulo: 'Igual a',
    valor: true,
  };
}

function itemFicticio(chave: string, texto: string): Item {
  return { chave, texto, condicoes: [[condicaoFicticia(chave)]] };
}

export const primeiroItem = itemFicticio('item_ficticio', 'Texto original fictício');
export const segundoItem = itemFicticio('segundo_ficticio', 'Segundo texto fictício');

export const regraCompleta: Regra = {
  modo: DocumentoDaConfiguracaoBancasRegraDeDeliberacaoModo.COLEGIADA_COM_VOTACAO,
  modoRotulo: 'Colegiada',
  integrantes: 3,
  minimoDeIntegrantesExigido: 2,
  faixaDeIntegrantes: { minimo: 2, maximo: 5 },
  suplentes: 1,
  quorum: 2,
  criterio: DocumentoDaConfiguracaoBancasRegraDeDeliberacaoCriterio.MAIORIA_SIMPLES,
  criterioRotulo: 'Maioria simples',
  desempate: DocumentoDaConfiguracaoBancasRegraDeDeliberacaoDesempate.VOTO_DA_PRESIDENCIA,
  desempateRotulo: 'Presidência',
  encerramento: DocumentoDaConfiguracaoBancasRegraDeDeliberacaoEncerramento.PRESIDENCIA_NO_QUORUM,
  encerramentoRotulo: 'Quórum atingido',
  semUnanimidade: DocumentoDaConfiguracaoBancasRegraDeDeliberacaoSemUnanimidade.NOVA_VOTACAO,
  semUnanimidadeRotulo: 'Nova votação',
  temVicePresidente: true,
};

export const sessaoCompleta: NonNullable<Banca['formaDaSessao']> = {
  forma: DocumentoDaConfiguracaoBancasFormaDaSessaoForma.PRESENCIAL,
  formaRotulo: 'Presencial',
  local: 'Sala fictícia',
  enderecoInstitucional: 'https://reuniao.exemplo.invalid/sala-ficticia',
};

export const bancaCompleta: Banca = {
  id: '0196b3c2-7d4e-7a51-9c2f-3e8b5a1d6f40',
  chave: 'banca_ficticia',
  tipoBancaCodigo: 'BANCA_ANALISE_RECURSOS',
  tipoBancaNome: 'Banca de recursos',
  consequenciaDaAusencia:
    DocumentoDaConfiguracaoComunsConsequenciaDoDescumprimento.ELIMINA_DO_PROCESSO,
  consequenciaDaAusenciaRotulo: 'Eliminação',
  categoriasDocumentoCodigos: ['CATEGORIA_FICTICIA'],
  categoriasDocumentoNomes: ['Categoria fictícia'],
  limiteDeCadastrosPorAvaliador: 8,
  formaDeAtribuicaoAosAvaliadores:
    DocumentoDaConfiguracaoBancasFormaDeAtribuicaoAosAvaliadores.MANUAL,
  formaDeAtribuicaoAosAvaliadoresRotulo: 'Manual',
  modalidadesDaConvocacao: ['AC'],
  impedeQuemAvaliouDeJulgarORecurso: true,
  criterioDeAtribuicaoDoRecurso: 'SOMENTE_OUTRO_AVALIADOR',
  presidenciaPodeRedesignarAnalise: true,
  presidenciaPodeRedesignarRecurso: false,
  bancaQueJulgaORecurso: 'OUTRA_BANCA_DA_ANALISE',
  formaDaSessao: sessaoCompleta,
  declaracaoDeParticipacao: { liberacao: { data: '2027-02-01T03:00:00Z' } },
  itensDeConferencia: [primeiroItem, segundoItem],
  regraDeDeliberacao: regraCompleta,
};

/** Campos que a tela não conhece e que a API pode devolver em versão futura do contrato. */
export const bancaComCamposDesconhecidos: Banca = {
  ...bancaCompleta,
  futuroDaBanca: 7,
  regraDeDeliberacao: { ...regraCompleta, futuroDaRegra: 'valor' },
} as Banca;

export const lugarDaBanca = { tipo: 'etapa', chave: 'etapa_prova_objetiva' } as const;

function lerJson<T>(caminhoDoRepositorio: string): T {
  return JSON.parse(
    readFileSync(resolve(process.cwd(), '../..', caminhoDoRepositorio), 'utf8'),
  ) as T;
}

/** O exemplo do contrato, com a banca dada no lugar das bancas da primeira etapa. */
export function documentoCom(banca: Banca): DocumentoDaConfiguracao {
  const exemplo = lerJson<DocumentoDaConfiguracao>(
    'libs/shared-data/openapi/exemplos/selecao/inscricao-pelo-sistema.json',
  );
  return {
    ...exemplo,
    etapas: (exemplo.etapas ?? []).map((etapa, indice) =>
      indice === 0 ? { ...etapa, bancas: [banca] } : etapa,
    ),
  };
}

export function bancasDaPrimeiraEtapa(documento: DocumentoDaConfiguracao): readonly Banca[] {
  return documento.etapas?.[0]?.bancas ?? [];
}

type No = { $ref?: string; properties?: Record<string, No>; items?: No };

function esquemasDoContrato(): Record<string, No> {
  return lerJson<Record<string, No>>(
    'libs/shared-data/src/lib/api/selecao/documento-da-configuracao.esquemas.json',
  );
}

function percorrerEsquema(
  esquemas: Record<string, No>,
  no: No,
  prefixo: string,
  visitados: readonly string[],
): string[] {
  const referencia = no.$ref ?? '';
  if (referencia !== '' && visitados.includes(referencia)) return [];
  const atual = referencia === '' ? no : esquemas[referencia.split('/').pop() ?? ''];
  const proximos = referencia === '' ? visitados : [...visitados, referencia];
  return [
    ...percorrerPropriedades(esquemas, atual, prefixo, proximos),
    ...percorrerItens(esquemas, atual, prefixo, proximos),
  ];
}

function percorrerPropriedades(
  esquemas: Record<string, No>,
  objeto: No,
  prefixo: string,
  visitados: readonly string[],
): string[] {
  return Object.entries(objeto.properties ?? {}).flatMap(([campo, filho]) => [
    `${prefixo}${campo}`,
    ...percorrerEsquema(esquemas, filho, `${prefixo}${campo}.`, visitados),
  ]);
}

function percorrerItens(
  esquemas: Record<string, No>,
  lista: No,
  prefixo: string,
  visitados: readonly string[],
): string[] {
  if (!lista.items) return [];
  return percorrerEsquema(esquemas, lista.items, `${prefixo.replace(/\.$/, '')}[].`, visitados);
}

/** Todos os caminhos de propriedade do esquema, seguindo referências e itens de lista. */
export function caminhosDoEsquema(nome: string): string[] {
  const esquemas = esquemasDoContrato();
  const raiz = esquemas[nome];
  if (!raiz) throw new Error(`Esquema do contrato ausente: ${nome}`);
  return semRepetidos(percorrerEsquema(esquemas, raiz, '', []));
}

/** Os mesmos caminhos, lidos de um valor: uma lista com vários itens soma os campos de todos. */
export function caminhosDoValor(valor: unknown, prefixo = ''): string[] {
  if (Array.isArray(valor))
    return valor.flatMap((item) => caminhosDoValor(item, `${prefixo.replace(/\.$/, '')}[].`));
  if (valor === null || typeof valor !== 'object') return [];
  return Object.entries(valor).flatMap(([campo, filho]) => [
    `${prefixo}${campo}`,
    ...caminhosDoValor(filho, `${prefixo}${campo}.`),
  ]);
}

export function semRepetidos(caminhos: readonly string[]): string[] {
  return [...new Set(caminhos)].sort();
}

/** O objeto sem os campos dados: o que a edição apaga de propósito. */
export function omitir<T extends object, K extends keyof T>(objeto: T, ...campos: K[]): Omit<T, K> {
  const copia = { ...objeto };
  for (const campo of campos) delete copia[campo];
  return copia;
}
