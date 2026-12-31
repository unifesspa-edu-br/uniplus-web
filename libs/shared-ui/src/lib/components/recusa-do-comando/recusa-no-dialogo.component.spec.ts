import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { TEXTO_PADRAO_DA_RESPOSTA_INCERTA } from './causas-da-recusa';
import { RecusaNoDialogoComponent } from './recusa-no-dialogo.component';

describe('RecusaNoDialogoComponent', () => {
  it('usa o texto padrão ou o texto informado para resultado incerto e oculta o aviso sem recusa', () => {
    const fixture = TestBed.createComponent(RecusaNoDialogoComponent);
    fixture.componentRef.setInput('recusa', { campos: {}, gerais: [], incerta: true });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(TEXTO_PADRAO_DA_RESPOSTA_INCERTA);

    fixture.componentRef.setInput('textoIncerto', 'Texto específico');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Texto específico');
    expect(fixture.nativeElement.textContent).not.toContain(TEXTO_PADRAO_DA_RESPOSTA_INCERTA);

    fixture.componentRef.setInput('recusa', { campos: {}, gerais: [], incerta: false });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent.trim()).toBe('');
  });

  const SEM_RESPOSTA = 'Sem resposta do servidor';
  const RECUSADO = 'Não foi possível concluir';
  const causa = (codigo: string) => ({ codigo, mensagem: 'Causa.', pagina: null });
  const DO_CLIENTE = [causa('uniplus.client.network_error')];
  const FORA_DO_CONTRATO = [causa('uniplus.client.unexpected_response')];
  const DA_API = [causa('uniplus.ingresso.chamada.novo_fim_invalido')];

  function avisoDe(entradas: Record<string, unknown>): string {
    const fixture = TestBed.createComponent(RecusaNoDialogoComponent);
    for (const [nome, valor] of Object.entries(entradas)) {
      fixture.componentRef.setInput(nome, valor);
    }
    fixture.detectChanges();
    const aviso = (fixture.nativeElement as HTMLElement).querySelector('[role="alert"]');
    return aviso?.textContent ?? '';
  }

  it.each([
    ['sem nenhuma causa', []],
    ['só com a falta de resposta', DO_CLIENTE],
    ['só com resposta fora do contrato', FORA_DO_CONTRATO],
  ])('no resultado incerto %s, anuncia a falta de resposta sem afirmar falha', (_caso, gerais) => {
    const aviso = avisoDe({ recusa: { campos: {}, gerais, incerta: true } });

    expect(aviso).toContain(SEM_RESPOSTA);
    expect(aviso).toContain(TEXTO_PADRAO_DA_RESPOSTA_INCERTA);
    expect(aviso).not.toContain('Não foi possível');
  });

  it.each([
    ['incerto com causa da API', DA_API, true],
    ['incerto com causa da API e falta de resposta', [...DO_CLIENTE, ...DA_API], true],
    ['recusado', DA_API, false],
    ['recusado com resposta fora do contrato', FORA_DO_CONTRATO, false],
  ])('mantém o título da recusa no resultado %s', (_caso, gerais, incerta) => {
    const aviso = avisoDe({ recusa: { campos: {}, gerais, incerta } });

    expect(aviso).toContain(RECUSADO);
    expect(aviso).not.toContain(SEM_RESPOSTA);
  });

  it('o título de quem usa vale também no resultado incerto', () => {
    const recusa = { campos: {}, gerais: DO_CLIENTE, incerta: true };
    const aviso = avisoDe({ recusa, titulo: 'Título próprio' });

    expect(aviso).toContain('Título próprio');
    expect(aviso).not.toContain(SEM_RESPOSTA);
  });
});
