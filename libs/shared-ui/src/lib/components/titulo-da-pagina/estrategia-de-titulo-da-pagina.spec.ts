import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, TitleStrategy, provideRouter } from '@angular/router';
import { EstrategiaDeTituloDaPagina } from './estrategia-de-titulo-da-pagina';

@Component({ template: '' })
class PaginaComponent {}

const rotas = [
  { path: 'inicio', component: PaginaComponent, title: 'Início — Uni+' },
  { path: 'outra', component: PaginaComponent, title: 'Início' },
  { path: 'pessoa/:id', component: PaginaComponent, title: 'Pessoa' },
  {
    path: 'processo/novo',
    component: PaginaComponent,
    title: 'Novo processo',
    data: { reuseKey: 'processo' },
  },
  {
    path: 'processo/:id',
    component: PaginaComponent,
    title: 'Processo',
    data: { reuseKey: 'processo' },
  },
  {
    path: 'outro-processo',
    component: PaginaComponent,
    title: 'Outro processo',
    data: { reuseKey: 'outro' },
  },
  { path: 'sem-titulo', component: PaginaComponent },
  { path: 'grupo', title: 'Grupo', children: [{ path: 'sem-titulo', component: PaginaComponent }] },
  { path: 'redirecionar', redirectTo: 'outra' },
  { path: 'cancelada', component: PaginaComponent, title: 'Cancelada', canActivate: [() => false] },
];

describe('EstrategiaDeTituloDaPagina', () => {
  let router: Router;
  let estrategia: EstrategiaDeTituloDaPagina;
  let titulo: Title;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(rotas),
        { provide: TitleStrategy, useExisting: EstrategiaDeTituloDaPagina },
      ],
    });
    router = TestBed.inject(Router);
    estrategia = TestBed.inject(EstrategiaDeTituloDaPagina);
    titulo = TestBed.inject(Title);
  });

  it('acrescenta o sufixo uma vez e não anuncia a primeira carga', async () => {
    await router.navigateByUrl('/inicio');
    expect(titulo.getTitle()).toBe('Início — Uni+');
    expect(estrategia.aviso().texto).toBe('');
  });

  it('atualiza o nome sem novo anúncio e mantém um único sufixo', async () => {
    await router.navigateByUrl('/inicio');
    await router.navigateByUrl('/pessoa/1');
    const aviso = estrategia.aviso();
    estrategia.atualizarNome('Comprovante de inscrição nº 2027-000042 — Uni+');
    expect(titulo.getTitle()).toBe('Comprovante de inscrição nº 2027-000042 — Uni+');
    expect(estrategia.aviso()).toEqual(aviso);
  });

  it('mantém o nome atualizado ao mudar só a consulta ou o fragmento', async () => {
    await router.navigateByUrl('/pessoa/1');
    estrategia.atualizarNome('Pessoa nº 1');
    await router.navigateByUrl('/pessoa/1?pagina=2#secao');
    expect(titulo.getTitle()).toBe('Pessoa nº 1 — Uni+');
    await router.navigateByUrl('/pessoa/2');
    expect(titulo.getTitle()).toBe('Pessoa — Uni+');
  });

  it('não anuncia mudanças de consulta ou fragmento', async () => {
    await router.navigateByUrl('/inicio');
    await router.navigateByUrl('/inicio?pagina=2');
    await router.navigateByUrl('/inicio?pagina=2#secao');
    expect(titulo.getTitle()).toBe('Início — Uni+');
    expect(estrategia.aviso().texto).toBe('');
  });

  it('anuncia a troca de parâmetro de caminho', async () => {
    await router.navigateByUrl('/pessoa/1');
    await router.navigateByUrl('/pessoa/2');
    expect(estrategia.aviso().texto).toBe('Pessoa');
  });

  it('atualiza o título sem anunciar rotas com a mesma chave de reutilização', async () => {
    await router.navigateByUrl('/processo/novo');
    await router.navigateByUrl('/processo/123');
    expect(titulo.getTitle()).toBe('Processo — Uni+');
    expect(estrategia.aviso().texto).toBe('');
  });

  it('anuncia rotas com chaves de reutilização diferentes', async () => {
    await router.navigateByUrl('/processo/novo');
    await router.navigateByUrl('/outro-processo');
    expect(titulo.getTitle()).toBe('Outro processo — Uni+');
    expect(estrategia.aviso().texto).toBe('Outro processo');
  });

  it('anuncia páginas diferentes mesmo com o mesmo título', async () => {
    await router.navigateByUrl('/inicio');
    await router.navigateByUrl('/outra');
    expect(estrategia.aviso().texto).toBe('Início');
  });

  it('anuncia o destino do redirecionamento', async () => {
    await router.navigateByUrl('/inicio');
    await router.navigateByUrl('/redirecionar');
    expect(estrategia.aviso().texto).toBe('Início');
  });

  it('não anuncia navegação cancelada', async () => {
    await router.navigateByUrl('/inicio');
    await router.navigateByUrl('/cancelada');
    expect(titulo.getTitle()).toBe('Início — Uni+');
    expect(estrategia.aviso().texto).toBe('');
  });

  it('usa Uni+ sem anúncio quando a página não tem título', async () => {
    await router.navigateByUrl('/inicio');
    await router.navigateByUrl('/sem-titulo');
    expect(titulo.getTitle()).toBe('Uni+');
    expect(estrategia.aviso().texto).toBe('');
  });

  it('não usa o título do agrupamento como título da página', async () => {
    await router.navigateByUrl('/inicio');
    await router.navigateByUrl('/grupo/sem-titulo');
    expect(titulo.getTitle()).toBe('Uni+');
    expect(estrategia.aviso().texto).toBe('');
  });
});
