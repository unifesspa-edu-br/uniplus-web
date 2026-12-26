import type {
  DocumentoDaConfiguracao,
  DocumentoDaConfiguracaoBanca,
  DocumentoDaConfiguracaoRegraRecurso,
  DocumentoDaConfiguracaoRecursoDaEtapa,
  DocumentoDaConfiguracaoPublicacaoPrevista,
  RegraDeDivisaoDeVotos,
} from '@uniplus/shared-data/selecao';
import { diferencasDosMotivos } from './diferencas-dos-motivos';
import { identidadeDaParte } from '../identidade-da-parte';
import { diferencasDaConferencia } from './diferencas-da-conferencia';
import { parametros } from './recurso-da-retificacao';
import { itemCorrespondente } from './item-correspondente';
import { camposDaSessaoEDeclaracao } from './diferencas-da-sessao-e-declaracao';
import { CAMPOS_NOVOS_DA_BANCA, type BancaComCamposNovos } from '../campos-novos-do-contrato';

type Banca = DocumentoDaConfiguracaoBanca;
type Recurso = DocumentoDaConfiguracaoRegraRecurso | DocumentoDaConfiguracaoRecursoDaEtapa;
export type Parte = {
  tipo: 'fase' | 'etapa';
  chave: string;
  faseChave: string;
  nome: string;
  bancas: readonly Banca[];
  recursos: readonly Recurso[];
  publicacoes: readonly DocumentoDaConfiguracaoPublicacaoPrevista[];
  divisao?: RegraDeDivisaoDeVotos;
};

export type AcaoDoMotivo = 'incluído' | 'retirado';

export interface CampoAlterado {
  readonly campo: string;
  readonly antes: unknown;
  readonly depois: unknown;
}

export interface DiferencaDasBancas {
  readonly parte: Parte;
  readonly estado:
    | 'incluida'
    | 'retirada'
    | 'alterada'
    | 'recurso'
    | 'publicacao'
    | 'divisao'
    | 'motivo'
    | 'origem'
    | 'vinculo'
    | 'formulario'
    | 'itemIncluido'
    | 'itemRetirado'
    | 'itemAlterado'
    | 'ordemDosItens';
  readonly descricao?: string;
  /** O motivo que entra ou sai, pelo nome e pelo lugar. */
  readonly motivo?: { readonly nome: string; readonly acao: AcaoDoMotivo };
  /** Só troca a ordem de uma lista em que a posição não conta. */
  readonly semEfeito?: boolean;
  readonly itemChave?: string;
  readonly posicaoDoFormulario?: number;
  readonly banca?: Banca;
  readonly posicaoDoRecurso?: number;
  readonly campos: readonly CampoAlterado[];
}

const CAMPOS_DA_BANCA = [
  'tipoBancaCodigo',
  'consequenciaDaAusencia',
  'limiteDeCadastrosPorAvaliador',
  'formaDeAtribuicaoAosAvaliadores',
  'modalidadesDaConvocacao',
  'categoriasDocumentoCodigos',
  'impedeQuemAvaliouDeJulgarORecurso',
] as const;
export const CAMPOS_DA_REGRA = [
  'modo',
  'integrantes',
  'faixaDeIntegrantes',
  'temVicePresidente',
  'suplentes',
  'quorum',
  'criterio',
  'desempate',
  'encerramento',
  'semUnanimidade',
] as const;

export function diferencasDasBancas(
  base: DocumentoDaConfiguracao,
  editado: DocumentoDaConfiguracao,
): DiferencaDasBancas[] {
  const anteriores = partes(base);
  const atuais = partes(editado);
  return [
    ...ordenarPartes(anteriores, atuais).flatMap((parte) =>
      compararParte(parte, anteriores, atuais),
    ),
    ...diferencasDaConferencia(base, editado, atuais),
    ...diferencasDosMotivos(base, editado, ordenarPartes(anteriores, atuais)),
  ];
}

function partes(documento: DocumentoDaConfiguracao): Parte[] {
  return [...partesDasFases(documento), ...partesDasEtapas(documento)];
}

function partesDasFases(documento: DocumentoDaConfiguracao): Parte[] {
  return (documento.cronograma?.fases ?? []).map(
    (fase): Parte => ({
      tipo: 'fase',
      ...identidadeDaParte('fase', fase, 'diferencas'),
      faseChave: fase.chave,
      bancas: fase.bancasRequeridas ?? [],
      recursos: fase.regraRecurso ? [fase.regraRecurso] : [],
      publicacoes: fase.publicacoesPrevistas ?? [],
    }),
  );
}

