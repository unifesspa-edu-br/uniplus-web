import type { ValoresDoDocumento } from '../../comum-das-bancas/formulario-do-documento';
import type { ValoresDoParecer } from './formulario-do-parecer';

const SEM_ESCOLHA: ValoresDoDocumento = {
  resultado: '',
  motivoId: '',
  texto: '',
  itensDoEdital: [],
  itemEmDigitacao: '',
  dataDeEmissao: '',
  dataDeVencimento: '',
};

/** O que o formulário parte e compara: os documentos e os itens de conferência em tela. */
export interface EmTela {
  readonly itemIds: readonly string[];
  readonly chaves: readonly string[];
}

/** Os campos de um documento em forma comparável, sem os espaços das pontas. */
export function retratoDoDocumento(valores: ValoresDoDocumento = SEM_ESCOLHA): string {
  return JSON.stringify([
    valores.resultado,
    valores.motivoId,
    valores.texto.trim(),
    valores.itensDoEdital,
    valores.itemEmDigitacao.trim(),
    valores.dataDeEmissao,
    valores.dataDeVencimento,
  ]);
}

function doParecer(valores: ValoresDoParecer, { itemIds, chaves }: EmTela): string {
  return JSON.stringify([
    itemIds.map((id) => retratoDoDocumento(valores.documentos[id])),
    chaves.map((chave) => valores.conferencia[chave] ?? null),
    valores.motivoFavoravelId,
    valores.textoDoAceite.trim(),
  ]);
}

/** Alguma escolha em tela difere do que está registrado. */
export function temEscolhaDiferente(
  valores: ValoresDoParecer,
  registrado: ValoresDoParecer,
  emTela: EmTela,
): boolean {
  return doParecer(valores, emTela) !== doParecer(registrado, emTela);
}

/**
 * Tudo o que há nos campos, inclusive o que ainda não entra no pedido, para saber se algo mudou.
 * O campo criado em branco por uma releitura não é mudança.
 */
export function retratoDosCampos(valores: ValoresDoParecer): string {
  const { documentos, conferencia, motivoFavoravelId, textoDoAceite } = valores;
  const preenchidos = Object.entries(documentos).filter(([, campos]) =>
    Object.values(campos).some((valor) => valor.length > 0),
  );
  const marcados = Object.entries(conferencia)
    .filter(([, resposta]) => !!resposta)
    .sort(([a], [b]) => a.localeCompare(b));
  return JSON.stringify([motivoFavoravelId, textoDoAceite, preenchidos, marcados]);
}
