import {
  carregarEsquemasDoDocumento,
  type DocumentoDaConfiguracao,
  type EsquemaDoDocumento,
} from '@uniplus/shared-data/selecao';

const esquemas = await carregarEsquemasDoDocumento();

function aplicarEsquema(valor: unknown, esquema: EsquemaDoDocumento | undefined): unknown {
  if (!esquema || valor === null || typeof valor !== 'object') return valor;
  if (Array.isArray(valor)) return valor.map((item) => aplicarEsquema(item, esquema.items));
  const nome = esquema.$ref?.split('/').pop();
  const herdado = aplicarEsquema(valor, nome ? esquemas[nome] : undefined);
  const alternativas = [
    ...(esquema.allOf ?? []),
    ...(esquema.anyOf ?? []),
    ...(esquema.oneOf ?? []),
  ];
  const composto = alternativas.reduce<unknown>(aplicarEsquema, herdado);
  return aplicarCampos(composto, esquema);
}

function aplicarCampos(valor: unknown, esquema: EsquemaDoDocumento): unknown {
  return Object.fromEntries(
    Object.entries(valor as Record<string, unknown>)
      .filter(([nome]) => campoEditavel(nome, esquema))
      .map(([nome, filho]) => [
        nome,
        aplicarEsquema(filho, esquema.properties?.[nome] ?? esquema.additionalProperties),
      ]),
  );
}

function campoEditavel(nome: string, esquema: EsquemaDoDocumento): boolean {
  if (esquema.properties?.[nome]?.readOnly) return false;
  return (
    esquema !== esquemas['DocumentoDaConfiguracaoBancasRegraDeDeliberacao'] ||
    nome !== 'minimoDeIntegrantesExigido'
  );
}

export function semCamposSomenteDeLeitura(
  documento: DocumentoDaConfiguracao,
): DocumentoDaConfiguracao {
  return aplicarEsquema(documento, esquemas['DocumentoDaConfiguracao']) as DocumentoDaConfiguracao;
}
