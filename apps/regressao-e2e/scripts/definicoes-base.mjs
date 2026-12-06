export const TERMOS_FIXOS = [
  'CONCORDANCIA_COM_AS_NORMAS_DO_EDITAL',
  'USO_DAS_NOTAS_DO_ENEM_E_DOS_DADOS_DA_INSCRICAO',
  'TRATAMENTO_DE_DADOS_E_DIVULGACAO_DE_RESULTADOS_LGPD',
];
export const TERMO_FADA = 'CIENCIA_DAS_CONDICOES_DO_FADA';
export const TERMO_RESERVA = 'CIENCIA_DAS_CONDICOES_DA_RESERVA_DE_VAGAS';
export const TERMO_BANCO_CENTRAL = 'CONSULTA_AO_BANCO_CENTRAL';

export const TERMOS_INSCRICAO_PADRAO = [...TERMOS_FIXOS, TERMO_FADA, TERMO_RESERVA];

function respostasDocumentoRg() {
  return {
    DOCUMENTO_IDENTIFICACAO: 'RG',
    RG_NUMERO: '1234567',
    RG_ORGAO_EMISSOR: 'PC',
    RG_UF: 'PA',
    RG_DATA_EMISSAO: '2018-05-10',
  };
}

export function baseRespostas(extras = {}) {
  const documento = extras.DOCUMENTO_IDENTIFICACAO === 'CIN' ? {} : respostasDocumentoRg();
  return {
    NACIONALIDADE: 'BRASILEIRO',
    ...documento,
    COR_RACA: 'BRANCA',
    EDICOES_DO_ENEM: ['2026'],
    FORMA_CONCLUSAO_EM: 'REGULAR',
    ONDE_CURSOU_EM: 'PRIVADA',
    SOLICITA_FATOR_ATENUACAO: false,
    PCD: false,
    ...extras,
  };
}
