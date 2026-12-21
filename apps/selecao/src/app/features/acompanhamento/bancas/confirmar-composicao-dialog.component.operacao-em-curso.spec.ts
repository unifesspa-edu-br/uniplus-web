import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { esperarBotaoDoRodapeEmOperacao, esperarOperacaoEmCurso } from '@uniplus/shared-testing';
import { describe, expect, it } from 'vitest';
import { ROTA_DA_BANCA_DA_FASE } from './bancas.testing';
import {
  LOCAL_DA_FASE,
  assentar,
  clicar,
  escrever,
  provedoresDosDialogos,
  recusar,
} from './dialogos.testing';
import { ConfirmarComposicaoDialogComponent } from './confirmar-composicao-dialog.component';

const ROTA = `${ROTA_DA_BANCA_DA_FASE}/designacoes/confirmacao`;
const FRASE = 'Aguarde a confirmação da composição terminar.';

function exigir<T>(valor: T | null): T {
  if (valor === null) throw new Error('Elemento ausente');
  return valor;
}

async function montar() {
  TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(ConfirmarComposicaoDialogComponent);
  fixture.componentRef.setInput('local', LOCAL_DA_FASE);
  fixture.componentRef.setInput('emMontagem', 2);
  fixture.componentInstance.aberto.set(true);
  fixture.detectChanges();
  await assentar(fixture);
  return { fixture, http, raiz: fixture.nativeElement as HTMLElement };
}

function botao(raiz: HTMLElement, nome: string): HTMLButtonElement {
  const encontrado = Array.from(raiz.querySelectorAll('button')).find((item) =>
    item.textContent?.trim().startsWith(nome),
  );
  if (!encontrado) throw new Error(`Botão ausente: ${nome}`);
  return encontrado;
}

function esperarLivre(raiz: HTMLElement): void {
  const fechar = exigir(raiz.querySelector<HTMLButtonElement>('[aria-label="Fechar"]'));
  for (const item of [fechar, botao(raiz, 'Cancelar'), botao(raiz, 'Confirmar composição')]) {
    expect(item.hasAttribute('aria-disabled')).toBe(false);
    expect(item.hasAttribute('aria-describedby')).toBe(false);
  }
  expect(raiz.querySelector('ui-dialog p[aria-live]')?.textContent).toBe('');
}

describe('Operação na confirmação', () => {
  it('anuncia a operação nos controles', async () => {
    const { fixture, http, raiz } = await montar();
    await escrever(fixture, 'Número da portaria', 'Portaria 12/2027');
    await clicar(fixture, 'Confirmar composição');
    http.expectOne(ROTA);
    esperarOperacaoEmCurso(raiz, FRASE);
    const fechar = exigir(raiz.querySelector<HTMLButtonElement>('[aria-label="Fechar"]'));
    for (const nome of ['Cancelar', 'Confirmar composição']) {
      const item = botao(raiz, nome);
      esperarBotaoDoRodapeEmOperacao(item);
      expect(item.getAttribute('aria-describedby')).toBe(fechar.getAttribute('aria-describedby'));
    }
    expect(botao(raiz, 'Confirmar composição').getAttribute('aria-busy')).toBe('true');
    expect(exigir(raiz.querySelector('fieldset')).getAttribute('aria-describedby')).toBe(
      fechar.getAttribute('aria-describedby'),
    );
    expect(raiz.textContent?.split(FRASE)).toHaveLength(2);
    expect(raiz.textContent).not.toContain('Confirmando a composição…');
  });

  it('impede fechar e repetir durante o envio', async () => {
    const { fixture, http, raiz } = await montar();
    await escrever(fixture, 'Número da portaria', 'Portaria 12/2027');
    await clicar(fixture, 'Confirmar composição');
    http.expectOne(ROTA);
    const evento = new Event('cancel', { cancelable: true });
    exigir(raiz.querySelector('dialog')).dispatchEvent(evento);
    expect(evento.defaultPrevented).toBe(true);
    exigir(raiz.querySelector<HTMLButtonElement>('[aria-label="Fechar"]')).click();
    await clicar(fixture, 'Cancelar');
    await clicar(fixture, 'Confirmar composição');
    expect(fixture.componentInstance.aberto()).toBe(true);
    http.expectNone(ROTA);
  });

  it('deixa os controles livres sem envio', async () => {
    const { raiz } = await montar();
    esperarLivre(raiz);
  });

  it('remove o anúncio após recusa', async () => {
    const { fixture, http, raiz } = await montar();
    await escrever(fixture, 'Número da portaria', 'Portaria 12/2027');
    await clicar(fixture, 'Confirmar composição');
    recusar(http.expectOne(ROTA), 409, ['uniplus.selecao.banca.designacao_ja_revogada']);
    await assentar(fixture);
    esperarLivre(raiz);
    expect(raiz.textContent).not.toContain(FRASE);
  });
});
