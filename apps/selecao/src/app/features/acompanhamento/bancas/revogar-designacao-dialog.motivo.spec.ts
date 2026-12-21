import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ROTA_DA_BANCA_DA_FASE, designacao } from './bancas.testing';
import {
  LOCAL_DA_FASE,
  assentar,
  clicar,
  provedoresDosDialogos,
  recusar,
} from './dialogos.testing';
import { RevogarDesignacaoDialogComponent } from './revogar-designacao-dialog.component';

type Dialogo = ComponentFixture<RevogarDesignacaoDialogComponent>;

async function criar(): Promise<Dialogo> {
  const fixture = TestBed.createComponent(RevogarDesignacaoDialogComponent);
  fixture.componentRef.setInput('local', LOCAL_DA_FASE);
  fixture.componentInstance.designacao.set(designacao({ designacaoId: 'a' }));
  fixture.detectChanges();
  await assentar(fixture);
  return fixture;
}

async function abrir() {
  TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
  return { fixture: await criar(), http: TestBed.inject(HttpTestingController) };
}

function botao(fixture: Dialogo, texto: string): HTMLButtonElement {
  const botoes = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button'));
  const encontrado = botoes.find((item) => item.textContent?.includes(texto));
  if (!encontrado) throw new Error(`Botão não encontrado: ${texto}`);
  return encontrado;
}

async function enviar(fixture: Dialogo, http: HttpTestingController) {
  await clicar(fixture, 'Revogar designação');
  return http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/designacoes/a/revogacao`);
}

async function enviando() {
  const contexto = await abrir();
  const req = await enviar(contexto.fixture, contexto.http);
  return { ...contexto, req };
}

describe('Motivos de indisponibilidade na revogação', () => {
  it('oculta o spinner e preserva o nome do botão', async () => {
    const { fixture } = await enviando();
    const principal = botao(fixture, 'Revogar designação');
    expect(principal.querySelector('ui-spinner [aria-hidden="true"]')).not.toBeNull();
    expect(principal.querySelector('ui-spinner [role=status], ui-spinner [aria-label]')).toBeNull();
    expect(principal.textContent?.trim()).toBe('Revogar designação');
  });

  it('impede cancelar durante o envio e explica o motivo', async () => {
    const { fixture } = await enviando();
    const cancelar = botao(fixture, 'Cancelar');
    expect(cancelar.disabled).toBe(false);
    expect(cancelar.getAttribute('aria-disabled')).toBe('true');
    const descricao = document.getElementById(cancelar.getAttribute('aria-describedby') ?? '');
    expect(descricao?.id).toBe(
      (fixture.nativeElement as HTMLElement)
        .querySelector('[aria-label="Fechar"]')
        ?.getAttribute('aria-describedby'),
    );
    expect(descricao?.textContent?.trim()).toBe('Aguarde a revogação da designação terminar.');
    cancelar.click();
    expect(fixture.componentInstance.designacao()).not.toBeNull();
  });

  it('permite cancelar fora do envio', async () => {
    const { fixture } = await abrir();
    const cancelar = botao(fixture, 'Cancelar');
    expect(cancelar.hasAttribute('aria-disabled')).toBe(false);
    expect(cancelar.hasAttribute('aria-describedby')).toBe(false);
    cancelar.click();
    expect(fixture.componentInstance.designacao()).toBeNull();
  });

  it('descreve o botão principal somente durante o envio', async () => {
    const { fixture, http } = await abrir();
    const principal = botao(fixture, 'Revogar designação');
    expect(principal.hasAttribute('aria-describedby')).toBe(false);
    await enviar(fixture, http);
    const id = principal.getAttribute('aria-describedby');
    expect(id).toBeTruthy();
    const descricao = document.getElementById(id ?? '');
    expect(descricao?.id).toBe(id);
    expect(id).toBe(
      (fixture.nativeElement as HTMLElement)
        .querySelector('[aria-label="Fechar"]')
        ?.getAttribute('aria-describedby'),
    );
    expect(descricao?.textContent?.trim()).toBe('Aguarde a revogação da designação terminar.');
  });

  it('permite cancelar ou repetir após resposta incerta', async () => {
    const { fixture, req } = await enviando();
    recusar(req, 503);
    await assentar(fixture);
    const cancelar = botao(fixture, 'Cancelar');
    expect(cancelar.disabled).toBe(false);
    expect(cancelar.hasAttribute('aria-disabled')).toBe(false);
    expect(botao(fixture, 'Repetir envio').hasAttribute('aria-disabled')).toBe(false);
    cancelar.click();
    expect(fixture.componentInstance.designacao()).toBeNull();
  });

  it('não repete ids com dois diálogos', async () => {
    await abrir();
    await criar();
    const ids = Array.from(document.querySelectorAll('[id]'), (item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('preserva o botão principal e seu foco durante o envio', async () => {
    const { fixture, http } = await abrir();
    const principal = botao(fixture, 'Revogar designação');
    principal.focus();
    expect(document.activeElement).toBe(principal);
    await enviar(fixture, http);
    expect(botao(fixture, 'Revogar designação')).toBe(principal);
    expect(document.activeElement).toBe(principal);
  });
});
