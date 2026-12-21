import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ROTA_DA_BANCA_DA_FASE } from './bancas.testing';
import { assentar, clicar, recusar, LOCAL_DA_FASE } from './dialogos.testing';
import { IncluirIntegranteDialogComponent } from './incluir-integrante-dialog.component';
import {
  abrirDialogoDeInclusao,
  pedirConsulta,
  preencherInclusao,
  ROTA_DA_CONSULTA,
  type DialogoDeInclusao,
} from './incluir-integrante-dialog.testing';

function botao(fixture: DialogoDeInclusao, texto: string): HTMLButtonElement {
  const botoes = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button'));
  const encontrado = botoes.find((item) => item.textContent?.includes(texto));
  if (!encontrado) throw new Error(`Botão não encontrado: ${texto}`);
  return encontrado;
}

function elemento<T extends Element>(raiz: ParentNode, seletor: string): T {
  const resultado = raiz.querySelector<T>(seletor);
  if (!resultado) throw new Error(`Elemento não encontrado: ${seletor}`);
  return resultado;
}

function descricao(elemento: Element): string {
  const ids = elemento.getAttribute('aria-describedby')?.split(/\s+/) ?? [];
  return ids
    .map((id) => {
      const alvo = document.getElementById(id);
      expect(alvo).not.toBeNull();
      return alvo?.textContent ?? '';
    })
    .join(' ');
}

