import { SituacaoDoCadastroCodigo, type CadastroAbertoDto } from '@uniplus/shared-data/selecao';

import { documentosDoCadastro } from '../cadastro/documento-do-cadastro';
import { seDecide } from './documento-do-parecer';

/** O cadastro concluído só volta ao formulário enquanto a API aceitar um parecer no lugar. */
function aceitaParecer(cadastro: CadastroAbertoDto): boolean {
  if (cadastro.situacao !== SituacaoDoCadastroCodigo.CONCLUIDA) return true;
  return !!cadastro.parecerVigente && cadastro.podeRegistrarParecer === true;
}

/** Só quem está com o cadastro decide, e só havendo documento a decidir. */
export function preencheOParecer(cadastro: CadastroAbertoDto | null): boolean {
  if (!cadastro?.atribuidaAMim || !aceitaParecer(cadastro)) return false;
  return documentosDoCadastro(cadastro).some(seDecide);
}
