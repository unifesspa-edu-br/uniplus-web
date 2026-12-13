import type { DocumentoDaConfiguracaoBanca } from '@uniplus/shared-data/selecao';
import type { InclusaoEmConflito } from './conflitos-com-edicao';

export function conflitoDaBanca(banca: DocumentoDaConfiguracaoBanca): InclusaoEmConflito {
  return {
    parte: 'banca',
    chave: banca.chave,
    nome: banca.tipoBancaNome || 'Banca sem nome informado',
    tipoBancaCodigo: banca.tipoBancaCodigo,
  };
}
