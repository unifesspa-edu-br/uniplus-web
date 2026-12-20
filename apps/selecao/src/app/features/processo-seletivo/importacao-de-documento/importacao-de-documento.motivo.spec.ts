import { describe, expect, it, vi } from 'vitest';
import { escolher, concluirResposta, montar } from './importacao-de-documento.testing';

vi.mock('./leitura-do-documento-escolhido', () => ({ lerDocumentoEscolhido: vi.fn() }));

const endereco = 'http://localhost/api/selecao/rascunhos-de-processos-seletivos';
type Tela = ReturnType<typeof montar>;
async function iniciarEnvio() {
  const tela = montar(true);
  escolher(tela.fixture);
  await concluirResposta(tela.fixture);
  return { ...tela, pedido: tela.http.expectOne(endereco) };
}
async function ficarSemResposta() {
  const tela = await iniciarEnvio();
  tela.pedido.error(new ProgressEvent('error'));
  await concluirResposta(tela.fixture);
  expect(tela.fixture.nativeElement.textContent).toContain('Tentar de novo');
  return tela;
}
function botaoDe(tela: Tela) {
  return tela.fixture.nativeElement.querySelector('button') as HTMLButtonElement;
}
function descricaoDe(botao: HTMLButtonElement) {
  return document.getElementById(botao.getAttribute('aria-describedby') ?? '')?.textContent?.trim();
}
function verificarClique(tela: Tela) {
  const entrada = tela.fixture.nativeElement.querySelector('input') as HTMLInputElement;
  const clique = vi.spyOn(entrada, 'click');
  botaoDe(tela).click();
  expect(clique).not.toHaveBeenCalled();
  escolher(tela.fixture);
  tela.http.expectNone(endereco);
}
function conferirIdentificadores() {
  const ids = Array.from(document.querySelectorAll('[id]'), (elemento) => elemento.id);
  expect(ids.length).toBeGreaterThanOrEqual(1);
  expect(new Set(ids).size).toBe(ids.length);
}
describe('motivo da importação', () => {
  it('aponta o motivo e mantém o botão disponível ao foco durante o envio', async () => {
    const tela = await iniciarEnvio();
    const botao = botaoDe(tela);
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(botao.disabled).toBe(false);
    expect(descricaoDe(botao)).toBe('Aguarde o envio do documento terminar.');
    tela.fixture.nativeElement.remove();
  });
  it('recusa outra escolha durante o envio', async () => {
    const tela = await iniciarEnvio();
    verificarClique(tela);
    tela.fixture.nativeElement.remove();
  });
  it('remove a frase ao terminar o envio', async () => {
    const tela = await iniciarEnvio();
    tela.pedido.flush(
      { id: 'exemplo', revisao: 1, diagnosticos: [] },
      { status: 201, statusText: 'Criado' },
    );
    await concluirResposta(tela.fixture);
    expect(botaoDe(tela).getAttribute('aria-describedby')).toBeNull();
    expect(tela.fixture.nativeElement.textContent).not.toContain(
      'Aguarde o envio do documento terminar.',
    );
    tela.fixture.nativeElement.remove();
  });
  it('aponta o aviso e mantém o botão disponível ao foco sem resposta', async () => {
    const tela = await ficarSemResposta();
    const botao = botaoDe(tela);
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(botao.disabled).toBe(false);
    expect(descricaoDe(botao)).toContain('Não foi possível saber se o processo foi importado.');
    tela.fixture.nativeElement.remove();
  });
  it('recusa outra escolha sem resposta', async () => {
    const tela = await ficarSemResposta();
    verificarClique(tela);
    tela.fixture.nativeElement.remove();
  });
  it('preserva o foco após o envio sem resposta', async () => {
    const tela = montar(true);
    botaoDe(tela).focus();
    escolher(tela.fixture);
    await tela.fixture.whenStable();
    tela.http.expectOne(endereco).error(new ProgressEvent('error'));
    await concluirResposta(tela.fixture);
    expect(document.activeElement).not.toBe(document.body);
    tela.fixture.nativeElement.remove();
  });
  it('leva o foco ao resultado após uma nova tentativa sem resposta', async () => {
    const tela = await ficarSemResposta();
    const tentar = tela.fixture.nativeElement.querySelector('ui-alert button') as HTMLButtonElement;
    tentar.focus();
    tentar.click();
    tela.fixture.detectChanges();
    tela.http.expectOne(endereco).error(new ProgressEvent('error'));
    await concluirResposta(tela.fixture);
    expect(tela.fixture.nativeElement.textContent).toContain('Tentar de novo');
    expect(document.activeElement).toBe(tela.fixture.nativeElement.querySelector('h2'));
    tela.fixture.nativeElement.remove();
  });
  it('usa identificadores únicos durante o envio e após a falta de resposta', async () => {
    const tela = await iniciarEnvio();
    conferirIdentificadores();
    tela.pedido.error(new ProgressEvent('error'));
    await concluirResposta(tela.fixture);
    expect(tela.fixture.nativeElement.textContent).toContain('Tentar de novo');
    conferirIdentificadores();
    tela.fixture.nativeElement.remove();
  });
});
