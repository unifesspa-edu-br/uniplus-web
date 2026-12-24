import type { components } from './schema';

type Schemas = components['schemas'];

export { FormaDoResultadoCodigo, SituacaoDaVotacaoCodigo } from './schema';

export type VotoDto = Schemas['MeuVotoDto'];
export type LugarNaVotacaoDto = Schemas['LugarNaVotacaoDto'];
/** O voto de quem lê e o que a API aceita dessa pessoa agora. */
export type MinhaParticipacaoDto = Schemas['MinhaParticipacaoDto'];
/** As observações dos votos, separadas pelo sentido e sem quem as escreveu. */
export type ObservacoesDosVotosDto = Schemas['ObservacoesDosVotosDto'];
/** Campo que a pessoa não pode ver vem omitido. */
export type VotacaoDto = Schemas['VotacaoDaAvaliacaoDto'];
export type PedidoDeVotoDto = Schemas['RegistrarVotoRequest'];
export type VotoRegistradoDto = Schemas['VotoDaVotacaoRegistradoDto'];
export type PedidoDeEncerramentoDto = Schemas['EncerrarVotacaoRequest'];
export type VotacaoEncerradaDto = Schemas['EncerramentoDaVotacaoDto'];
export type PedidoDeParecerDaVotacaoDto = Schemas['RegistrarParecerDaVotacaoRequest'];
export type ParecerDaVotacaoRegistradoDto = Schemas['ParecerDaVotacaoRegistradoDto'];
/** O resumo da votação em cada linha da lista da banca. */
export type VotacaoNaListaDto = Schemas['VotacaoNaListaDto'];
