import { ModalidadeDto } from '@uniplus/shared-data/configuracao';

import { DistribuicaoDeVagas } from '../../processo-seletivo.models';
import { CatalogosDeDistribuicao } from './catalogos-de-distribuicao.service';
import { modalidadesGravadasPorId, nomeDaModalidade } from './modalidades-da-distribuicao';
import { PadraoDoEdital } from './padrao-do-edital';

/** A modalidade do padrão como a tela a lê; sem `composicaoVagas`, nem o processo nem o catálogo a dizem. */
export type ModalidadeDoPadrao = Pick<ModalidadeDto, 'id' | 'codigo' | 'nome'> & {
  readonly composicaoVagas?: string;
};

export function modalidadesDoPadraoGravado(
  padrao: Pick<PadraoDoEdital, 'modalidades'>,
  distribuicoes: readonly DistribuicaoDeVagas[],
  modalidades: readonly ModalidadeDto[],
  catalogo: ReturnType<CatalogosDeDistribuicao['modalidadePorId']>,
): ModalidadeDoPadrao[] {
  const vigentes = new Map(modalidades.map((modalidade) => [modalidade.id, modalidade]));
  const gravadas = modalidadesGravadasPorId(distribuicoes, catalogo);
  return padrao.modalidades.map((modalidade) => ({
    id: modalidade.id,
    codigo: modalidade.codigo,
    nome: nomeDaModalidade(modalidade.nome, vigentes.get(modalidade.id)?.nome),
    composicaoVagas: gravadas.get(modalidade.id)?.composicaoVagas || undefined,
  }));
}

export function modalidadesSelecionadas(
  padrao: Pick<PadraoDoEdital, 'modalidades'>,
  modalidades: readonly ModalidadeDto[],
): ModalidadeDoPadrao[] {
  const selecionadas = new Set(padrao.modalidades.map((modalidade) => modalidade.id));
  return modalidades
    .filter((modalidade) => selecionadas.has(modalidade.id))
    .map((modalidade) => ({ ...modalidade, composicaoVagas: modalidade.composicaoVagas.codigo }));
}

export function uniaoDasModalidades(
  padrao: PadraoDoEdital,
  proprias: readonly DistribuicaoDeVagas[],
): PadraoDoEdital['modalidades'] {
  const porId = new Map(
    [...padrao.modalidades, ...proprias.flatMap((oferta) => oferta.modalidades)].map(
      (modalidade) => [modalidade.id, modalidade] as const,
    ),
  );
  return [...porId.values()];
}
