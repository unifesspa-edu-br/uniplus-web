import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { CONFIGURACAO_BASE_PATH } from '@uniplus/shared-data/configuracao';
import { describe, expect, it } from 'vitest';
import { ModalidadePage } from './modalidade.page';
import { abrirModalidade } from './modalidade.page.testing';
import { AC, BASE } from './modalidades-de-teste.testing';

async function abrirTela(podeManter: boolean) {
  TestBed.configureTestingModule({
    imports: [ModalidadePage],
    providers: [
      provideHttpClient(withInterceptors([apiResultInterceptor])),
      provideHttpClientTesting(),
      provideRouter([]),
      { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
      { provide: PermissoesService, useValue: { tem: () => podeManter } },
      {
        provide: ActivatedRoute,
        useValue: { snapshot: { paramMap: convertToParamMap({ id: AC.id }) } },
      },
    ],
  });
  return (await abrirModalidade()).nativeElement as HTMLElement;
}

function descreverQuadro(quadro: Element) {
  const titulo = quadro.querySelector(':scope > .panel-head > h2.panel-head__title');
  return {
    titulo: titulo?.textContent?.trim(),
    rotuladoPeloTitulo: quadro.getAttribute('aria-labelledby') === titulo?.id,
    partes: Array.from(quadro.children, (parte) => parte.classList[0]),
  };
}

const QUADROS = ['Identificação', 'Vagas', 'Remanejamento', 'Quem concorre', 'Enquadramento'].map(
  (titulo) => ({ titulo, rotuladoPeloTitulo: true, partes: ['panel-head', 'panel-body'] }),
);

describe('Quadros da tela da modalidade', () => {
  it.each([
    ['na consulta', false],
    ['na edição', true],
  ])('põe título no cabeçalho e conteúdo no corpo de cada quadro %s', async (_modo, podeManter) => {
    const raiz = await abrirTela(podeManter);
    expect(Array.from(raiz.querySelectorAll('section.panel'), descreverQuadro)).toEqual(QUADROS);
  });

  it('mantém o formulário e o botão Salvar no corpo do quadro Identificação', async () => {
    const raiz = await abrirTela(true);
    const corpo = raiz.querySelector('[aria-labelledby$="identificacao"] > .panel-body');
    expect(corpo?.querySelector('form #cfg-mod-nome')).toBeTruthy();
    expect(corpo?.querySelector('form button[type="submit"]')).toBeTruthy();
  });

  it('usa o espaçamento padrão de página entre os blocos', async () => {
    const raiz = await abrirTela(false);
    expect(raiz.classList).toContain('cfg-page');
    expect(raiz.querySelector('cfg-modalidade-estrutura')?.classList).toContain('cfg-page');
  });

  it('mostra a seta decorativa no link de volta à lista', async () => {
    const raiz = await abrirTela(false);
    const seta = raiz.querySelector('a.cfg-voltar > i.pi-chevron-left');
    expect(seta?.getAttribute('aria-hidden')).toBe('true');
  });
});
