import { resolve } from 'node:path';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { declaracoesDaRegra, lerFolhaDeEstilo } from '@uniplus/shared-testing';
import { AppShellComponent } from './app-shell';

async function montarComPendencias(pendencias?: number) {
  await TestBed.configureTestingModule({
    imports: [AppShellComponent],
    providers: [provideRouter([])],
  }).compileComponents();
  const fixture = TestBed.createComponent(AppShellComponent);
  fixture.componentRef.setInput('appName', 'Uni+');
  fixture.componentRef.setInput('navGroups', [
    { label: 'Acesso', items: [{ label: 'Providências', routerLink: '/filas', pendencias }] },
  ]);
  fixture.detectChanges();
  return { fixture, host: fixture.nativeElement as HTMLElement };
}

/** O nome que o leitor de tela anuncia: o texto do link sem o que está escondido dele. */
function nomeAcessivel(link: Element | null): string {
  const copia = link?.cloneNode(true) as Element;
  copia.querySelectorAll('[aria-hidden="true"]').forEach((elemento) => elemento.remove());
  return copia.textContent?.trim() ?? '';
}

describe('AppShellComponent — pendências no menu', () => {
  it.each([
    [1, 'Providências 1 pendência'],
    [3, 'Providências 3 pendências'],
  ])('mostra o total %i e o anuncia por extenso', async (total, nome) => {
    const { host } = await montarComPendencias(total);
    const link = host.querySelector('.sidebar a');

    const numero = link?.querySelector('.count-badge');
    expect(numero?.textContent?.trim()).toBe(String(total));
    expect(numero?.getAttribute('aria-hidden')).toBe('true');
    expect(nomeAcessivel(link)).toBe(nome);
    expect(link?.getAttribute('href')).toBe('/filas');
  });

  it.each([
    ['zero', 0],
    ['ausente', undefined],
  ])('não mostra total %s', async (_caso, total) => {
    const { host } = await montarComPendencias(total);
    const link = host.querySelector('.sidebar a');

    expect(link?.querySelector('.count-badge')).toBeNull();
    expect(nomeAcessivel(link)).toBe('Providências');
  });

  it('mostra o mesmo total na gaveta do menu', async () => {
    const { fixture, host } = await montarComPendencias(3);

    host.querySelector<HTMLButtonElement>('.sidebar-toggle--compacto')?.click();
    fixture.detectChanges();

    expect(nomeAcessivel(host.querySelector('.uni-drawer__nav a'))).toBe(
      'Providências 3 pendências',
    );
  });

  it('contém o texto só para leitor de tela dentro do link', () => {
    const folha = lerFolhaDeEstilo(resolve(__dirname, '../../../styles/components.css'));

    for (const seletor of ['.sidebar a', '.uni-drawer__nav a']) {
      expect(declaracoesDaRegra(folha, seletor).get('position'), seletor).toBe('relative');
    }
  });
});
