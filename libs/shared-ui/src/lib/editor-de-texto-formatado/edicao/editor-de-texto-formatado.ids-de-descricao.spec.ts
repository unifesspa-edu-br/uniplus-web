import { TestBed } from '@angular/core/testing';
import { EditorDeTextoFormatadoComponent } from './editor-de-texto-formatado';

function montar() {
  const fixture = TestBed.createComponent(EditorDeTextoFormatadoComponent);
  fixture.componentRef.setInput('campoId', 'texto');
  fixture.componentRef.setInput('rotulo', 'Texto');
  fixture.componentRef.setInput('descritoPor', 'ajuda');
  fixture.detectChanges();
  const tela = fixture.nativeElement as HTMLElement;
  const campo = tela.querySelector('textarea');
  expect(campo).not.toBeNull();
  if (!campo) throw new Error('Campo ausente');
  return { fixture, tela, campo };
}

function provocarAviso(contexto: ReturnType<typeof montar>) {
  contexto.fixture.componentInstance.writeValue('a\nb');
  contexto.fixture.detectChanges();
  contexto.campo.setSelectionRange(0, 3);
  const botao = contexto.tela.querySelector<HTMLButtonElement>('[aria-label="Link"]');
  expect(botao).not.toBeNull();
  botao?.click();
  contexto.fixture.detectChanges();
}

describe('descrição do editor', () => {
  it('apresenta a ajuda antes da dica das listas', () => {
    const { campo } = montar();
    expect(campo.getAttribute('aria-describedby')).toBe('ajuda texto-dica-listas');
  });

  it('apresenta o aviso entre a ajuda e a dica das listas', () => {
    const contexto = montar();
    provocarAviso(contexto);
    expect(contexto.campo.getAttribute('aria-describedby')).toBe(
      'ajuda texto-aviso-acao texto-dica-listas',
    );
  });

  it('apresenta ajuda, aviso, dica e contador nessa ordem', () => {
    const contexto = montar();
    contexto.fixture.componentRef.setInput('limiteDeCaracteres', 100);
    provocarAviso(contexto);
    expect(contexto.campo.getAttribute('aria-describedby')).toBe(
      'ajuda texto-aviso-acao texto-dica-listas texto-contador',
    );
  });

  it('não inclui o aviso da ação quando o diálogo de link está aberto', () => {
    const { fixture, tela, campo } = montar();
    fixture.componentInstance.writeValue('texto');
    fixture.detectChanges();
    campo.setSelectionRange(0, 5);
    const link = tela.querySelector<HTMLButtonElement>('[aria-label="Link"]');
    expect(link).not.toBeNull();
    link?.click();
    fixture.detectChanges();
    const endereco = tela.querySelector<HTMLInputElement>('#texto-endereco-link');
    expect(endereco).not.toBeNull();
    if (!endereco) throw new Error('Endereço ausente');
    endereco.value = 'https://example.org';
    endereco.dispatchEvent(new Event('input'));
    fixture.componentInstance.writeValue('outro texto');
    const inserir = [...tela.querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === 'Inserir link',
    );
    expect(inserir).not.toBeUndefined();
    inserir?.click();
    fixture.detectChanges();
    expect(tela.querySelector('#texto-aviso-link')).not.toBeNull();
    expect(campo.getAttribute('aria-describedby')).toBe('ajuda texto-dica-listas');
  });
  it('retira o id vazio e acrescenta o contador quando existe limite', () => {
    const fixture = TestBed.createComponent(EditorDeTextoFormatadoComponent);
    fixture.componentRef.setInput('campoId', 'texto');
    fixture.componentRef.setInput('rotulo', 'Texto');
    fixture.componentRef.setInput('descritoPor', '');
    fixture.detectChanges();
    const campo = (fixture.nativeElement as HTMLElement).querySelector('textarea');
    expect(campo).not.toBeNull();
    expect(campo?.getAttribute('aria-describedby')).toBe('texto-dica-listas');
    fixture.componentRef.setInput('limiteDeCaracteres', 100);
    fixture.detectChanges();
    expect(campo?.getAttribute('aria-describedby')).toBe('texto-dica-listas texto-contador');
  });
});
