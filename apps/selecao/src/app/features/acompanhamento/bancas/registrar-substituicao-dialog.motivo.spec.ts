import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { PRESIDENCIA, VICE, composicao, designacao, ROTA_DA_BANCA_DA_FASE } from './bancas.testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { type ComponentFixture } from '@angular/core/testing';
import {
  assentar,
  clicar,
  recusar,
  LOCAL_DA_FASE,
  escolher,
  escrever,
  provedoresDosDialogos,
} from './dialogos.testing';
import { RegistrarSubstituicaoDialogComponent } from './registrar-substituicao-dialog.component';
type DialogoDeSubstituicao = ComponentFixture<RegistrarSubstituicaoDialogComponent>;
const COMPOSICAO = composicao([
  designacao({ designacaoId: 'a', nome: 'Betina Teste', ...PRESIDENCIA }),
  designacao({ designacaoId: 'b', nome: 'Caio Teste', ...VICE }),
]);
async function criar() {
  const fixture = TestBed.createComponent(RegistrarSubstituicaoDialogComponent);
  fixture.componentRef.setInput('local', LOCAL_DA_FASE);
  fixture.componentRef.setInput('analiseId', 'a1');
  fixture.componentRef.setInput('composicao', COMPOSICAO);
  fixture.componentInstance.aberto.set(true);
  fixture.detectChanges();
  await assentar(fixture);
  return fixture;
}
async function abrirDialogoDeSubstituicao() {
  TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
  const http = TestBed.inject(HttpTestingController);
  return { fixture: await criar(), http };
}
async function preencherSubstituicao(fixture: DialogoDeSubstituicao, _http: HttpTestingController) {
  await escolher(fixture, 'Quem será substituído', 'a');
  await escolher(fixture, 'Quem substitui', 'b');
  await escrever(fixture, 'Início da substituição', '2027-03-01T08:00');
  await escrever(fixture, 'Fim da substituição', '2027-03-15T18:00');
  await escrever(fixture, 'Motivo', 'Licença');
}

function botao(fixture: DialogoDeSubstituicao, texto: string): HTMLButtonElement {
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
  const dialogo = await abrirDialogoDeSubstituicao();
  await preencherSubstituicao(dialogo.fixture, dialogo.http);
  await clicar(dialogo.fixture, 'Registrar substituição');
  const req = dialogo.http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/substituicoes`);
  return { ...dialogo, req };
}

describe('Motivos de indisponibilidade na substituição', () => {
  it('oculta o spinner do envio da tecnologia assistiva', async () => {
    const { fixture } = await enviando();
    const principal = botao(fixture, 'Registrar substituição');
    expect(principal.textContent).not.toContain('Carregando');
    expect(principal.querySelector('[role=status], [aria-label]')).toBeNull();
    expect(principal.querySelector('ui-spinner [aria-hidden="true"]')).not.toBeNull();
  });

  it('impede cancelar durante o envio e explica o motivo', async () => {
    const { fixture } = await enviando();
    const cancelar = botao(fixture, 'Cancelar');
    expect(cancelar.disabled).toBe(false);
    expect(cancelar.getAttribute('aria-disabled')).toBe('true');
    expect(cancelar.getAttribute('aria-describedby')).toBe(
      elemento(fixture.nativeElement, '[aria-label=Fechar]').getAttribute('aria-describedby'),
    );
    expect(descricao(cancelar)).toContain('Aguarde o registro da substituição terminar.');
    cancelar.click();
    expect(fixture.componentInstance.aberto()).toBe(true);
  });

  it('permite cancelar fora do envio', async () => {
    const { fixture } = await abrirDialogoDeSubstituicao();
    const cancelar = botao(fixture, 'Cancelar');
    expect(cancelar.hasAttribute('aria-disabled')).toBe(false);
    expect(cancelar.hasAttribute('aria-describedby')).toBe(false);
    cancelar.click();
    expect(fixture.componentInstance.aberto()).toBe(false);
  });

  it('descreve o botão principal somente enquanto ocupado', async () => {
    const { fixture, http } = await abrirDialogoDeSubstituicao();
    const principal = botao(fixture, 'Registrar substituição');
    expect(principal.hasAttribute('aria-describedby')).toBe(false);
    await preencherSubstituicao(fixture, http);
    await clicar(fixture, 'Registrar substituição');
    http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/substituicoes`);
    expect(principal.getAttribute('aria-describedby')).toBe(
      elemento(fixture.nativeElement, '[aria-label=Fechar]').getAttribute('aria-describedby'),
    );
    expect(descricao(principal)).toContain('Aguarde o registro da substituição terminar.');
  });

  it('nomeia e descreve o grupo durante o envio', async () => {
    const { fixture } = await enviando();
    const grupo = elemento<HTMLFieldSetElement>(fixture.nativeElement as HTMLElement, 'fieldset');
    expect(grupo.getAttribute('role')).not.toBe('none');
    expect(grupo.querySelector('legend')?.textContent).toBe('Dados da substituição');
    expect(grupo.getAttribute('aria-describedby')).toBe(
      elemento(fixture.nativeElement, '[aria-label=Fechar]').getAttribute('aria-describedby'),
    );
    expect(descricao(grupo)).toContain('Aguarde o registro da substituição terminar.');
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
    botao(fixture, 'Cancelar').click();
    expect(fixture.componentInstance.aberto()).toBe(false);
  });

  it('preserva o botão e leva o foco ao aviso após resposta incerta', async () => {
    const { fixture, req } = await enviando();
    const principal = botao(fixture, 'Registrar substituição');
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
    http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/substituicoes`);
    const principal = botao(fixture, 'Registrar substituição');
    expect(principal.getAttribute('aria-disabled')).toBe('true');
    expect(principal.getAttribute('aria-describedby')).toBe(
      elemento(fixture.nativeElement, '[aria-label=Fechar]').getAttribute('aria-describedby'),
    );
    expect(descricao(principal)).toContain('Aguarde o registro da substituição terminar.');
  });

  it('preserva a identidade e o foco do botão durante o envio', async () => {
    const { fixture, http } = await abrirDialogoDeSubstituicao();
    await preencherSubstituicao(fixture, http);
    const principal = botao(fixture, 'Registrar substituição');
    principal.focus();
    await clicar(fixture, 'Registrar substituição');
    http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/substituicoes`);
    expect(botao(fixture, 'Registrar substituição')).toBe(principal);
    expect(document.activeElement).toBe(principal);
  });

  it('não repete ids com dois diálogos', async () => {
    await abrirDialogoDeSubstituicao();
    const outro = TestBed.createComponent(RegistrarSubstituicaoDialogComponent);
    outro.componentRef.setInput('local', LOCAL_DA_FASE);
    outro.componentRef.setInput('analiseId', 'a1');
    outro.componentRef.setInput('composicao', COMPOSICAO);
    outro.componentInstance.aberto.set(true);
    outro.detectChanges();
    await assentar(outro);
    const ids = Array.from(document.querySelectorAll('[id]'), (item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
