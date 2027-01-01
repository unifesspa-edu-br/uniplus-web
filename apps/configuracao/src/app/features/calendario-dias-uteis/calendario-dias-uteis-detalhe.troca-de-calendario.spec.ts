import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { ligarRelogioControlado } from '@uniplus/shared-testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BASE,
  DIA_ESTADUAL,
  ESCRITA_DO_CALENDARIO,
  PaginaDoDetalhe,
  calendarioCom,
  montarDetalhe,
  problema,
} from './calendario-dias-uteis.testing';

const OUTRO = '019f41cf-69fd-759a-ac6d-09acabc1b999';

describe('CalendarioDiasUteisDetalhePage — troca do calendário aberto', () => {
  let p: PaginaDoDetalhe;

  beforeEach(async () => {
    ligarRelogioControlado();
    p = await montarDetalhe([DIA_ESTADUAL]);
  });
  afterEach(() => {
    vi.useRealTimers();
    p.http.verify();
  });

  async function enviarDia() {
    await p.abrirCadastro();
    p.escrever(p.campo('descricao') as HTMLTextAreaElement, 'Data do primeiro calendário');
    await p.propagar();
    return p.enviar();
  }

  async function trocar(): Promise<void> {
    p.parametros.next({ id: OUTRO });
    await p.propagar();
    p.http
      .expectOne(`${BASE}/api/configuracao/calendarios-dias-uteis/${OUTRO}`)
      .flush({ ...calendarioCom([DIA_ESTADUAL]), id: OUTRO });
    await p.propagar();
  }

  it('o diálogo sem resposta fecha, e o digitado e a chave não seguem', async () => {
    const primeiro = await enviarDia();
    primeiro.flush(...problema(500));
    await p.propagar();

    await trocar();

    expect(p.edicao.aberto()).toBe(false);
    expect(p.fixture.nativeElement.querySelector('dialog[open]')).toBeNull();
    await p.abrirCadastro();
    expect((p.campo('descricao') as HTMLTextAreaElement).value).toBe('');
    expect(p.edicao.form.disabled).toBe(false);
    expect(p.edicao.erro()).toBeNull();
    p.escrever(p.campo('descricao') as HTMLTextAreaElement, 'Data nova');
    await p.propagar();
    p.salvar().click();
    await p.propagar();
    const segundo = p.http.expectOne(`${ESCRITA_DO_CALENDARIO}/${OUTRO}/dias-nao-uteis`);
    expect(segundo.request.context.get(IDEMPOTENCY_KEY_TOKEN)).not.toBe(
      primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
    );
    segundo.flush(...problema(500));
    await p.propagar();
  });

  it.each([201, 500])(
    'a resposta %s do calendário anterior não avisa nem mexe no diálogo do novo',
    async (status) => {
      const primeiro = await enviarDia();
      await trocar();
      await p.abrirCadastro();

      if (status === 201) primeiro.flush(null, { status: 201, statusText: 'Created' });
      else primeiro.flush(...problema(500));
      await p.propagar();

      expect(p.edicao.aberto()).toBe(true);
      expect(p.edicao.erro()).toBeNull();
      expect(p.edicao.form.disabled).toBe(false);
      expect(p.sucessos).not.toHaveBeenCalled();
    },
  );
});
