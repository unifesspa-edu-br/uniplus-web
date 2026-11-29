import type { TipoDeRestricaoOferecido, TiposDeRestricaoDoEditor } from './tipos-de-restricao';

/** Os nomes da resposta simulada da API: de propósito diferentes de qualquer texto escrito na tela. */
export const FAIXA: TipoDeRestricaoOferecido = {
  codigo: 'FAIXA_NUMERICA',
  rotulo: 'Intervalo numérico (da API)',
};
export const TAMANHO: TipoDeRestricaoOferecido = {
  codigo: 'TAMANHO_TEXTO',
  rotulo: 'Extensão do texto (da API)',
};
export const PERMITIDAS: TipoDeRestricaoOferecido = {
  codigo: 'OPCOES_PERMITIDAS',
  rotulo: 'Opções fixas (da API)',
};
export const DAS_RESPOSTAS: TipoDeRestricaoOferecido = {
  codigo: 'OPCOES_DAS_RESPOSTAS',
  rotulo: 'Opções vindas de respostas (da API)',
};
export const MUNICIPIOS: TipoDeRestricaoOferecido = {
  codigo: 'MUNICIPIOS_DA_UF',
  rotulo: 'Municípios de uma UF (da API)',
};
export const FAIXA_DE_DATA: TipoDeRestricaoOferecido = {
  codigo: 'FAIXA_DE_DATA',
  rotulo: 'Intervalo de datas (da API)',
};

/** O que a API oferece a cada tipo de campo, na ordem dela; endereço e sim ou não não têm restrição. */
export const TIPOS_DE_RESTRICAO_DA_API: TiposDeRestricaoDoEditor = {
  porTipoDeCampo: {
    NUMERO: [FAIXA],
    SIM_OU_NAO: [],
    ESCOLHA_UNICA: [PERMITIDAS, DAS_RESPOSTAS],
    ESCOLHA_MULTIPLA: [PERMITIDAS, DAS_RESPOSTAS],
    TEXTO: [TAMANHO],
    DATA: [FAIXA_DE_DATA],
    ENDERECO: [],
    MUNICIPIO: [MUNICIPIOS],
  },
  carregando: false,
  erro: null,
};
