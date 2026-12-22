export const PAGINAS = 'https://erros.exemplo.unifesspa.edu.br/erros/';
export const SEM_FIM = 'uniplus.selecao.processo_seletivo.fase_sem_definitivo_sem_data_final';
export const PRELIMINAR = 'uniplus.selecao.processo_seletivo.fase_com_preliminar_sem_definitivo';
export const GERAL = 'uniplus.selecao.processo_seletivo.cronograma_fases_vazio';
export interface Erro {
  readonly field?: string;
  readonly code: string;
  readonly message: string;
  readonly identificadores?: readonly { lista: string; identificador: string }[];
}
export const FIM_DA_FASE: Erro = {
  field: '/cronograma/fases/0/fim',
  code: SEM_FIM,
  message: 'A fase Classificação não publica resultado definitivo e não declara a data final.',
};
export const PRODUTOS_DA_FASE: Erro = {
  field: '/cronograma/fases/1/produtos',
  code: PRELIMINAR,
  message: 'A fase Resultado publica o preliminar sem o definitivo.',
};
export const CAUSA_GERAL: Erro = {
  code: GERAL,
  message: 'O processo deve ter ao menos uma fase no cronograma.',
};
