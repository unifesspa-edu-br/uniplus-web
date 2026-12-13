import type { DocumentoDaConfiguracao } from './documento-da-configuracao.contrato';
import type { components } from './schema';

type Esquemas = components['schemas'];

export type AnaliseDaRetificacaoRequest = Pick<
  Esquemas['RetificarProcessoSeletivoRequest'],
  'periodoInscricaoInicio' | 'periodoInscricaoFim'
> & {
  readonly configuracao: DocumentoDaConfiguracao;
  readonly ciclosNovos: readonly Esquemas['CicloNovoDeclaradoRequest'][];
  readonly ato?: Pick<Esquemas['DadosDoAtoRequest'], 'tipoAtoCodigo'>;
};

export type ParteAlteradaDaRetificacao = {
  readonly codigo: string;
  readonly nome: string;
  readonly ponteiro: string;
};

export type AnaliseDaRetificacaoResponse = {
  readonly partesAlteradas: readonly ParteAlteradaDaRetificacao[];
  readonly errors: readonly Esquemas['ItemDeErroDeCampo'][];
};
