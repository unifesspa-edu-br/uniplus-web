import type { BancaDeclarada } from '../../modelos/banca.models';
import { bancaDoCampo, type ListaDeBancas } from './campo-da-banca';
import { identificacaoDaBanca } from './lista-de-bancas';

/** Os controles da recusa à regra da banca que a tela mostra com rótulo, mais as categorias. A regra inteira não tem rótulo próprio. */
export type ControleComNomeNaTela =
  | 'modo'
  | 'integrantes'
  | 'suplentes'
  | 'quorum'
  | 'criterio'
  | 'desempate'
  | 'encerramento'
  | 'semUnanimidade'
  | 'categoriasDocumentoIds';

/** O nome que a tela dá a cada campo da banca: os modelos da tela e o resumo da recusa leem esta tabela. */
export const NOME_DO_CAMPO_DA_BANCA: Readonly<Record<ControleComNomeNaTela, string>> = {
  modo: 'Deliberação da banca',
  integrantes: 'Integrantes titulares',
  suplentes: 'Suplentes',
  quorum: 'Quórum',
  criterio: 'Critério da votação',
  desempate: 'Em caso de empate',
  encerramento: 'Encerramento da votação',
  semUnanimidade: 'Sem unanimidade, o resultado é',
  categoriasDocumentoIds: 'Candidatos atendidos',
};

/** O nome que a tela dá ao controle da recusa; `undefined` quando ele não tem rótulo próprio. */
function nomeDoControleDaBanca(controle: string | null): string | undefined {
  return controle === null ? undefined : NOME_DO_CAMPO_DA_BANCA[controle as ControleComNomeNaTela];
}

/**
 * «{nome da banca} — {campo}», ou só «{nome da banca}» quando o controle não tem nome na tela. O
 * campo já vem com o `identificadorLocal` da banca, e o nome é o mesmo que o cartão dela mostra.
 * `undefined` quando o campo não é de uma banca da lista, a banca não está na lista, ou ela não tem
 * cópia do tipo: o resumo fica com o dono da banca, só.
 */
export function nomeDaBancaNoLugar(
  campo: string,
  lista: ListaDeBancas,
  bancas: readonly BancaDeclarada[],
): string | undefined {
  const daBanca = bancaDoCampo(campo, lista);
  if (daBanca === null) return undefined;
  const banca = bancas.find((item) => item.identificadorLocal === daBanca.identificador);
  if (banca === undefined || banca.copiaDoTipo === null) return undefined;
  const nome = identificacaoDaBanca(bancas, banca, '');
  const nomeDoCampo = nomeDoControleDaBanca(daBanca.controle);
  return nomeDoCampo === undefined ? nome : `${nome} — ${nomeDoCampo}`;
}
