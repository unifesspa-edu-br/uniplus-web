export const ATRIBUICAO_MUDOU = 'uniplus.selecao.recurso.atribuicao_mudou';
const NAO_ESTA_COM_VOCE = 'uniplus.selecao.recurso.nao_esta_com_voce';

export function recursoDeixouDeEstarComVoce(codigo: string | undefined): boolean {
  return codigo === NAO_ESTA_COM_VOCE || codigo === ATRIBUICAO_MUDOU;
}
