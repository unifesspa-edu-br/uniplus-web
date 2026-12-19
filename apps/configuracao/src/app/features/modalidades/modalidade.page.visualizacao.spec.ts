import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { CONFIGURACAO_BASE_PATH } from '@uniplus/shared-data/configuracao';
import { beforeEach, describe, expect, it } from 'vitest';
import { ModalidadePage } from './modalidade.page';
import { abrirModalidade } from './modalidade.page.testing';
import { AC, BASE } from './modalidades-de-teste.testing';

const modalidade = { ...AC, baseLegal: 'Lei de exemplo' };

describe('Visualização da modalidade', () => {
  const permissao = signal('');

  beforeEach(() => {
    permissao.set('');
    TestBed.configureTestingModule({
      imports: [ModalidadePage],
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        provideRouter([{ path: 'modalidades', children: [] }]),
        { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
        { provide: PermissoesService, useValue: { tem: (chave: string) => chave === permissao() } },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: AC.id }) } },
        },
      ],
    });
  });

  it('sem permissão mostra os campos em texto mesmo com estrutura legal fixa', async () => {
    const fixture = await abrirModalidade(modalidade);
    const raiz = fixture.nativeElement as HTMLElement;
    expect(AC.legalFixa).toBe(true);
    expect(raiz.querySelector('form')).toBeNull();
    expect(raiz.textContent).toContain(AC.nome);
    expect(raiz.textContent).toContain(AC.descricao);
    expect(raiz.textContent).toContain(modalidade.baseLegal);
  });

  it('com permissão preenche o formulário com os dados recebidos', async () => {
    permissao.set('configuracao:modalidades:manter');
    const fixture = await abrirModalidade(modalidade);
    const nome = fixture.nativeElement.querySelector('#cfg-mod-nome') as HTMLInputElement;
    expect(nome.value).toBe(AC.nome);
    expect(
      (fixture.nativeElement.querySelector('#cfg-mod-descricao') as HTMLInputElement).value,
    ).toBe(modalidade.descricao);
    expect(
      (fixture.nativeElement.querySelector('#cfg-mod-base-legal') as HTMLTextAreaElement).value,
    ).toBe(modalidade.baseLegal);
  });

  it('não mostra formulário a quem possui outra permissão', async () => {
    permissao.set('configuracao:modalidades:consultar');
    const fixture = await abrirModalidade(modalidade);
    expect(fixture.nativeElement.querySelector('form')).toBeNull();
  });

  it('mostra o formulário quando a permissão chega depois da leitura', async () => {
    const fixture = await abrirModalidade(modalidade);
    permissao.set('configuracao:modalidades:manter');
    TestBed.tick();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('form')).not.toBeNull();
  });

  it('explica que a estrutura é definida pelo sistema', async () => {
    const fixture = await abrirModalidade(modalidade);
    expect(fixture.nativeElement.textContent).toContain(
      'A estrutura da modalidade é definida pelo sistema e não pode ser alterada aqui.',
    );
  });

  it('apresenta as seções estruturais em texto', async () => {
    const fixture = await abrirModalidade(modalidade);
    const texto = fixture.nativeElement.textContent as string;
    for (const secao of ['Vagas', 'Remanejamento', 'Quem concorre', 'Enquadramento']) {
      expect(texto).toContain(secao);
    }
  });
});
