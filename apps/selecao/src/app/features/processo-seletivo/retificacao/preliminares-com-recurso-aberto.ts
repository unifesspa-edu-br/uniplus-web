import type {
  DocumentoDaConfiguracao,
  ProdutosPrevistosDoProcessoDto,
  ProdutoPrevistoDto,
} from '@uniplus/shared-data/selecao';
import { itensDaConsulta, nomeDoProduto } from '../publicacoes/previstos-do-edital';
import { nomeDaParte } from './campos-da-retificacao';
import { encontrarParte, listarDatas, type DatasDaParte } from './datas-da-retificacao';
import type { CicloNovoDisponivel } from './ciclos-novos-da-retificacao';

export function preliminaresComRecursoAberto(
  consulta: ProdutosPrevistosDoProcessoDto,
  documento: DocumentoDaConfiguracao,
): readonly CicloNovoDisponivel[] {
  const partes = listarDatas(documento);
  return itensDaConsulta(consulta).flatMap((item) => prepararItem(item, partes));
}

function prepararItem(
  item: ProdutoPrevistoDto,
  partes: readonly DatasDaParte[],
): CicloNovoDisponivel[] {
  const ciclo = item.cicloNovoNaRetificacao;
  if (ciclo == null) return [];
  const parte =
    ciclo.faseChave !== null
      ? encontrarParte({ parte: 'fase', chave: ciclo.faseChave }, partes)
      : encontrarParte({ parte: 'etapa', chave: ciclo.etapaChave ?? '' }, partes);
  const nome = parte ? nomeDaParte(parte) : (ciclo.faseChave ?? ciclo.etapaChave ?? '');
  return [{ ...ciclo, rotulo: `${nomeDoProduto(item)} — ${nome}` }];
}