async function enviando() {
  const dialogo = await abrirDialogoDeInclusao();
  await preencherInclusao(dialogo.fixture, dialogo.http);
  await clicar(dialogo.fixture, 'Incluir pessoa');
  const req = dialogo.http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/designacoes`);
  return { ...dialogo, req };
}

describe('Motivos de indisponibilidade na inclusão', () => {
  it('oculta o spinner do envio da tecnologia assistiva', async () => {
    const { fixture } = await enviando();
    const principal = botao(fixture, 'Incluir pessoa');
    expect(principal.querySelector('[role=status], [aria-label]')).toBeNull();
    expect(principal.querySelector('ui-spinner [aria-hidden="true"]')).not.toBeNull();
  });

  it('oculta o spinner da consulta da tecnologia assistiva', async () => {
    const { fixture, http } = await abrirDialogoDeInclusao();
    await pedirConsulta(fixture);
    http.expectOne(ROTA_DA_CONSULTA);
    const consultar = botao(fixture, 'Consultar conta');
    expect(consultar.querySelector('[role=status], [aria-label]')).toBeNull();
    expect(consultar.querySelector('ui-spinner [aria-hidden="true"]')).not.toBeNull();
  });

  it('impede cancelar durante o envio e explica o motivo', async () => {
    const { fixture } = await enviando();
    const cancelar = botao(fixture, 'Cancelar');
    expect(cancelar.disabled).toBe(false);
    expect(cancelar.getAttribute('aria-disabled')).toBe('true');
    expect(descricao(cancelar)).toContain('Aguarde a inclusão da pessoa na composição terminar.');
    expect(cancelar.getAttribute('aria-describedby')).toBe(
      elemento(fixture.nativeElement as HTMLElement, '[aria-label="Fechar"]').getAttribute(
        'aria-describedby',
      ),
    );
    cancelar.click();
    expect(fixture.componentInstance.aberto()).toBe(true);
  });

  it('permite cancelar fora do envio', async () => {
    const { fixture } = await abrirDialogoDeInclusao();
    const cancelar = botao(fixture, 'Cancelar');
    expect(cancelar.hasAttribute('aria-disabled')).toBe(false);
    expect(cancelar.hasAttribute('aria-describedby')).toBe(false);
    cancelar.click();
    expect(fixture.componentInstance.aberto()).toBe(false);
  });

  it('descreve o botão principal somente enquanto ocupado', async () => {
    const { fixture, http } = await abrirDialogoDeInclusao();
    const principal = botao(fixture, 'Incluir pessoa');
    expect(principal.hasAttribute('aria-describedby')).toBe(false);
    await preencherInclusao(fixture, http);
    await clicar(fixture, 'Incluir pessoa');
    http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/designacoes`);
    expect(descricao(principal)).toContain('Aguarde a inclusão da pessoa na composição terminar.');
    expect(principal.getAttribute('aria-describedby')).toBe(
      elemento(fixture.nativeElement as HTMLElement, '[aria-label="Fechar"]').getAttribute(
        'aria-describedby',
      ),
    );
  });

  it('nomeia e descreve o grupo durante o envio', async () => {
    const { fixture } = await enviando();
    const grupo = elemento<HTMLFieldSetElement>(fixture.nativeElement as HTMLElement, 'fieldset');
    expect(grupo.getAttribute('role')).not.toBe('none');
    expect(grupo.querySelector('legend')?.textContent).toBe('Dados da pessoa a incluir na banca');
    expect(descricao(grupo)).toContain('Aguarde a inclusão da pessoa na composição terminar.');
    expect(grupo.getAttribute('aria-describedby')).toBe(
      elemento(fixture.nativeElement as HTMLElement, '[aria-label="Fechar"]').getAttribute(
        'aria-describedby',
      ),
    );
  });

  it('explica a resposta incerta antes do grupo', async () => {
    const { fixture, req } = await enviando();
    recusar(req, 503);
    await assentar(fixture);
    const grupo = elemento<HTMLFieldSetElement>(fixture.nativeElement as HTMLElement, 'fieldset');
    const aviso = document.getElementById(grupo.getAttribute('aria-describedby') ?? '');
    expect(grupo.disabled).toBe(true);
    expect(descricao(grupo)).toContain(
      'Não houve resposta ao envio anterior. Use «Repetir envio».',
    );
    expect(aviso?.classList.contains('field__hint')).toBe(true);
    expect(
      (aviso?.compareDocumentPosition(grupo) ?? 0) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('permite cancelar ou repetir após resposta incerta', async () => {
    const { fixture, req } = await enviando();
    recusar(req, 503);
    await assentar(fixture);
    expect(botao(fixture, 'Cancelar').hasAttribute('aria-disabled')).toBe(false);
    expect(botao(fixture, 'Repetir envio').hasAttribute('aria-disabled')).toBe(false);
  });

  it('preserva o botão e leva o foco ao aviso após resposta incerta', async () => {
    const { fixture, req } = await enviando();
    const principal = botao(fixture, 'Incluir pessoa');
    principal.focus();
    expect(document.activeElement).toBe(principal);
    recusar(req, 503);
    await assentar(fixture);
    expect(botao(fixture, 'Repetir envio')).toBe(principal);
    const dialogo = elemento<HTMLDialogElement>(fixture.nativeElement as HTMLElement, 'dialog');
    const aviso = elemento<HTMLElement>(dialogo, '[data-recusa-geral]');
    expect(document.activeElement).toBe(aviso);
  });

  it('repete o pedido e descreve o envio em andamento', async () => {
    const { fixture, http, req } = await enviando();
    recusar(req, 503);
    await assentar(fixture);
    await clicar(fixture, 'Repetir envio');
    http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/designacoes`);
    const principal = botao(fixture, 'Incluir pessoa');
    expect(principal.getAttribute('aria-disabled')).toBe('true');
    expect(descricao(principal)).toContain('Aguarde a inclusão da pessoa na composição terminar.');
    expect(principal.getAttribute('aria-describedby')).toBe(
      elemento(fixture.nativeElement as HTMLElement, '[aria-label="Fechar"]').getAttribute(
        'aria-describedby',
      ),
    );
  });

  it('descreve a consulta em andamento', async () => {
    const { fixture, http } = await abrirDialogoDeInclusao();
    await pedirConsulta(fixture);
    http.expectOne(ROTA_DA_CONSULTA);
    const consultar = botao(fixture, 'Consultar conta');
    expect(consultar.getAttribute('aria-disabled')).toBe('true');
    expect(consultar.getAttribute('aria-describedby')).toMatch(/-consulta$/);
    expect(descricao(consultar)).toContain('Consultando a conta…');
  });

  it('preserva a identidade e o foco do botão durante o envio', async () => {
    const { fixture, http } = await abrirDialogoDeInclusao();
    await preencherInclusao(fixture, http);
    const principal = botao(fixture, 'Incluir pessoa');
    principal.focus();
    await clicar(fixture, 'Incluir pessoa');
    http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/designacoes`);
    expect(botao(fixture, 'Incluir pessoa')).toBe(principal);
    expect(document.activeElement).toBe(principal);
  });

  it('não repete ids com dois diálogos', async () => {
    await abrirDialogoDeInclusao();
    const outro = TestBed.createComponent(IncluirIntegranteDialogComponent);
    outro.componentRef.setInput('local', LOCAL_DA_FASE);
    outro.componentInstance.aberto.set(true);
    outro.detectChanges();
    await assentar(outro);
    const ids = Array.from(document.querySelectorAll('[id]'), (item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('impede o fechamento por Esc durante o envio', async () => {
    const { fixture } = await enviando();
    const dialog = elemento<HTMLDialogElement>(fixture.nativeElement as HTMLElement, 'dialog');
    dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
    await assentar(fixture);
    expect(fixture.componentInstance.aberto()).toBe(true);
  });
});
