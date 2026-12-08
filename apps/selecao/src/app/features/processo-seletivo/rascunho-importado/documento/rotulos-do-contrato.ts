import type { EsquemaDoDocumento, EsquemasDoDocumento } from '@uniplus/shared-data/selecao';

export function resolverEsquema(
  esquema: EsquemaDoDocumento,
  esquemas: EsquemasDoDocumento,
): EsquemaDoDocumento {
  return resolverAlternativas(esquema, esquemas, new Set());
}

function resolverAlternativas(
  esquema: EsquemaDoDocumento,
  esquemas: EsquemasDoDocumento,
  visitados: Set<string>,
): EsquemaDoDocumento {
  const nome = esquema.$ref?.split('/').at(-1);
  const referencia = nome && !visitados.has(nome) ? esquemas[nome] : undefined;
  const proximos = new Set(visitados);
  if (nome) proximos.add(nome);
  const alternativas = alternativasDoEsquema(esquema, referencia);
  const resultado = resolverConjunto(alternativas, esquemas, proximos);
  return juntarEsquemas(resultado, esquema);
}

function resolverConjunto(
  alternativas: (EsquemaDoDocumento | undefined)[],
  esquemas: EsquemasDoDocumento,
  visitados: Set<string>,
): EsquemaDoDocumento {
  return alternativas
    .filter((item): item is EsquemaDoDocumento => !!item)
    .reduce(
      (resultado, item) =>
        juntarEsquemas(resultado, resolverAlternativas(item, esquemas, visitados)),
      {},
    );
}

function alternativasDoEsquema(esquema: EsquemaDoDocumento, referencia?: EsquemaDoDocumento) {
  return [referencia, ...(esquema.oneOf ?? []), ...(esquema.anyOf ?? []), ...(esquema.allOf ?? [])];
}

function juntarEsquemas(
  anterior: EsquemaDoDocumento,
  proximo: EsquemaDoDocumento,
): EsquemaDoDocumento {
  return { ...anterior, ...proximo, properties: { ...anterior.properties, ...proximo.properties } };
}

export function rotuloDoContrato(
  nome: string,
  esquema: EsquemaDoDocumento,
  esquemas: EsquemasDoDocumento,
): string {
  return resolverEsquema(esquema, esquemas).title ?? nome;
}
