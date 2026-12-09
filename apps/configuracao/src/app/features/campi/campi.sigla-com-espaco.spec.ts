import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ESCRITA_URL, PaginaDeCampi } from './campi.testing';

const SELETOR_DA_SIGLA = 'input[formcontrolname="sigla"]';
const MENSAGEM =
  'O texto tem espaços no meio, que não são permitidos. Remova-os e tente salvar de novo.';

describe('sigla de campus com espaço interno', () => {
  let pagina: PaginaDeCampi;

  beforeEach(async () => {
    pagina = await PaginaDeCampi.montar();
    await pagina.preencherNovoCampus();
    pagina.digitar(SELETOR_DA_SIGLA, 'MAR ABA');
    pagina.enviarFormulario();
    await pagina.propagar();
    await pagina.propagar();
  });

  afterEach(() => pagina.controller.verify());

  it('recusa a sigla, associa a mensagem e foca o campo', () => {
    pagina.controller.expectNone(ESCRITA_URL);
    const sigla = pagina.elemento<HTMLInputElement>(SELETOR_DA_SIGLA);
    const erro = sigla.closest('label')?.querySelector('.field__error');
    expect(erro?.textContent?.trim()).toBe(MENSAGEM);
    expect(sigla.getAttribute('aria-invalid')).toBe('true');
    expect(erro?.id).toBe('cfg-campus-sigla-erro');
    expect(sigla.getAttribute('aria-describedby')).toBe(erro?.id);
    expect(document.activeElement).toBe(sigla);
  });

  it('envia a sigla corrigida e remove a mensagem', async () => {
    pagina.controller.expectNone(ESCRITA_URL);
    pagina.digitar(SELETOR_DA_SIGLA, 'MARABA');
    await pagina.propagar();
    expect(pagina.elemento(SELETOR_DA_SIGLA).closest('label')?.querySelector('.field__error')).toBe(
      null,
    );
    pagina.enviarFormulario();
    const escrita = pagina.controller.expectOne(ESCRITA_URL);
    expect(escrita.request.body.sigla).toBe('MARABA');
    pagina.controller.expectNone(ESCRITA_URL);
    escrita.flush('id', { status: 201, statusText: 'Created' });
    await pagina.propagar();
    await pagina.responderLista();
  });
});
