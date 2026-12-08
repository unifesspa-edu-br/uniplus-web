import type { EsquemaDoDocumento, EsquemasDoDocumento } from '@uniplus/shared-data/selecao';
import { formatarDataBr } from '@uniplus/shared-utils';
import { instanteLegivel } from '../../wizard/shared/fuso-institucional';
import { resolverEsquema, rotuloDoContrato } from './rotulos-do-contrato';

export interface ItemDoDocumento {
  readonly id: string;
  readonly rotulo: string;
  readonly valor: string | null;
  readonly listaSimples: boolean;
  readonly itens: readonly ItemDoDocumento[];
}

function segmento(valor: string): string {
  return valor.replaceAll('~', '~0').replaceAll('/', '~1');
}
export function idDoPonteiro(ponteiro: string): string {
  return `documento-${encodeURIComponent(ponteiro)}`;
}

function textoLegivel(valor: string, esquema: EsquemaDoDocumento): string {
  if (esquema.format === 'date') return formatarDataBr(valor) || valor;
  if (esquema.format === 'date-time') return instanteLegivel(valor);
  return valor;
}

function valorLegivel(valor: unknown, esquema: EsquemaDoDocumento): string {
  if (valor === null || valor === undefined || valor === '') return 'Não informado';
  if (typeof valor === 'boolean') return valor ? 'Sim' : 'Não';
  if (typeof valor === 'string') return textoLegivel(valor, esquema);
  return String(valor);
}

interface ContextoDaApresentacao {
  readonly esquemas: EsquemasDoDocumento;
  readonly ponteiro: string;
}

function tituloDoItem(item: unknown, indice: number): string {
  if (item !== null && typeof item === 'object') {
    const campos = item as Record<string, unknown>;
    const titulo = campos['nome'] ?? campos['tipoFaseNome'] ?? campos['rotulo'] ?? campos['chave'];
    if (typeof titulo === 'string' && titulo) return `${indice + 1}. ${titulo}`;
  }
  return `Item ${indice + 1}`;
}

function itensDaLista(
  valor: readonly unknown[],
  esquema: EsquemaDoDocumento,
  contexto: ContextoDaApresentacao,
): ItemDoDocumento[] {
  return valor.map((item, indice) => ({
    ...criarItem(String(indice), item, esquema.items ?? {}, contexto),
    rotulo: tituloDoItem(item, indice),
  }));
}

function filhos(
  valor: object,
  esquema: EsquemaDoDocumento,
  contexto: ContextoDaApresentacao,
): ItemDoDocumento[] {
  if (Array.isArray(valor)) return itensDaLista(valor, esquema, contexto);
  return Object.entries(valor)
    .filter(([nome]) => !identificadorInterno(nome, esquema, contexto.esquemas))
    .map(([nome, item]) => criarItem(nome, item, esquema.properties?.[nome] ?? {}, contexto));
}

function identificadorInterno(
  nome: string,
  esquema: EsquemaDoDocumento,
  esquemas: EsquemasDoDocumento,
): boolean {
  return nome === 'id' && !!resolverEsquema(esquema.properties?.[nome] ?? {}, esquemas).readOnly;
}

function listaSimples(valor: unknown): boolean {
  return (
    Array.isArray(valor) &&
    valor.length > 0 &&
    valor.every((item: unknown) => item === null || typeof item !== 'object')
  );
}

function criarItem(
  nome: string,
  valor: unknown,
  declaracao: EsquemaDoDocumento,
  contexto: ContextoDaApresentacao,
): ItemDoDocumento {
  const ponteiro = `${contexto.ponteiro}/${segmento(nome)}`;
  const esquema = resolverEsquema(declaracao, contexto.esquemas);
  const composto = valor !== null && typeof valor === 'object';
  const itens = composto ? filhos(valor, esquema, { ...contexto, ponteiro }) : [];
  return montarItem({ nome, valor, declaracao, contexto }, ponteiro, esquema, itens);
}

interface DadosDoItem {
  readonly nome: string;
  readonly valor: unknown;
  readonly declaracao: EsquemaDoDocumento;
  readonly contexto: ContextoDaApresentacao;
}

function montarItem(
  dados: DadosDoItem,
  ponteiro: string,
  esquema: EsquemaDoDocumento,
  itens: ItemDoDocumento[],
): ItemDoDocumento {
  return {
    id: idDoPonteiro(ponteiro),
    listaSimples: listaSimples(dados.valor),
    rotulo: rotuloDoContrato(dados.nome, dados.declaracao, dados.contexto.esquemas),
    valor: valorDoItem(dados.valor, esquema, itens),
    itens,
  };
}

function valorDoItem(
  valor: unknown,
  esquema: EsquemaDoDocumento,
  itens: ItemDoDocumento[],
): string | null {
  if (valor !== null && typeof valor === 'object') return itens.length ? null : 'Nenhum';
  return valorLegivel(valor, esquema);
}

export function apresentarDocumento(
  documento: object,
  esquemas: EsquemasDoDocumento,
): ItemDoDocumento[] {
  return filhos(documento, resolverEsquema(esquemas['DocumentoDaConfiguracao'] ?? {}, esquemas), {
    esquemas,
    ponteiro: '',
  });
}
