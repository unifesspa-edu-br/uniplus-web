import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';

export interface ChaveRepetida {
  readonly parte: string;
  readonly posicao: number;
  readonly posicaoDaEtapa?: number;
}

interface ParteComChave {
  readonly chave: string;
}

function repetidas(partes: readonly ParteComChave[], parte: string): ChaveRepetida[] {
  const conhecidas = new Set<string>();
  return partes.flatMap(({ chave }, posicao) => {
    if (conhecidas.has(chave)) return [{ parte, posicao }];
    conhecidas.add(chave);
    return [];
  });
}

function repetidasNasEtapas(documento: DocumentoDaConfiguracao): ChaveRepetida[] {
  return (documento.etapas ?? []).flatMap((etapa, posicaoDaEtapa) =>
    [
      ...repetidas(etapa.itensDeAvaliacao ?? [], 'item de avaliação'),
      ...repetidas(etapa.escalaDeAtendimento ?? [], 'nível de atendimento'),
    ].map((repetida) => ({ ...repetida, posicaoDaEtapa })),
  );
}

function bancasDoDocumento(documento: DocumentoDaConfiguracao): ParteComChave[] {
  return [
    ...(documento.cronograma?.fases ?? []).flatMap((fase) => fase.bancasRequeridas ?? []),
    ...(documento.etapas ?? []).flatMap((etapa) => etapa.bancas ?? []),
  ];
}

function formulariosRepetidos(documento: DocumentoDaConfiguracao): ChaveRepetida[] {
  const formularios = (documento.formularios ?? []).map(({ codigo }) => ({ chave: codigo }));
  return repetidas(formularios, 'formulário');
}

export function chavesRepetidas(documento: DocumentoDaConfiguracao): ChaveRepetida[] {
  return [
    ...repetidas(documento.cronograma?.fases ?? [], 'fase'),
    ...repetidas(documento.etapas ?? [], 'etapa'),
    ...repetidas(bancasDoDocumento(documento), 'banca'),
    ...formulariosRepetidos(documento),
    ...repetidas(documento.documentosExigidos?.exigencias ?? [], 'exigência'),
    ...repetidasNasEtapas(documento),
  ];
}
