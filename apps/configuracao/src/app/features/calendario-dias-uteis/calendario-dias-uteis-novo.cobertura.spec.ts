import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ESCRITA_DO_CALENDARIO, criado, problema } from './calendario-dias-uteis.testing';
import {
  montarNovo,
  preencherCobertura,
  type PaginaNova,
} from './calendario-dias-uteis-novo.testing';
import { DIA_FORA_DA_COBERTURA, FIM_ANTES_DO_INICIO } from './cobertura-do-calendario';

describe('Período coberto no novo calendário', () => {
  let pagina: PaginaNova;
  beforeEach(async () => {
    pagina = await montarNovo();
    pagina.escrever(pagina.versao(), '2026.1');
    await pagina.adicionarDia();
    await pagina.preencherDia(0, 'NACIONAL', '2026-09-07');
  });
  afterEach(() => pagina.http.verify());

  const campo = (nome: string) => pagina.elemento<HTMLInputElement>(`[formcontrolname="${nome}"]`);
  const texto = () => pagina.fixture.nativeElement.textContent as string;

  it('envia as datas informadas no pedido', async () => {
    await preencherCobertura(pagina, '2026-01-01', '2026-12-31');
    const pedido = await pagina.enviar();
    expect(pedido.request.body).toMatchObject({
      inicioDaCobertura: '2026-01-01',
      fimDaCobertura: '2026-12-31',
    });
    pedido.flush(...criado());
  });

  it('exige o último dia e leva o foco ao campo inválido', async () => {
    pagina.escrever(campo('inicioDaCobertura'), '2026-01-01');
    pagina.salvar().click();
    await pagina.propagar();
    pagina.http.expectNone(ESCRITA_DO_CALENDARIO);
    expect(texto()).toContain('Informe o último dia coberto pelo calendário.');
    expect(document.activeElement).toBe(campo('fimDaCobertura'));
  });

  it('retira o erro de ordem ao corrigir o primeiro dia', async () => {
    await preencherCobertura(pagina, '2026-10-01', '2026-09-30');
    campo('fimDaCobertura').dispatchEvent(new Event('blur'));
    await pagina.propagar();
    expect(texto()).toContain(FIM_ANTES_DO_INICIO);
    pagina.escrever(campo('inicioDaCobertura'), '2026-01-01');
    await pagina.propagar();
    expect(texto()).not.toContain(FIM_ANTES_DO_INICIO);
  });

  it('impede o envio de dia fora do período', async () => {
    await preencherCobertura(pagina, '2026-01-01', '2026-06-30');
    pagina.salvar().click();
    await pagina.propagar();
    pagina.http.expectNone(ESCRITA_DO_CALENDARIO);
    expect(texto()).toContain(DIA_FORA_DA_COBERTURA);
    expect(pagina.dia(0, 'data').getAttribute('aria-invalid')).toBe('true');
  });

  it.each([
    ['inicioDaCobertura', 'uniplus.validacao.obrigatorio'],
    ['fimDaCobertura', 'uniplus.validacao.obrigatorio'],
    ['fimDaCobertura', 'uniplus.configuracao.calendario_dias_uteis.cobertura_invertida'],
  ])('mostra a recusa do servidor em %s', async (nome, code) => {
    await preencherCobertura(pagina, '2026-01-01', '2026-12-31');
    (await pagina.enviar()).flush(
      ...problema(422, { code, errors: [{ field: nome, code, message: 'Data recusada.' }] }),
    );
    await pagina.propagar();
    expect(campo(nome).getAttribute('aria-invalid')).toBe('true');
    expect(texto()).toContain('Data recusada.');
  });

  it('mostra a recusa da data na segunda linha', async () => {
    await pagina.adicionarDia();
    await pagina.preencherDia(1, 'NACIONAL', '2026-10-12');
    await preencherCobertura(pagina, '2026-01-01', '2026-12-31');
    const code = 'uniplus.configuracao.calendario_dias_uteis.dia_fora_da_cobertura';
    (await pagina.enviar()).flush(
      ...problema(422, {
        code,
        errors: [{ field: 'diasNaoUteis[1].data', code, message: 'Dia recusado.' }],
      }),
    );
    await pagina.propagar();
    expect(pagina.dia(1, 'data').getAttribute('aria-invalid')).toBe('true');
    expect(texto()).toContain('Dia recusado.');
  });

  it('mostra a recusa sem campo no alerta', async () => {
    await preencherCobertura(pagina, '2026-01-01', '2026-12-31');
    const code = 'uniplus.configuracao.calendario_dias_uteis.cobertura_nao_declarada';
    (await pagina.enviar()).flush(...problema(422, { code, title: 'Cobertura recusada.' }));
    await pagina.propagar();
    expect(pagina.elemento('ui-alert').textContent).toContain('Cobertura recusada.');
  });

  it('associa rótulos e descrições aos campos obrigatórios', () => {
    for (const nome of ['inicioDaCobertura', 'fimDaCobertura']) {
      const entrada = campo(nome);
      expect(entrada.labels?.length).toBe(1);
      expect(entrada.getAttribute('aria-required')).toBe('true');
      for (const id of (entrada.getAttribute('aria-describedby') ?? '').split(' ')) {
        expect(document.getElementById(id)).not.toBeNull();
      }
    }
  });
});
