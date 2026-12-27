import { SituacaoDoCadastroCodigo, type CadastroAbertoDto } from '@uniplus/shared-data/selecao';

/** Só nessa condição a pessoa prepara e grava alguma coisa no cadastro. */
export function emAnaliseComigo({ situacao, atribuidaAMim }: CadastroAbertoDto): boolean {
  return situacao === SituacaoDoCadastroCodigo.EM_ANALISE && atribuidaAMim;
}
