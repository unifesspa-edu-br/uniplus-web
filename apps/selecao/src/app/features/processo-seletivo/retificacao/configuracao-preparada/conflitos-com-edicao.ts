import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import type { Inclusoes } from './partes-incorporadas';

type Documento = DocumentoDaConfiguracao;
export interface InclusaoEmConflito {
  readonly parte: 'fase' | 'etapa' | 'formulario' | 'exigencia' | 'banca' | 'recurso';
  readonly chave: string;
  readonly nome: string;
  readonly tipoBancaCodigo?: string;
}

function partes(inclusoes: Inclusoes): InclusaoEmConflito[] {
  return [...locais(inclusoes), ...documentos(inclusoes)];
}

function locais(inclusoes: Inclusoes): InclusaoEmConflito[] {
  return [
    ...inclusoes.fases.map((item) => ({
      parte: 'fase' as const,
      chave: item.chave,
      nome: item.tipoFaseNome || 'Fase sem nome',
    })),
    ...inclusoes.etapas.map((item) => ({
      parte: 'etapa' as const,
      chave: item.chave,
      nome: item.nome || item.tipoEtapaNome || 'Etapa sem nome',
    })),
  ];
}

export function nomeDoFormulario(titulo: string | undefined): string {
  return titulo?.trim() || 'Formulário sem título';
}

function documentos(inclusoes: Inclusoes): InclusaoEmConflito[] {
  return [
    ...inclusoes.formularios.map((item) => ({
      parte: 'formulario' as const,
      chave: item.codigo,
      nome: nomeDoFormulario(item.titulo),
    })),
    ...inclusoes.exigencias.map((item) => ({
      parte: 'exigencia' as const,
      chave: item.chave,
      nome: item.tipoDocumentoNome || 'Exigência sem nome',
    })),
  ];
}

function chaves(documento: Documento): Set<string>[] {
  return [
    new Set((documento.cronograma?.fases ?? []).map((item) => item.chave)),
    new Set((documento.etapas ?? []).map((item) => item.chave)),
    new Set((documento.formularios ?? []).map((item) => item.codigo)),
    new Set((documento.documentosExigidos?.exigencias ?? []).map((item) => item.chave)),
    new Set(
      [
        ...(documento.cronograma?.fases ?? []).flatMap((item) => item.bancasRequeridas ?? []),
        ...(documento.etapas ?? []).flatMap((item) => item.bancas ?? []),
      ].map((item) => item.chave),
    ),
  ];
}

function bancasDaParte(inclusoes: Inclusoes, parte: InclusaoEmConflito): readonly string[] {
  if (parte.parte === 'fase')
    return (
      inclusoes.fases
        .find((item) => item.chave === parte.chave)
        ?.bancasRequeridas?.map((item) => item.chave) ?? []
    );
  if (parte.parte === 'etapa')
    return (
      inclusoes.etapas
        .find((item) => item.chave === parte.chave)
        ?.bancas?.map((item) => item.chave) ?? []
    );
  return [];
}

export function conflitosComEdicao(
  base: Documento,
  edicao: Documento,
  inclusoes: Inclusoes,
): InclusaoEmConflito[] {
  const conflita = verificarChaves(base, edicao);
  const indices = { fase: 0, etapa: 1, formulario: 2, exigencia: 3, banca: 4, recurso: 5 };
  return partes(inclusoes).filter(
    (parte) =>
      conflita(parte.chave, indices[parte.parte]) ||
      bancasDaParte(inclusoes, parte).some((chave) => conflita(chave, 4)),
  );
}

function verificarChaves(base: Documento, edicao: Documento) {
  const publicadas = chaves(base);
  const editadas = chaves(edicao);
  return (chave: string, indice: number) =>
    editadas[indice].has(chave) && !publicadas[indice].has(chave);
}

export { partes as descreverInclusoes };
