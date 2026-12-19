import { expect, type Page } from '@playwright/test';
import { acharNaListagem } from '@uniplus/shared-e2e';
import { PERSONA_DA_CONFIGURACAO } from './vocabularios-reais';

interface Descrito {
  readonly codigo: string;
  readonly rotulo: string;
}

export interface ModalidadeGravada {
  readonly id: string;
  readonly codigo: string;
  readonly naturezaLegal: Descrito;
  readonly composicaoVagas: Descrito;
  readonly remanejamento: { readonly regra: Descrito } | null;
}

export async function modalidadeNaApi(codigo: string): Promise<ModalidadeGravada> {
  const modalidade = await acharNaListagem<ModalidadeGravada>(
    PERSONA_DA_CONFIGURACAO,
    '/api/configuracao/modalidades?limit=100',
    (modalidade) => modalidade.codigo === codigo,
  );
  if (modalidade === undefined) throw new Error(`Modalidade ${codigo} não encontrada.`);
  return modalidade;
}

export async function conferirRotulosDeVagasERemanejamento(
  pagina: Page,
  modalidade: ModalidadeGravada,
): Promise<void> {
  const rotulos = [
    modalidade.composicaoVagas.rotulo,
    modalidade.remanejamento?.regra.rotulo ?? 'Não se aplica',
  ];
  for (const rotulo of rotulos) {
    await expect(pagina.getByText(rotulo, { exact: true }).first()).toBeVisible();
  }
}
