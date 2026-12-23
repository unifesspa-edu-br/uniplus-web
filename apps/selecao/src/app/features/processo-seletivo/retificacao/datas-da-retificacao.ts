import { nomePosicionalDaFase } from './nome-da-fase';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { naFase } from '../wizard/documento/edicoes/fases-do-cronograma.edicao';
import { naEtapa } from '../wizard/documento/edicoes/na-etapa';
import {
  comCampo,
  comCampoNulavel,
  type EdicaoDoDocumento,
} from '../wizard/documento/edicoes/secao-do-documento';
import { instanteEmUtc } from '../wizard/documento/instante-em-utc';

export type CampoDaData = 'inicio' | 'fim';
export type ParteDaData = 'fase' | 'etapa';
export interface DatasDaParte {
  readonly parte: ParteDaData;
  readonly chave: string;
  readonly posicao: number;
  readonly nome: string;
  readonly inicio: string | null | undefined;
  readonly fim: string | null | undefined;
}
export interface IdentificacaoDaData {
  readonly parte: DatasDaParte;
  readonly campo: CampoDaData;
}
export function mesmaData(primeira: IdentificacaoDaData, segunda: IdentificacaoDaData): boolean {
  return (
    primeira.campo === segunda.campo &&
    primeira.parte.parte === segunda.parte.parte &&
    primeira.parte.chave === segunda.parte.chave
  );
}
export interface DataAlterada extends DatasDaParte {
  readonly campo: CampoDaData;
  readonly antes: string | null | undefined;
  readonly depois: string | null | undefined;
}

type Fase = NonNullable<NonNullable<DocumentoDaConfiguracao['cronograma']>['fases']>[number];
type Etapa = NonNullable<DocumentoDaConfiguracao['etapas']>[number];

function datasDaFase(fase: Fase, posicao: number): DatasDaParte {
  return {
    parte: 'fase',
    chave: fase.chave,
    posicao,
    nome: nomePosicionalDaFase(fase, posicao),
    inicio: fase.inicio,
    fim: fase.fim,
  };
}
function datasDaEtapa(etapa: Etapa, posicao: number): DatasDaParte {
  return {
    parte: 'etapa',
    chave: etapa.chave,
    posicao,
    nome: etapa.nome ?? `Etapa ${posicao + 1}`,
    inicio: etapa.inicio,
    fim: etapa.fim,
  };
}
export function listarDatas(documento: DocumentoDaConfiguracao): readonly DatasDaParte[] {
  return [
    ...(documento.cronograma?.fases ?? []).map(datasDaFase),
    ...(documento.etapas ?? []).map(datasDaEtapa),
  ];
}

export function encontrarParte(
  procurada: Pick<DatasDaParte, 'parte' | 'chave'>,
  partes: readonly DatasDaParte[],
): DatasDaParte | undefined {
  return partes.find((parte) => parte.parte === procurada.parte && parte.chave === procurada.chave);
}

export function valoresIguais(
  primeiro: string | null | undefined,
  segundo: string | null | undefined,
): boolean {
  if (!primeiro || !segundo) return (primeiro ?? null) === (segundo ?? null);
  return primeiro === segundo || Date.parse(primeiro) === Date.parse(segundo);
}

export function ponteiroDaParte(parte: DatasDaParte): string {
  return `${parte.parte === 'fase' ? '/cronograma/fases' : '/etapas'}/${parte.posicao}`;
}
function valorDaEdicao(
  valor: string,
  original: string | null | undefined,
): string | null | undefined {
  const convertido = valor === '' ? undefined : instanteEmUtc(valor);
  const mesmoInstante =
    convertido != null && original != null && Date.parse(convertido) === Date.parse(original);
  return mesmoInstante ? original : convertido;
}
export function editarData(
  parte: DatasDaParte,
  campo: CampoDaData,
  valor: string,
  base: DatasDaParte,
): EdicaoDoDocumento {
  const novoValor = valorDaEdicao(valor, base[campo]);
  return (documento) =>
    parte.parte === 'fase'
      ? naFase(documento, parte.chave, (fase) => atualizarData(fase, campo, novoValor, base[campo]))
      : naEtapa(documento, parte.chave, (etapa) =>
          atualizarData(etapa, campo, novoValor, base[campo]),
        );
}
function atualizarData<T extends Fase | Etapa>(
  parte: T,
  campo: CampoDaData,
  valor: string | null | undefined,
  original: string | null | undefined,
): T {
  if (valor == null && original === null) return { ...parte, [campo]: null };
  if (valor == null && original === undefined) return comCampo(parte, campo, undefined);
  return comCampoNulavel(parte, campo, valor ?? undefined);
}
function diferencasDaParte(
  parte: DatasDaParte,
  originais: readonly DatasDaParte[],
): DataAlterada[] {
  const original = encontrarParte(parte, originais);
  if (!original) return [];
  return (['inicio', 'fim'] as const).flatMap((campo) =>
    valoresIguais(original[campo], parte[campo])
      ? []
      : [{ ...parte, campo, antes: original[campo], depois: parte[campo] }],
  );
}
export function datasAlteradas(
  base: DocumentoDaConfiguracao,
  documento: DocumentoDaConfiguracao,
): readonly DataAlterada[] {
  const originais = listarDatas(base);
  return listarDatas(documento).flatMap((parte) => diferencasDaParte(parte, originais));
}

export function retirarDatasDaEtapa(chave: string): EdicaoDoDocumento {
  return (documento) =>
    naEtapa(documento, chave, (etapa) =>
      comCampo(comCampo(etapa, 'inicio', undefined), 'fim', undefined),
    );
}
