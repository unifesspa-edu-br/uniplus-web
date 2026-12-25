import type { PessoaDaPortariaDto } from '@uniplus/shared-data/selecao';
import type { UiSelectOption } from '@uniplus/shared-ui/components';

/**
 * Quem da portaria pode ser escolhido para a banca: só quem a API diz que pode. Nomes iguais se
 * distinguem pelo e-mail de contato.
 */
export function opcoesDasPessoas(
  pessoas: readonly PessoaDaPortariaDto[],
  semEstas: readonly string[],
): UiSelectOption[] {
  const escolhiveis = pessoas.filter(
    ({ id, podeSerEscolhida, retiradaEm }) =>
      podeSerEscolhida && retiradaEm === null && !semEstas.includes(id),
  );
  return escolhiveis.map((pessoa) => ({ value: pessoa.id, label: rotulo(pessoa, escolhiveis) }));
}

function rotulo(
  { nome, email }: PessoaDaPortariaDto,
  todas: readonly PessoaDaPortariaDto[],
): string {
  const repetido = todas.filter((outra) => outra.nome === nome).length > 1;
  return repetido && email !== null ? `${nome} (${email})` : nome;
}
