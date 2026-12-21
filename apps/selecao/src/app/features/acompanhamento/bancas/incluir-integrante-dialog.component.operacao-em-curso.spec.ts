import { esperarBotaoDoRodapeEmOperacao, esperarOperacaoEmCurso } from '@uniplus/shared-testing';
import { describe, expect, it } from 'vitest';
import { ROTA_DA_BANCA_DA_FASE } from './bancas.testing';
import { assentar, clicar, recusar } from './dialogos.testing';
import {
  abrirDialogoDeInclusao,
  pedirConsulta,
  preencherInclusao,
  ROTA_DA_CONSULTA,
} from './incluir-integrante-dialog.testing';

const ROTA = `${ROTA_DA_BANCA_DA_FASE}/designacoes`;
const FRASE = 'Aguarde a inclusão da pessoa na composição terminar.';

function elemento<T extends Element>(raiz: ParentNode, seletor: string): T {
  const item = raiz.querySelector<T>(seletor);
  if (!item) throw new Error(`Elemento ausente: ${seletor}`);
  return item;
}

function botao(raiz: HTMLElement, nome: string): HTMLButtonElement {
  const item = Array.from(raiz.querySelectorAll('button')).find((b) =>
    b.textContent?.includes(nome),
  );
  if (!item) throw new Error(`Botão ausente: ${nome}`);
  return item;
}

async function enviando() {
  const dialogo = await abrirDialogoDeInclusao();
  await preencherInclusao(dialogo.fixture, dialogo.http);
  await clicar(dialogo.fixture, 'Incluir pessoa');
  const req = dialogo.http.expectOne(ROTA);
  return { ...dialogo, req, raiz: dialogo.fixture.nativeElement as HTMLElement };
}

function esperarLivre(raiz: HTMLElement): void {
  const fechar = elemento<HTMLButtonElement>(raiz, '[aria-label="Fechar"]');
  for (const item of [fechar, botao(raiz, 'Cancelar'), botao(raiz, 'Incluir pessoa')]) {
    expect(item.hasAttribute('aria-disabled')).toBe(false);
    expect(item.hasAttribute('aria-describedby')).toBe(false);
  }
  expect(raiz.querySelector('ui-dialog p[aria-live]')?.textContent).toBe('');
}

function esperarRodape(raiz: HTMLElement, fechar: HTMLButtonElement): void {
  for (const nome of ['Cancelar', 'Incluir pessoa']) {
    const item = botao(raiz, nome);
    esperarBotaoDoRodapeEmOperacao(item);
    expect(item.getAttribute('aria-describedby')).toBe(fechar.getAttribute('aria-describedby'));
  }
}

function esperarConsulta(raiz: HTMLElement): void {
  const id = botao(raiz, 'Consultar conta').getAttribute('aria-describedby');
  expect(id).toMatch(/-consulta$/);
  expect(botao(raiz, 'Incluir pessoa').getAttribute('aria-describedby')).toBe(id);
  expect(document.getElementById(id ?? '')?.textContent).toContain('Consultando a conta…');
}

describe('Operação na inclusão', () => {
  it('anuncia a operação nos controles', async () => {
    const { raiz } = await enviando();
    esperarOperacaoEmCurso(raiz, FRASE);
    const fechar = elemento<HTMLButtonElement>(raiz, '[aria-label="Fechar"]');
    esperarRodape(raiz, fechar);
    expect(botao(raiz, 'Incluir pessoa').getAttribute('aria-busy')).toBe('true');
    expect(elemento(raiz, 'fieldset').getAttribute('aria-describedby')).toBe(
      fechar.getAttribute('aria-describedby'),
    );
    expect(raiz.textContent?.split(FRASE)).toHaveLength(2);
    expect(raiz.textContent).not.toContain('Incluindo a pessoa…');
  });

  it('impede fechar e repetir durante o envio', async () => {
    const { fixture, http, raiz } = await enviando();
    const evento = new Event('cancel', { cancelable: true });
    elemento(raiz, 'dialog').dispatchEvent(evento);
    expect(evento.defaultPrevented).toBe(true);
    elemento<HTMLButtonElement>(raiz, '[aria-label="Fechar"]').click();
    await clicar(fixture, 'Cancelar');
    await clicar(fixture, 'Incluir pessoa');
    expect(fixture.componentInstance.aberto()).toBe(true);
    http.expectNone(ROTA);
  });

  it('deixa os controles livres sem envio', async () => {
    const { fixture } = await abrirDialogoDeInclusao();
    esperarLivre(fixture.nativeElement as HTMLElement);
  });

  it('permite fechar durante a consulta e descreve os botões', async () => {
    const { fixture, http } = await abrirDialogoDeInclusao();
    await pedirConsulta(fixture);
    http.expectOne(ROTA_DA_CONSULTA);
    const raiz = fixture.nativeElement as HTMLElement;
    const fechar = elemento<HTMLButtonElement>(raiz, '[aria-label="Fechar"]');
    expect(fechar.hasAttribute('aria-disabled')).toBe(false);
    expect(fechar.hasAttribute('aria-describedby')).toBe(false);
    expect(raiz.querySelector('ui-dialog p[aria-live]')?.textContent).toBe('');
    esperarConsulta(raiz);
    fechar.click();
    expect(fixture.componentInstance.aberto()).toBe(false);
  });

  it('remove o anúncio após recusa', async () => {
    const { fixture, req, raiz } = await enviando();
    recusar(req, 409, ['uniplus.selecao.banca.designacao_ja_revogada']);
    await assentar(fixture);
    esperarLivre(raiz);
    expect(raiz.textContent).not.toContain(FRASE);
  });
});
