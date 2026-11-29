import { ResultadoDaMigracao } from '@uniplus/shared-data/autorizacao';

export const TODAS_APROVADAS = {
  decisoes: [
    { concessaoId: 'c1', decisao: ResultadoDaMigracao.MIGRAR },
    { concessaoId: 'c2', decisao: ResultadoDaMigracao.MIGRAR },
  ],
  confirmacaoDeExclusao: false,
};
export const UMA_RECUSADA = {
  decisoes: [
    { concessaoId: 'c1', decisao: ResultadoDaMigracao.MIGRAR },
    { concessaoId: 'c2', decisao: ResultadoDaMigracao.RECUSAR },
  ],
  confirmacaoDeExclusao: true,
};
