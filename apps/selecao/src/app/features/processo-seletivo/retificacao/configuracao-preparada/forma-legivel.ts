import { carregarEsquemasDoDocumento, type EsquemaDoDocumento } from '@uniplus/shared-data/selecao';

const formas = await carregarEsquemasDoDocumento();

function tipoCompativel(valor: unknown, tipo: EsquemaDoDocumento['type']): boolean {
  if (!tipo) return true;
  if (Array.isArray(tipo)) return tipo.some((opcao) => tipoCompativel(valor, opcao));
  if (tipo === 'null') return valor === null;
  if (tipo === 'array') return Array.isArray(valor);
  if (tipo === 'object')
    return valor !== null && typeof valor === 'object' && !Array.isArray(valor);
  if (tipo === 'integer') return typeof valor === 'number' && Number.isInteger(valor);
  return typeof valor === tipo;
}

function camposCompativeis(valor: unknown, forma: EsquemaDoDocumento): boolean {
  const item = forma.items;
  if (Array.isArray(valor)) return !item || valor.every((filho) => corresponde(filho, item));
  if (valor === null || typeof valor !== 'object') return true;
  return Object.entries(valor).every(
    ([nome, filho]) => !forma.properties?.[nome] || corresponde(filho, forma.properties[nome]),
  );
}

function referenciaCompativel(valor: unknown, forma: EsquemaDoDocumento): boolean {
  const nome = forma.$ref?.split('/').pop();
  const referenciada = nome && formas[nome];
  return !referenciada || corresponde(valor, referenciada);
}

function corresponde(valor: unknown, forma: EsquemaDoDocumento): boolean {
  return (
    tipoCompativel(valor, forma.type) &&
    referenciaCompativel(valor, forma) &&
    (!forma.anyOf || forma.anyOf.some((opcao) => corresponde(valor, opcao))) &&
    (!forma.oneOf || forma.oneOf.some((opcao) => corresponde(valor, opcao))) &&
    (!forma.allOf || forma.allOf.every((parte) => corresponde(valor, parte))) &&
    camposCompativeis(valor, forma)
  );
}

export function formaLegivel(valor: unknown): boolean {
  return corresponde(valor, formas['DocumentoDaConfiguracao']);
}

export function partesLegiveis(documento: Documento): Documento {
  const propriedades = formas['DocumentoDaConfiguracao'].properties ?? {};
  return Object.fromEntries(
    Object.entries(documento).filter(([nome, valor]) =>
      propriedades[nome] ? corresponde(valor, propriedades[nome]) : true,
    ),
  ) as Documento;
}

type Documento = import('@uniplus/shared-data/selecao').DocumentoDaConfiguracao;
