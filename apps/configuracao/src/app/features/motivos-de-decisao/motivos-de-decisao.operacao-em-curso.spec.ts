import { esperarBotaoDoRodapeEmOperacao, esperarOperacaoEmCurso } from '@uniplus/shared-testing';
import { afterEach, describe, expect, it } from 'vitest';
import {
  ESCRITA,
  isencao,
  montarPaginaParaIsencao,
  type Pagina,
} from './motivos-de-decisao.testing';

describe('Motivos de decisão — operação em curso', () => {
  let p: Pagina;
  afterEach(() => p.http.verify());

  async function verificarCancelamento(frase: string): Promise<void> {
    const dialogo = p.elemento<HTMLDialogElement>('cfg-confirmacao-de-remocao dialog[open]');
    const cancelar = p.elemento<HTMLButtonElement>('[data-testid="confirm-dialog-cancel"]');
    esperarOperacaoEmCurso(dialogo, frase);
    esperarBotaoDoRodapeEmOperacao(cancelar);
    expect(cancelar.getAttribute('aria-describedby')).toBe(
      dialogo.querySelector('[aria-label="Fechar"]')?.getAttribute('aria-describedby'),
    );
    cancelar.click();
    await p.propagar();
    expect(p.edicao.confirmando()).toBe(true);
  }

  it.each([
    { acao: 'Reativar', ativo: false, frase: 'Aguarde a reativação terminar.' },
    { acao: 'Desativar', ativo: true, frase: 'Aguarde a desativação terminar.' },
  ])('descreve a operação ao $acao', async ({ acao, ativo, frase }) => {
    p = await montarPaginaParaIsencao([{ ...isencao, ativo }]);
    p.pelaEtiqueta(`${acao} motivo RENDA_ACIMA_DO_LIMITE`).click();
    await p.propagar();
    p.elemento<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]').click();
    const req = p.http.expectOne(`${ESCRITA}/${isencao.id}/ativacao`);
    await p.propagar();

    await verificarCancelamento(frase);
    req.flush(null, { status: 204, statusText: 'No Content' });
    await p.propagar();
    await p.lerLista([]);
  });
});
