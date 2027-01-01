import { PERMISSAO, type PermissoesService } from '@uniplus/shared-auth/bootstrap';

const PUBLICAR_O_ATO = {
  codigo: PERMISSAO.selecao.documentosDaFasePublicar,
  nome: 'Publicar documentos da fase',
};

const CONSULTAR_AS_CHAMADAS = {
  codigo: PERMISSAO.ingresso.chamadasConsultar,
  nome: 'Consultar chamadas',
};

/**
 * O que a API exige de quem publica a chamada, na ordem em que ela confere, com o nome que a gestão
 * de acessos mostra.
 */
const EXIGIDAS_PARA_PUBLICAR = [
  { codigo: PERMISSAO.ingresso.chamadasPublicar, nome: 'Publicar chamadas' },
  CONSULTAR_AS_CHAMADAS,
  PUBLICAR_O_ATO,
  { codigo: PERMISSAO.ingresso.convocacoesConsultar, nome: 'Consultar convocados' },
  {
    codigo: PERMISSAO.ingresso.dadosIdentificadoresConsultar,
    nome: 'Consultar nome e CPF mascarado dos convocados',
  },
  {
    codigo: PERMISSAO.ingresso.dadosSensiveisConsultar,
    nome: 'Consultar pedido do FADA dos convocados',
  },
];

export const NOME_DA_PERMISSAO_DO_ATO = PUBLICAR_O_ATO.nome;
export const NOME_DA_PERMISSAO_DE_CONSULTA = CONSULTAR_AS_CHAMADAS.nome;

/** Os nomes do que a conta não tem. Em qual unidade cada permissão vale, quem confere é a API. */
export function faltamParaPublicar(permissoes: PermissoesService): readonly string[] {
  return EXIGIDAS_PARA_PUBLICAR.filter(({ codigo }) => !permissoes.temAlguma(codigo)).map(
    ({ nome }) => nome,
  );
}
