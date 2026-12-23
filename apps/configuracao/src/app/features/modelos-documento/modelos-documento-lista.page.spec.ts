import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ModelosDocumentoPage } from './modelos-documento.page';
import { MODELOS_DOCUMENTO_ROUTES } from './modelos-documento.routes';
import {
  MODELO_COM_ARQUIVO,
  criarTipos,
  criarStoreFalsa,
  montar,
  prepararPagina,
  problemaModelo,
} from './modelos-documento.testing';

const store = criarStoreFalsa();
const tipos = criarTipos([
  {
    label: 'Tipos',
    options: [
      { value: 'tipo-1', label: 'Certidão (CERT)' },
      { value: 'tipo-2', label: 'Diploma (DIP)' },
    ],
  },
]);

describe('lista de modelos de documento', () => {
  beforeEach(() => {
    store.modelos.set([MODELO_COM_ARQUIVO]);
    store.filtros.set({});
    store.proximoCursor.set('cursor-2');
    store.problemaDaLista.set(null);
    store.carregando.set(false);
    store.acessoNegado.set(false);
    tipos.erro.set(false);
    vi.clearAllMocks();
    store.filtrar.mockImplementation((campo: string, valor: string) => {
      store.filtros.update((filtros) => ({ ...filtros, [campo]: valor || undefined }));
      void store.carregar();
    });
    store.proximaPagina.mockImplementation(() => store.anteriorCursor.set('cursor-1'));
    store.paginaAnterior.mockImplementation(() => store.anteriorCursor.set(null));
    store.carregar.mockResolvedValue(undefined);
    tipos.carregar.mockResolvedValue(undefined);
    prepararPagina(ModelosDocumentoPage, store, tipos);
  });

  it('mostra as colunas e os links de cadastro e abertura', async () => {
    const fixture = await montar(ModelosDocumentoPage);
    const tela = fixture.nativeElement as HTMLElement;
    expect(tela.querySelector('table')?.textContent).toContain('Tipo (T)');
    expect(tela.querySelector('table')?.textContent).toContain('PDF');
    expect(tela.querySelector('table')?.textContent).toContain('Inativo');
    expect(tela.querySelector('a[href="/novo"]')?.textContent).toContain('Cadastrar modelo');
    expect(tela.querySelector('a[href="/modelo-1"]')?.getAttribute('aria-label')).toBe(
      'Abrir Modelo',
    );
    expect(tela.querySelector('[role="region"][tabindex="0"]')).not.toBeNull();
  });

  it('pesquisa por código e escolhe tipo pelo teclado', async () => {
    const fixture = await montar(ModelosDocumentoPage);
    const tela = fixture.nativeElement as HTMLElement;
    const campo = tela.querySelector<HTMLInputElement>('[role="combobox"]');
    if (!campo) throw new Error('Combobox ausente');
    expect(tela.querySelector(`label[for="${campo.id}"]`)?.textContent).toContain(
      'Tipo de documento',
    );
    campo.focus();
    campo.value = 'CERT';
    campo.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(tela.querySelectorAll('[role="option"]')).toHaveLength(1);
    campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    fixture.detectChanges();
    expect(store.filtros().tipoDeDocumentoId).toBe('tipo-1');
  });

  it('pesquisa tipo pelo nome', async () => {
    const fixture = await montar(ModelosDocumentoPage);
    const campo = fixture.nativeElement.querySelector('[role="combobox"]') as HTMLInputElement;
    campo.focus();
    campo.value = 'diploma';
    campo.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('[role="option"]')).toHaveLength(1);
    expect(fixture.nativeElement.querySelector('[role="option"]').textContent).toContain('DIP');
  });

  it('não carrega tipos quando o acesso é negado', async () => {
    store.acessoNegado.set(true);
    await montar(ModelosDocumentoPage);
    expect(tipos.carregar).not.toHaveBeenCalled();
  });

  it('filtra situação e retorna à primeira página', async () => {
    const fixture = await montar(ModelosDocumentoPage);
    const select = fixture.nativeElement.querySelector('select') as HTMLSelectElement;
    select.value = 'ATIVO';
    select.dispatchEvent(new Event('change'));
    expect(store.filtrar).toHaveBeenCalledWith('situacao', 'ATIVO');
    expect(store.filtros().situacao).toBe('ATIVO');
    expect(store.carregar).toHaveBeenCalledTimes(2);
  });

  it('anuncia vazio, carregamento e erro com opção de nova tentativa', async () => {
    const fixture = await montar(ModelosDocumentoPage);
    store.modelos.set([]);
    fixture.detectChanges();
    expect(
      fixture.nativeElement.querySelector('cfg-modelos-documento-lista [role="status"]')
        .textContent,
    ).toContain('Nenhum');
    store.problemaDaLista.set(problemaModelo({ title: 'Título informado pela API' }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain(
      'Título informado pela API',
    );
    store.carregar.mockReturnValue(new Promise(() => undefined));
    fixture.nativeElement.querySelector('ui-falha-de-leitura button').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[aria-busy="true"]').textContent).toContain(
      'Carregando',
    );
  });

  it('mostra falha inesperada da leitura e permite nova tentativa', async () => {
    store.carregar.mockRejectedValueOnce(new Error('Falha de leitura'));
    const fixture = await montar(ModelosDocumentoPage);
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain(
      'Não foi possível',
    );
    expect(tipos.carregar).not.toHaveBeenCalled();
    fixture.nativeElement.querySelector('ui-falha-de-leitura button').click();
    await fixture.whenStable();
    expect(store.carregar).toHaveBeenCalledTimes(2);
  });

  it('navega por cursor e retorna à página anterior', async () => {
    const fixture = await montar(ModelosDocumentoPage);
    fixture.nativeElement.querySelector('[data-pager="next"]').click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(store.proximaPagina).toHaveBeenCalledOnce();
    expect(store.anteriorCursor()).toBe('cursor-1');
    fixture.nativeElement.querySelector('[data-pager="prev"]').click();
    expect(store.paginaAnterior).toHaveBeenCalledOnce();
    expect(store.anteriorCursor()).toBeNull();
  });

  const quadroDaLista = (tela: HTMLElement): HTMLElement | null =>
    tela.querySelector('[aria-labelledby="titulo-lista-modelos"]');

  it('dá espaço interno ao aviso de lista vazia', async () => {
    store.modelos.set([]);
    const fixture = await montar(ModelosDocumentoPage);
    const anuncio = quadroDaLista(fixture.nativeElement)?.querySelector('p[role="status"]');
    expect(anuncio?.textContent).toContain('Nenhum modelo de documento cadastrado.');
    expect(anuncio?.closest('.panel-body')).toBeTruthy();
    expect(anuncio?.closest('.cfg-bloco')).toBeNull();
  });

  it('dá espaço interno ao aviso de falha da leitura', async () => {
    store.problemaDaLista.set(problemaModelo());
    const fixture = await montar(ModelosDocumentoPage);
    const aviso = quadroDaLista(fixture.nativeElement)?.querySelector('ui-falha-de-leitura');
    expect(aviso?.querySelector('[role="alert"]')).toBeTruthy();
    expect(aviso?.closest('.panel-body')).toBeTruthy();
    expect(aviso?.closest('.cfg-bloco')).toBeNull();
  });

  it('com o anúncio de carga e a falha juntos, usa um só corpo de quadro', async () => {
    store.problemaDaLista.set(problemaModelo());
    store.carregando.set(true);
    const fixture = await montar(ModelosDocumentoPage);
    const corpos = quadroDaLista(fixture.nativeElement)?.querySelectorAll('.panel-body');
    expect(corpos?.length).toBe(1);
    expect(corpos?.[0].textContent).toContain('Carregando modelos de documento.');
    expect(corpos?.[0].querySelector('ui-falha-de-leitura [role="alert"]')).toBeTruthy();
    expect(corpos?.[0].classList).toContain('cfg-bloco');
  });

  it('com a tabela na tela e sem aviso, não abre faixa vazia no quadro', async () => {
    const fixture = await montar(ModelosDocumentoPage);
    const quadro = quadroDaLista(fixture.nativeElement);
    expect(quadro?.querySelector('table')).toBeTruthy();
    expect(quadro?.querySelector('.panel-body')).toBeNull();
  });

  it('carrega as três páginas de forma preguiçosa', async () => {
    expect(MODELOS_DOCUMENTO_ROUTES.map((rota) => rota.path)).toEqual(['', 'novo', ':id']);
    for (const rota of MODELOS_DOCUMENTO_ROUTES) {
      if (!rota.loadComponent) throw new Error('Carregamento ausente');
      expect(await rota.loadComponent()).toBeTruthy();
    }
  });
});