function partesDasEtapas(documento: DocumentoDaConfiguracao): Parte[] {
  return (documento.etapas ?? []).map(
    (etapa): Parte => ({
      tipo: 'etapa',
      ...identidadeDaParte('etapa', etapa, 'diferencas'),
      faseChave: etapa.faseChave ?? '',
      bancas: etapa.bancas ?? [],
      recursos: etapa.recursos ?? [],
      publicacoes: etapa.publicacoesPrevistas ?? [],
      divisao: etapa.regraDeDivisaoDeVotos,
    }),
  );
}

function ordenarPartes(anteriores: Parte[], atuais: Parte[]): Parte[] {
  return reunirEmOrdem(
    anteriores,
    atuais,
    (primeira, segunda) => primeira.tipo === segunda.tipo && primeira.chave === segunda.chave,
  );
}

function reunirEmOrdem<T>(
  antes: readonly T[],
  depois: readonly T[],
  mesmo: (primeiro: T, segundo: T) => boolean,
): T[] {
  const resultado = [...depois];
  antes.forEach((item, indice) => {
    if (resultado.some((atual) => mesmo(item, atual))) return;
    resultado.splice(posicaoDaRetirada(antes.slice(indice + 1), resultado, mesmo), 0, item);
  });
  return resultado;
}

function posicaoDaRetirada<T>(
  seguintes: readonly T[],
  resultado: T[],
  mesmo: (primeiro: T, segundo: T) => boolean,
): number {
  const seguinte = seguintes.find((proximo) => resultado.some((atual) => mesmo(proximo, atual)));
  return seguinte === undefined
    ? resultado.length
    : resultado.findIndex((atual) => mesmo(seguinte, atual));
}

function encontrarParte(parte: Parte, partes: Parte[]): Parte | undefined {
  return partes.find((item) => item.tipo === parte.tipo && item.chave === parte.chave);
}

function compararParte(parte: Parte, anteriores: Parte[], atuais: Parte[]): DiferencaDasBancas[] {
  const antes = encontrarParte(parte, anteriores);
  const depois = encontrarParte(parte, atuais);
  return [
    ...compararBancas(parte, antes?.bancas ?? [], depois?.bancas ?? []),
    ...compararRecursos(parte, antes?.recursos ?? [], depois?.recursos ?? []),
    ...compararCamposDoLugar(parte, antes, depois),
  ];
}

function compararCamposDoLugar(parte: Parte, antes?: Parte, depois?: Parte): DiferencaDasBancas[] {
  return [
    ...compararPublicacoes(parte, antes?.publicacoes ?? [], depois?.publicacoes ?? []),
    ...compararDivisao(parte, antes, depois),
  ];
}

function compararBancas(parte: Parte, antes: readonly Banca[], depois: readonly Banca[]) {
  const ordenadas = reunirEmOrdem(
    antes,
    depois,
    (primeira, segunda) => primeira.chave === segunda.chave,
  );
  return ordenadas.flatMap((banca) => diferencaDaBanca(parte, banca, antes, depois));
}

function diferencaDaBanca(
  parte: Parte,
  banca: Banca,
  antes: readonly Banca[],
  depois: readonly Banca[],
): DiferencaDasBancas[] {
  const anterior = antes.find((item) => item.chave === banca.chave);
  const atual = depois.find((item) => item.chave === banca.chave);
  if (!anterior || !atual)
    return [{ parte, banca, estado: anterior ? 'retirada' : 'incluida', campos: [] }];
  const campos = camposDaBanca(anterior, atual);
  return campos.length ? [{ parte, banca: atual, estado: 'alterada', campos }] : [];
}

function camposDaBanca(anterior: Banca, atual: Banca): CampoAlterado[] {
  return [
    ...camposDaSessaoEDeclaracao(anterior, atual),
    ...compararCampos(anterior, atual, CAMPOS_DA_BANCA),
    ...compararCampos<BancaComCamposNovos>(anterior, atual, CAMPOS_NOVOS_DA_BANCA),
    ...compararCampos(
      anterior.regraDeDeliberacao ?? {},
      atual.regraDeDeliberacao ?? {},
      CAMPOS_DA_REGRA,
    ),
  ];
}

function compararCampos<T extends object>(
  antes: T,
  depois: T,
  campos: readonly (keyof T)[],
): CampoAlterado[] {
  return campos
    .filter((campo) => campoMudou(String(campo), antes[campo], depois[campo]))
    .map((campo) => ({
      campo: String(campo),
      antes: antes[campo],
      depois: depois[campo],
    }));
}

