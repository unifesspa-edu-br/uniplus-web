import type { ItemDaApuracaoDto } from '@uniplus/shared-data/selecao';

type CodigoDaSugestao = NonNullable<ItemDaApuracaoDto['sugestao']>['codigo'];
type CodigoDoResultado = NonNullable<
  NonNullable<ItemDaApuracaoDto['parecerVigente']>['resultado']
>['codigo'];
type CodigoDaRecusa = NonNullable<ItemDaApuracaoDto['apuracaoRecusada']>['codigo'];

export const INSCRICOES_DA_APURACAO: readonly ItemDaApuracaoDto[] = [
  {
    inscricaoId: '00000000-0000-4000-8000-000000000004',
    numeroInscricao: '2027000004',
    sugestao: { codigo: 'DEFERIR' as CodigoDaSugestao, rotulo: 'Sugere deferir' },
  },
  {
    inscricaoId: '00000000-0000-4000-8000-000000000001',
    numeroInscricao: '2027000001',
    sugestao: { codigo: 'DEFERIR' as CodigoDaSugestao, rotulo: 'Sugere deferir' },
  },
  {
    inscricaoId: '00000000-0000-4000-8000-000000000002',
    numeroInscricao: '2027000002',
    sugestao: { codigo: 'NAO_DEFERIR' as CodigoDaSugestao, rotulo: 'Não sugere deferir' },
    parecerVigente: {
      resultado: { codigo: 'INDEFERIDA' as CodigoDoResultado, rotulo: 'Indeferida' },
      motivoId: '00000000-0000-4000-8000-000000000012',
      decididoEm: '2026-12-18T14:00:00Z',
    },
  },
  {
    inscricaoId: '00000000-0000-4000-8000-000000000003',
    apuracaoRecusada: {
      codigo: 'ENQUADRAMENTO_INDISPONIVEL' as CodigoDaRecusa,
      rotulo: 'O enquadramento da inscrição não pôde ser calculado',
    },
  },
];
