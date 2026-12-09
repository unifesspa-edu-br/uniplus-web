import { ListaDeAnexosDoRascunho } from '../../shared/anexos-do-edital/lista-de-anexos-do-rascunho.service';
import { TrocaDeOrdemDosAnexos } from '../../shared/anexos-do-edital/troca-de-ordem-dos-anexos.service';
import { AlteracoesDaListaDeAnexos } from '../../shared/anexos-do-edital/alteracoes-da-lista-de-anexos.service';
import { ProntidaoDaPublicacao } from './prontidao-da-publicacao.service';
import { ConferenciaDaPublicacao } from './servicos/conferencia-da-publicacao.service';
import { PublicacaoDoProcesso } from './servicos/publicacao-do-processo.service';

export const PROVIDERS_DA_PUBLICACAO = [
  ListaDeAnexosDoRascunho,
  AlteracoesDaListaDeAnexos,
  TrocaDeOrdemDosAnexos,
  ProntidaoDaPublicacao,
  ConferenciaDaPublicacao,
  PublicacaoDoProcesso,
];
