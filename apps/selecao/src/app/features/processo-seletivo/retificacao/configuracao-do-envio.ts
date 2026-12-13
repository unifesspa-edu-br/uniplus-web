import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';

export function configuracaoDoEnvio(documento: DocumentoDaConfiguracao): DocumentoDaConfiguracao {
  return Object.fromEntries(
    Object.entries(documento).map(([chave, valor]) => [chave, sanearParte(valor)]),
  ) as DocumentoDaConfiguracao;
}

function sanearParte(valor: unknown): unknown {
  if (Array.isArray(valor)) return valor.map(sanearParte);
  if (valor === null || typeof valor !== 'object') return valor;
  return Object.fromEntries(
    Object.entries(valor)
      .filter(([chave]) => chave !== 'id')
      .map(([chave, parte]) => [chave, sanearParte(parte)]),
  );
}
