import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { esperarBotaoDoRodapeEmOperacao, esperarOperacaoEmCurso } from '@uniplus/shared-testing';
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

const ROTA = `${ROTA_DA_BANCA_DA_FASE}/designacoes/a/revogacao`;
const FRASE = 'Aguarde a revogação da designação terminar.';

function exigir<T>(valor: T | null): T {
  if (valor === null) throw new Error('Elemento ausente');
  return valor;
}

async function montar() {
  TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(RevogarDesignacaoDialogComponent);
  fixture.componentRef.setInput('local', LOCAL_DA_FASE);
  fixture.componentInstance.designacao.set(designacao({ designacaoId: 'a' }));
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
  for (const item of [fechar, botao(raiz, 'Cancelar'), botao(raiz, 'Revogar designação')]) {
    expect(item.hasAttribute('aria-disabled')).toBe(false);
    expect(item.hasAttribute('aria-describedby')).toBe(false);
  }
  expect(raiz.querySelector('ui-dialog p[aria-live]')?.textContent).toBe('');
}

describe('Operação na revogação', () => {
  it('anuncia a operação nos controles', async () => {
    const { fixture, http, raiz } = await montar();
    await clicar(fixture, 'Revogar designação');
    http.expectOne(ROTA);
    esperarOperacaoEmCurso(raiz, FRASE);
    const fechar = exigir(raiz.querySelector<HTMLButtonElement>('[aria-label="Fechar"]'));
    for (const nome of ['Cancelar', 'Revogar designação']) {
      const item = botao(raiz, nome);
      esperarBotaoDoRodapeEmOperacao(item);
      expect(item.getAttribute('aria-describedby')).toBe(fechar.getAttribute('aria-describedby'));
    }
    expect(botao(raiz, 'Revogar designação').getAttribute('aria-busy')).toBe('true');
    expect(raiz.textContent?.split(FRASE)).toHaveLength(2);
    expect(raiz.textContent).not.toContain('Revogando a designação…');
  });

  it('impede fechar e repetir durante o envio', async () => {
    const { fixture, http, raiz } = await montar();
    await clicar(fixture, 'Revogar designação');
    http.expectOne(ROTA);
    const evento = new Event('cancel', { cancelable: true });
    exigir(raiz.querySelector('dialog')).dispatchEvent(evento);
    expect(evento.defaultPrevented).toBe(true);
    exigir(raiz.querySelector<HTMLButtonElement>('[aria-label="Fechar"]')).click();
    await clicar(fixture, 'Cancelar');
    await clicar(fixture, 'Revogar designação');
    expect(fixture.componentInstance.designacao()).not.toBeNull();
    http.expectNone(ROTA);
  });

  it('deixa os controles livres sem envio', async () => {
    const { raiz } = await montar();
    esperarLivre(raiz);
  });

  it('remove o anúncio após recusa', async () => {
    const { fixture, http, raiz } = await montar();
    await clicar(fixture, 'Revogar designação');
    recusar(http.expectOne(ROTA), 409, ['uniplus.selecao.banca.designacao_ja_revogada']);
    await assentar(fixture);
    esperarLivre(raiz);
    expect(raiz.textContent).not.toContain(FRASE);
  });
});
