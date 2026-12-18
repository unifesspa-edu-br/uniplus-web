import { convertToParamMap, type ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';
import { afterEach, describe, expect, it } from 'vitest';
import { CalendarioDiasUteisNovoPage } from './calendario-dias-uteis-novo.page';
import { EdicaoDoCalendario } from './edicao-do-calendario';
import {
  abrirPagina,
  calendarioCom,
  CALENDARIO_ID,
  criado,
  DIA_ESTADUAL,
  DIA_MUNICIPAL,
  ESCRITA_DO_CALENDARIO,
  LEITURA,
  problema,
} from './calendario-dias-uteis.testing';

function montar(copiar = true) {
  const queryParamMap = convertToParamMap(copiar ? { copiarDe: CALENDARIO_ID } : {});
  const rota = {
    queryParamMap: of(queryParamMap),
  } as unknown as Partial<ActivatedRoute>;
  const pagina = abrirPagina(CalendarioDiasUteisNovoPage, rota);
  pagina.fixture.detectChanges();
  return pagina;
}

describe('cópia de calendário', () => {
  let pagina: ReturnType<typeof montar>;
  afterEach(() => pagina.http.verify());

  it('copia os dias e o período, anuncia e envia a nova versão', async () => {
    pagina = montar();
    await pagina.propagar();
    pagina.http.expectOne(LEITURA).flush(calendarioCom([DIA_MUNICIPAL, DIA_ESTADUAL]));
    await pagina.propagar();
    const versao = pagina.elemento<HTMLInputElement>('#cfg-calendario-versao');
    expect(versao.value).toBe('');
    expect(document.activeElement).toBe(versao);
    expect(pagina.fixture.nativeElement.textContent).toContain(
      'Calendário 2026.1 copiado: 2 dias não úteis.',
    );
    expect(pagina.elemento<HTMLInputElement>('#cfg-calendario-inicio-da-cobertura').value).toBe(
      '2026-01-01',
    );
    expect(pagina.elemento<HTMLInputElement>('input[role="combobox"]').value).toContain('Marabá');
    pagina.escrever(versao, '2026.2');
    pagina.elemento<HTMLButtonElement>('button[form="cfg-calendario-dias-uteis-form"]').click();
    await pagina.propagar();
    const pedido = pagina.http.expectOne(ESCRITA_DO_CALENDARIO);
    expect(pedido.request.headers.has('Idempotency-Key')).toBe(true);
    expect(pedido.request.body).toMatchObject({
      versaoDoCalendario: '2026.2',
      inicioDaCobertura: '2026-01-01',
      fimDaCobertura: '2026-12-31',
      diasNaoUteis: [{ data: DIA_MUNICIPAL.data }, { data: DIA_ESTADUAL.data }],
    });
    pedido.flush(...criado());
  });

  it('exige uma nova versão', async () => {
    pagina = montar();
    await pagina.propagar();
    pagina.http.expectOne(LEITURA).flush(calendarioCom([DIA_MUNICIPAL]));
    await pagina.propagar();
    pagina.elemento<HTMLButtonElement>('button[form="cfg-calendario-dias-uteis-form"]').click();
    await pagina.propagar();
    pagina.http.expectNone(ESCRITA_DO_CALENDARIO);
    expect(
      pagina.elemento<HTMLInputElement>('#cfg-calendario-versao').getAttribute('aria-invalid'),
    ).toBe('true');
    expect(pagina.fixture.nativeElement.textContent).toContain('1 dia não útil.');
  });

  it('não anuncia nem move o foco quando o formulário já foi preenchido', async () => {
    pagina = montar();
    await pagina.propagar();
    const edicao = pagina.fixture.debugElement.injector.get(EdicaoDoCalendario);
    edicao.form.controls.versaoDoCalendario.setValue('nova');
    const titulo = pagina.elemento<HTMLElement>('h1');
    titulo.setAttribute('tabindex', '-1');
    titulo.focus();
    pagina.http.expectOne(LEITURA).flush(calendarioCom([DIA_ESTADUAL]));
    await pagina.propagar();
    expect(document.activeElement).toBe(titulo);
    expect(pagina.fixture.nativeElement.textContent).not.toContain('copiado:');
  });

  it('oferece criar em branco quando a origem não existe', async () => {
    pagina = montar();
    await pagina.propagar();
    pagina.http.expectOne(LEITURA).flush(...problema(404));
    await pagina.propagar();
    expect(pagina.fixture.nativeElement.textContent).toContain(
      'Calendário de origem não encontrado',
    );
    expect(pagina.fixture.nativeElement.textContent).toContain('Criar calendário em branco');
  });

  it('repete a leitura após falha', async () => {
    pagina = montar();
    await pagina.propagar();
    pagina.http.expectOne(LEITURA).flush(...problema(500));
    await pagina.propagar();
    pagina.elemento<HTMLButtonElement>('ui-falha-de-leitura button').click();
    await pagina.propagar();
    pagina.http.expectOne(LEITURA).flush(calendarioCom([]));
    await pagina.propagar();
    expect(pagina.elemento('#cfg-calendario-versao')).toBeTruthy();
  });

  it('abre em branco sem buscar origem', async () => {
    pagina = montar(false);
    await pagina.propagar();
    pagina.http.expectNone(LEITURA);
    expect(pagina.elemento('#cfg-calendario-versao')).toBeTruthy();
  });
});
