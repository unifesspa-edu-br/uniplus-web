import { readFile, writeFile } from 'node:fs/promises';

const contrato = JSON.parse(
  await readFile(new URL('../openapi/selecao.openapi.json', import.meta.url)),
);
const componentes = Object.fromEntries(
  Object.entries(contrato.components.schemas).filter(([nome]) =>
    nome.startsWith('DocumentoDaConfiguracao'),
  ),
);
if (!componentes.DocumentoDaConfiguracao)
  throw new Error('Componente DocumentoDaConfiguracao ausente.');
const permitidas = new Set([
  'title',
  'type',
  'format',
  'readOnly',
  'properties',
  'items',
  '$ref',
  'oneOf',
  'anyOf',
  'allOf',
  'additionalProperties',
]);

function extrair(esquema) {
  if (Array.isArray(esquema)) return esquema.map(extrair);
  if (!esquema || typeof esquema !== 'object') return esquema;
  return Object.fromEntries(Object.entries(esquema).flatMap(extrairCampo));
}

function extrairCampo([chave, valor]) {
  if (!permitidas.has(chave)) return [];
  if (chave === 'additionalProperties' && (typeof valor !== 'object' || valor === null)) return [];
  if (chave === '$ref') conferirReferencia(valor);
  if (chave === 'properties') return [[chave, extrairPropriedades(valor)]];
  return [[chave, extrair(valor)]];
}

function conferirReferencia(valor) {
  const prefixo = '#/components/schemas/';
  if (!valor.startsWith(prefixo) || !Object.hasOwn(componentes, valor.slice(prefixo.length))) {
    throw new Error(`Referência fora da seleção: ${valor}`);
  }
}

function extrairPropriedades(propriedades) {
  return Object.fromEntries(
    Object.entries(propriedades).map(([nome, propriedade]) => [nome, extrair(propriedade)]),
  );
}

const resultado = Object.fromEntries(
  Object.entries(componentes).map(([nome, esquema]) => [nome, extrair(esquema)]),
);
await writeFile(
  new URL('../src/lib/api/selecao/documento-da-configuracao.esquemas.json', import.meta.url),
  `${JSON.stringify(resultado, null, 2)}\n`,
);
