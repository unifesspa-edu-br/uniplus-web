import {
  comEscopoPeloCodigo,
  type DadoCandidatoComOperadores,
} from '@uniplus/shared-data/configuracao';
import type { FormularioDeInscricao } from '../../processo-seletivo.models';
import { producaoDoRascunho } from '../../shared/producao-do-rascunho';
import { oProcessoResolve, type FaseNoCronograma } from '../../shared/producao-dos-dados';

export function dadosCalculadosNoProcesso(
  formulario: FormularioDeInscricao,
  dados: readonly DadoCandidatoComOperadores[],
  fases: readonly Omit<FaseNoCronograma, 'ordem'>[],
): ReadonlySet<string> {
  const catalogo = comEscopoPeloCodigo(dados);
  const producao = producaoDoRascunho(
    formulario,
    fases.map((fase, ordem) => ({ ...fase, ordem })),
    catalogo,
  );
  return new Set(
    catalogo.filter((dado) => oProcessoResolve(dado, producao)).map((dado) => dado.codigo),
  );
}

export const anuncioDoAcrescimo = (codigo: string, comModelo: boolean): string =>
  comModelo
    ? `Formulário ${codigo} acrescentado com o modelo escolhido.`
    : `Formulário ${codigo} acrescentado. Ele é criado no processo ao gravar o passo.`;

export const SEM_CADASTRO_DO_PROCESSO =
  'O cadastro do processo precisa estar concluído antes de declarar os formulários.';