function campoMudou(campo: string, antes: unknown, depois: unknown): boolean {
  if (campo === 'modalidadesDaConvocacao') return listaMudou(antes ?? null, depois ?? null);
  if (campo === 'bancasQuePublicamChaves') return listaMudou(antes ?? [], depois ?? []);
  // Só a declaração «sim» impede quem avaliou: a ausência e o «não» têm o mesmo efeito.
  if (campo === 'impedeQuemAvaliouDeJulgarORecurso') return (antes === true) !== (depois === true);
  return !iguais(antes, depois);
}

function listaMudou(antes: unknown, depois: unknown): boolean {
  return JSON.stringify(antes) !== JSON.stringify(depois);
}

function iguais(antes: unknown, depois: unknown): boolean {
  if (semConteudo(antes) && semConteudo(depois)) return true;
  if (Array.isArray(antes) && Array.isArray(depois))
    return JSON.stringify([...antes].sort()) === JSON.stringify([...depois].sort());
  if (typeof antes === 'object' && typeof depois === 'object' && antes && depois)
    return mesmaFaixa(antes, depois);
  return antes === depois;
}

function semConteudo(valor: unknown): boolean {
  return valor == null || (Array.isArray(valor) && valor.length === 0);
}

function mesmaFaixa(antes: object, depois: object): boolean {
  if (!('minimo' in antes && 'maximo' in antes && 'minimo' in depois && 'maximo' in depois))
    return false;
  return antes.minimo === depois.minimo && antes.maximo === depois.maximo;
}

function compararRecursos(
  parte: Parte,
  antes: readonly Recurso[],
  depois: readonly Recurso[],
): DiferencaDasBancas[] {
  return depois.flatMap((recurso, posicaoDoRecurso) => {
    const anterior = itemCorrespondente({ antes, depois, posicao: posicaoDoRecurso }, atoDoRecurso);
    if (!anterior) return [];
    const campos = compararParametros(anterior, recurso);
    return campos.length ? [{ parte, estado: 'recurso' as const, posicaoDoRecurso, campos }] : [];
  });
}

function compararParametros(antes: Recurso, depois: Recurso): CampoAlterado[] {
  const anterior = parametros(antes);
  const atual = parametros(depois);
  return [
    ...compararCampos(anterior, atual, Object.keys(anterior) as (keyof typeof anterior)[]),
    ...compararCampos(antes, depois, ['formaDeAberturaDoRecurso']),
  ];
}

function compararPublicacoes(
  parte: Parte,
  antes: readonly DocumentoDaConfiguracaoPublicacaoPrevista[],
  depois: readonly DocumentoDaConfiguracaoPublicacaoPrevista[],
): DiferencaDasBancas[] {
  return depois.flatMap((publicacao, posicao) => {
    const anterior = itemCorrespondente({ antes, depois, posicao }, atoDaPublicacao);
    return diferencaDaPublicacao(parte, anterior, publicacao, posicao);
  });
}

/** O que identifica a publicação e o recurso: a posição deles na lista não tem efeito. */
function atoDaPublicacao({ atoCodigo, papel }: DocumentoDaConfiguracaoPublicacaoPrevista): string {
  return JSON.stringify([atoCodigo, papel ?? null]);
}

function atoDoRecurso({ publicacaoDeReferenciaAtoCodigo }: Recurso): string {
  return publicacaoDeReferenciaAtoCodigo ?? '';
}

function diferencaDaPublicacao(
  parte: Parte,
  anterior: DocumentoDaConfiguracaoPublicacaoPrevista | undefined,
  atual: DocumentoDaConfiguracaoPublicacaoPrevista,
  posicaoDoRecurso: number,
): DiferencaDasBancas[] {
  if (!anterior) return [];
  const campos = compararCampos(anterior, atual, [
    'bancaResponsavelChave',
    'bancasQuePublicamChaves',
  ]);
  return campos.length ? [{ parte, estado: 'publicacao', posicaoDoRecurso, campos }] : [];
}

function compararDivisao(parte: Parte, antes?: Parte, depois?: Parte): DiferencaDasBancas[] {
  const campos = compararCampos({ divisao: antes?.divisao }, { divisao: depois?.divisao }, [
    'divisao',
  ]);
  return campos.length ? [{ parte, estado: 'divisao', campos }] : [];
}
