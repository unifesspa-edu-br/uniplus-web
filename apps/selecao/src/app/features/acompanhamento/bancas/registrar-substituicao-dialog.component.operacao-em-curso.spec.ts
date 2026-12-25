import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { esperarBotaoDoRodapeEmOperacao, esperarOperacaoEmCurso } from '@uniplus/shared-testing';
import { describe, expect, it } from 'vitest';
import { PRESIDENCIA, VICE, composicao, designacao, ROTA_DA_BANCA_DA_FASE } from './bancas.testing';
import {
  LOCAL_DA_FASE,
  assentar,
  clicar,
  escrever,
  escolher,
  provedoresDosDialogos,
  recusar,
} from './dialogos.testing';
import { RegistrarSubstituicaoDialogComponent } from './registrar-substituicao-dialog.component';

const ROTA = `${ROTA_DA_BANCA_DA_FASE}/substituicoes`;
const FRASE = 'Aguarde o registro da substituição terminar.';

function exigir<T>(valor: T | null): T {
  if (valor === null) throw new Error('Elemento ausente');
  return valor;
}

async function montar() {
  TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(RegistrarSubstituicaoDialogComponent);
  fixture.componentRef.setInput('local', LOCAL_DA_FASE);
  fixture.componentRef.setInput('analiseId', 'a1');
  fixture.componentRef.setInput(
    'composicao',
    composicao([
      designacao({ designacaoId: 'a', nome: 'Betina Teste', ...PRESIDENCIA }),
      designacao({ designacaoId: 'b', nome: 'Caio Teste', ...VICE }),
    ]),
  );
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

async function preencher(fixture: Awaited<ReturnType<typeof montar>>['fixture']): Promise<void> {
  await escolher(fixture, 'Quem será substituído', 'a');
  await escolher(fixture, 'Quem substitui', 'b');
  await escrever(fixture, 'Início da substituição', '2027-03-01T08:00');
  await escrever(fixture, 'Fim da substituição', '2027-03-15T18:00');
  await escrever(fixture, 'Motivo', 'Licença');
}

function esperarLivre(raiz: HTMLElement): void {
  const fechar = exigir(raiz.querySelector<HTMLButtonElement>('[aria-label="Fechar"]'));
  for (const item of [fechar, botao(raiz, 'Cancelar'), botao(raiz, 'Registrar substituição')]) {
    expect(item.hasAttribute('aria-disabled')).toBe(false);
    expect(item.hasAttribute('aria-describedby')).toBe(false);
  }
  expect(raiz.querySelector('ui-dialog p[aria-live]')?.textContent).toBe('');
}

describe('Operação na substituição', () => {
  it('anuncia a operação nos controles', async () => {
    const { fixture, http, raiz } = await montar();
    await preencher(fixture);
    await clicar(fixture, 'Registrar substituição');
    http.expectOne(ROTA);
    esperarOperacaoEmCurso(raiz, FRASE);
    const fechar = exigir(raiz.querySelector<HTMLButtonElement>('[aria-label="Fechar"]'));
    for (const nome of ['Cancelar', 'Registrar substituição']) {
      const item = botao(raiz, nome);
      esperarBotaoDoRodapeEmOperacao(item);
      expect(item.getAttribute('aria-describedby')).toBe(fechar.getAttribute('aria-describedby'));
    }
    expect(botao(raiz, 'Registrar substituição').getAttribute('aria-busy')).toBe('true');
    expect(exigir(raiz.querySelector('fieldset')).getAttribute('aria-describedby')).toBe(
      fechar.getAttribute('aria-describedby'),
    );
    expect(raiz.textContent?.split(FRASE)).toHaveLength(2);
    expect(raiz.textContent).not.toContain('Registrando a substituição…');
  });

  it('impede fechar e repetir durante o envio', async () => {
    const { fixture, http, raiz } = await montar();
    await preencher(fixture);
    await clicar(fixture, 'Registrar substituição');
    http.expectOne(ROTA);
    const evento = new Event('cancel', { cancelable: true });
    exigir(raiz.querySelector('dialog')).dispatchEvent(evento);
    expect(evento.defaultPrevented).toBe(true);
    exigir(raiz.querySelector<HTMLButtonElement>('[aria-label="Fechar"]')).click();
    await clicar(fixture, 'Cancelar');
    await clicar(fixture, 'Registrar substituição');
    expect(fixture.componentInstance.aberto()).toBe(true);
    http.expectNone(ROTA);
  });

  it('deixa os controles livres sem envio', async () => {
    const { raiz } = await montar();
    esperarLivre(raiz);
  });

  it('remove o anúncio após recusa', async () => {
    const { fixture, http, raiz } = await montar();
    await preencher(fixture);
    await clicar(fixture, 'Registrar substituição');
    recusar(http.expectOne(ROTA), 409, ['uniplus.selecao.banca.designacao_ja_revogada']);
    await assentar(fixture);
    esperarLivre(raiz);
    expect(raiz.textContent).not.toContain(FRASE);
  });
});
