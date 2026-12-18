import { ligarRelogioControlado } from '@uniplus/shared-testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DIA_ESTADUAL,
  PaginaDoDetalhe,
  montarDetalhe,
  problema,
} from './calendario-dias-uteis.testing';

const PREFIXO = 'uniplus.configuracao.calendario_dias_uteis.';

describe('Recusa da data no detalhe do calendário', () => {
  let pagina: PaginaDoDetalhe;

  beforeEach(async () => {
    ligarRelogioControlado();
    pagina = await montarDetalhe([DIA_ESTADUAL]);
    await pagina.abrirCadastro();
    pagina.escrever(pagina.campo('descricao') as HTMLTextAreaElement, 'Feriado');
    await pagina.propagar();
  });

  afterEach(() => {
    vi.useRealTimers();
    pagina.http.verify();
  });

  it('mantém a data rotulada e acessível ao foco, somente para leitura', () => {
    const campo = pagina.campo('data') as HTMLInputElement;
    expect(campo.readOnly).toBe(true);
    expect(campo.disabled).toBe(false);
    expect(campo.tabIndex).toBe(0);
    expect(campo.labels?.[0].textContent).toContain('Data');
    campo.focus();
    expect(document.activeElement).toBe(campo);
  });

  it('apresenta a recusa da data junto ao campo', async () => {
    const code = PREFIXO + 'dia_fora_da_cobertura';
    const message = 'Data fora do período coberto.';
    (await pagina.enviar()).flush(
      ...problema(422, { code, errors: [{ field: 'item.data', code, message }] }),
    );
    await pagina.propagar();
    const campo = pagina.campo('data');
    expect(campo.getAttribute('aria-invalid')).toBe('true');
    expect(
      document.getElementById(campo.getAttribute('aria-describedby') ?? '')?.textContent,
    ).toContain(message);
    expect(pagina.dialogo().querySelector('ui-alert')).toBeNull();
  });

  it('apresenta a cobertura não declarada no alerta', async () => {
    const code = PREFIXO + 'cobertura_nao_declarada';
    (await pagina.enviar()).flush(
      ...problema(422, { code, errors: [{ code, message: 'Cobertura não declarada.' }] }),
    );
    await pagina.propagar();
    expect(pagina.dialogo().querySelector('ui-alert')?.textContent).toContain(
      'Cobertura não declarada.',
    );
  });

  it('apresenta a duplicidade no alerta com orientação', async () => {
    const code = PREFIXO + 'data_duplicada_no_calendario';
    (await pagina.enviar()).flush(
      ...problema(422, {
        code,
        errors: [{ field: 'item.data', code, message: 'Data já cadastrada.' }],
      }),
    );
    await pagina.propagar();
    expect(pagina.dialogo().querySelector('ui-alert')?.textContent).toContain(
      'Data já cadastrada. Escolha outra abrangência ou região',
    );
  });
});
