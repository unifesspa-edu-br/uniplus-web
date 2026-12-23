import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { bancasDoDocumento } from '../bancas/bancas-do-documento';

export interface ChaveRepetida {
  readonly parte: string;
  readonly posicao: number;
  readonly posicaoDaEtapa?: number;
  readonly chaveDaBanca?: string;
}

/** Os itens de uma lista em que cada chave só pode aparecer uma vez. */
export interface ListaComChaves {
  readonly parte: string;
  readonly chaves: readonly string[];
  readonly posicaoDaEtapa?: number;
  readonly chaveDaBanca?: string;
}

interface ItemComChave {
  readonly chave: string;
}

function lista(itens: readonly ItemComChave[] | null | undefined, parte: string): ListaComChaves {
  return { parte, chaves: (itens ?? []).map(({ chave }) => chave) };
}

function listasDasEtapas(documento: DocumentoDaConfiguracao): ListaComChaves[] {
  return (documento.etapas ?? []).flatMap((etapa, posicaoDaEtapa) =>
    [
      lista(etapa.itensDeAvaliacao, 'item de avaliação'),
      lista(etapa.escalaDeAtendimento, 'nível de atendimento'),
    ].map((itens) => ({ ...itens, posicaoDaEtapa })),
  );
}

function listasDasBancas(documento: DocumentoDaConfiguracao): ListaComChaves[] {
  return bancasDoDocumento(documento).map(({ chave, itensDeConferencia }) => ({
    ...lista(itensDeConferencia, 'item de conferência'),
    chaveDaBanca: chave,
  }));
}

export function listasComChaves(documento: DocumentoDaConfiguracao): ListaComChaves[] {
  const formularios = (documento.formularios ?? []).map(({ codigo }) => ({ chave: codigo }));
  return [
    lista(documento.cronograma?.fases, 'fase'),
    lista(documento.etapas, 'etapa'),
    lista(bancasDoDocumento(documento), 'banca'),
    lista(formularios, 'formulário'),
    lista(documento.documentosExigidos?.exigencias, 'exigência'),
    ...listasDasEtapas(documento),
    ...listasDasBancas(documento),
  ];
}

function repetidasNaLista({ chaves, ...lugar }: ListaComChaves): ChaveRepetida[] {
  const conhecidas = new Set<string>();
  return chaves.flatMap((chave, posicao) => {
    if (conhecidas.has(chave)) return [{ ...lugar, posicao }];
    conhecidas.add(chave);
    return [];
  });
}

export function chavesRepetidas(documento: DocumentoDaConfiguracao): ChaveRepetida[] {
  return listasComChaves(documento).flatMap(repetidasNaLista);
}
