import type {
  AcoesDaSessaoDto,
  BancaComSessoesDto,
  ConvocacaoSemSessaoDto,
  FormaDaSessaoDto,
  ResumoDasSessoesDaBancaDto,
  SessaoAgendadaDto,
} from '@uniplus/shared-data/selecao';

export const PROCESSO = '00000000-0000-4000-8000-0000000000e1';
export const FASE = '00000000-0000-4000-8000-0000000000e2';
export const ETAPA = '00000000-0000-4000-8000-0000000000e3';
export const BANCA_DE_ENTREVISTA = '00000000-0000-4000-8000-0000000000e4';

export const URL_DA_AGENDA = `/processo-seletivo/${PROCESSO}/fases/${FASE}/etapas/${ETAPA}/bancas/${BANCA_DE_ENTREVISTA}/sessoes`;

export const BANCA: BancaComSessoesDto = {
  faseId: FASE,
  etapaId: ETAPA,
  bancaId: BANCA_DE_ENTREVISTA,
  nome: 'Banca de entrevista',
  podeAgendar: true,
  podeAbrirLinks: false,
  encerrada: false,
};

export const RESUMO: ResumoDasSessoesDaBancaDto = {
  chamadas: [
    {
      id: 'c1',
      numero: 1,
      formaDaSessao: { codigo: 'PRESENCIAL' as FormaDaSessaoDto['codigo'], rotulo: 'Presencial' },
      primeiroDiaPermitido: '2027-02-03',
      motivosDaFalta: [],
    },
    {
      id: 'c2',
      numero: 2,
      formaDaSessao: {
        codigo: 'VIDEOCONFERENCIA' as FormaDaSessaoDto['codigo'],
        rotulo: 'Videoconferência',
      },
      primeiroDiaPermitido: '2027-02-03',
      motivosDaFalta: [],
    },
  ],
};

export const SESSAO_PRESENCIAL: SessaoAgendadaDto = {
  id: '00000000-0000-4000-8000-00000000e101',
  chamadaId: 'c1',
  versaoDaSessao: 1,
  inicio: '2027-02-03T12:00:00+00:00',
  termino: '2027-02-03T14:00:00+00:00',
  forma: { codigo: 'PRESENCIAL' as FormaDaSessaoDto['codigo'], rotulo: 'Presencial' },
  local: 'Sala 12 do bloco de teste, térreo, ao lado da secretaria acadêmica',
  precisaRemarcar: false,
  marcadaPeloSistema: false,
  participantes: [
    {
      participacaoId: 'x1',
      convocacaoId: 'v1',
      numeroInscricao: '20270000123',
      nome: 'Pessoa de Exemplo com Nome Bastante Comprido para a Coluna',
    },
    { participacaoId: 'x2', convocacaoId: 'v2', numeroInscricao: '20270000456' },
    { participacaoId: 'x3', convocacaoId: 'v3', numeroInscricao: '20270000457' },
  ],
};

export const SESSAO_POR_VIDEO: SessaoAgendadaDto = {
  id: '00000000-0000-4000-8000-00000000e102',
  chamadaId: 'c2',
  versaoDaSessao: 3,
  inicio: '2027-02-04T17:00:00+00:00',
  termino: '2027-02-04T17:30:00+00:00',
  forma: { codigo: 'VIDEOCONFERENCIA' as FormaDaSessaoDto['codigo'], rotulo: 'Videoconferência' },
  linkDaEntrevistaInformado: false,
  linkDaDiscussaoInformado: false,
  precisaRemarcar: true,
  marcadaPeloSistema: false,
  participantes: [
    {
      participacaoId: 'x4',
      convocacaoId: 'v4',
      numeroInscricao: '20270000789',
      nome: 'Pessoa de Exemplo',
    },
  ],
};

export const ACOES: AcoesDaSessaoDto = {
  alterarDados: { permitida: true },
  alterarHorario: { permitida: true, exigeMotivoDaRemarcacao: false },
  incluirParticipantes: { permitida: true },
  passarParticipantes: { permitida: true },
};

export const SEM_SESSAO: readonly ConvocacaoSemSessaoDto[] = [
  { convocacaoId: 'v5', chamadaId: 'c1', numeroInscricao: '20270000901' },
  { convocacaoId: 'v6', chamadaId: 'c1', numeroInscricao: '20270000902' },
];
