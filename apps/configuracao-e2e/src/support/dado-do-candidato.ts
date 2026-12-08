import { valorDaApi } from './valor-da-api';
/** O dado como a leitura administrativa o devolve: no envelope. */
export const emManutencao = (dado: object) => ({ dado, operadoresAdmitidos: [] });

/** Dado declarado de sim ou não, como a rota administrativa o devolve. */
export const DADO = {
  id: '01960000-0000-7000-0000-0000000000a1',
  codigo: 'TRABALHA',
  descritivo: {
    nome: 'Trabalha',
    descricao: 'Se o candidato trabalha.',
    componenteExibicao: null,
  },
  definicao: {
    dominio: valorDaApi('SIM_OU_NAO'),
    cardinalidade: valorDaApi('VALOR_UNICO'),
    escopo: valorDaApi('CANDIDATO'),
    formato: null,
    valores: { fonte: null, declarados: [] },
    resolucao: {
      origem: valorDaApi('DECLARADO'),
      pontoResolucao: 'INSCRICAO',
      binding: 'CAMPO_FORMULARIO:TRABALHA',
    },
    protecao: {
      classificacao: valorDaApi('PESSOAL'),
      finalidade: 'Classificar a reserva de vagas.',
      hipoteseLegal: valorDaApi('EXECUCAO_POLITICAS_PUBLICAS'),
      aprovacao: {
        situacao: { codigo: 'APROVADA', rotulo: 'Aprovada' },
        ciclo: 0,
        solicitadaEm: null,
        decididaEm: null,
        classificacaoRecomendada: null,
        justificativa: null,
        aceitaEm: null,
        manifestadaEm: null,
        manifestacaoDesfavoravel: false,
        manifestacoesNoCiclo: 0,
      },
    },
  },
  semeadoPeloSistema: false,
  ativo: true,
  regrasPadrao: [],
};
