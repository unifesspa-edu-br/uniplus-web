import type { ItemDaApuracaoDto } from '@uniplus/shared-data/selecao';

export const INSCRICOES_DA_APURACAO: readonly ItemDaApuracaoDto[] = [
  {
    inscricaoId: '00000000-0000-4000-8000-000000000004',
    numeroInscricao: '2027000004',
    sugestao: { codigo: 'DEFERIR', rotulo: 'Sugere deferir' },
  },
  {
    inscricaoId: '00000000-0000-4000-8000-000000000001',
    numeroInscricao: '2027000001',
    sugestao: { codigo: 'DEFERIR', rotulo: 'Sugere deferir' },
  },
  {
    inscricaoId: '00000000-0000-4000-8000-000000000002',
    numeroInscricao: '2027000002',
    sugestao: { codigo: 'NAO_DEFERIR', rotulo: 'Não sugere deferir' },
  },
  {
    inscricaoId: '00000000-0000-4000-8000-000000000003',
    apuracaoRecusada: { codigo: 'DADOS_INSUFICIENTES', rotulo: 'Dados insuficientes' },
  },
];
