import { ComponentFixture, TestBed } from '@angular/core/testing';
import axe from 'axe-core';
import { beforeEach, describe, expect, it } from 'vitest';

import { CertamePublicacoesComponent } from './certame-publicacoes';
import { anexoDocx, anexoOdt, editalPdf, medicina } from './certame-publicacoes.testing';
import type { PublicacoesDoCertame } from './publicacoes.model';

describe('CertamePublicacoesComponent', () => {
  let fixture: ComponentFixture<CertamePublicacoesComponent>;

  function criar(entradas: {
    publicacoes?: PublicacoesDoCertame;
    carregando?: boolean;
    erro?: boolean;
    certameNome?: string;
    abertoInicialmente?: boolean;
  }): void {
    fixture = TestBed.createComponent(CertamePublicacoesComponent);
    fixture.componentRef.setInput('certameId', 'certame-1');
    fixture.componentRef.setInput('certameNome', entradas.certameNome ?? '');
    fixture.componentRef.setInput('abertoInicialmente', entradas.abertoInicialmente ?? false);
    fixture.componentRef.setInput('publicacoes', entradas.publicacoes);
    fixture.componentRef.setInput('carregando', entradas.carregando ?? false);
    fixture.componentRef.setInput('erro', entradas.erro ?? false);
    fixture.detectChanges();
  }

  function host(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function botao(): HTMLButtonElement {
    return host().querySelector<HTMLButtonElement>('.publicacoes-toggle') as HTMLButtonElement;
  }

  function painel(): HTMLElement {
    return host().querySelector<HTMLElement>('.publicacoes-painel') as HTMLElement;
  }

  function abrir(): void {
    botao().click();
    fixture.detectChanges();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [CertamePublicacoesComponent],
    });
  });

  it('nasce fechado: botão com aria-expanded=false e painel oculto, sem a linha do tempo no DOM', () => {
    criar({ publicacoes: medicina });

    expect(botao().textContent).toContain('Ver publicações');
    expect(botao().getAttribute('aria-expanded')).toBe('false');
    expect(painel().hidden).toBe(true);
    expect(host().querySelector('.publicacao-timeline')).toBeNull();
  });

  it('com certameNome, o botão ganha nome acessível distinto por edital (WCAG 2.4.9)', () => {
    criar({ publicacoes: medicina, certameNome: 'Medicina 2027' });

    expect(botao().textContent).toContain('Ver publicações');
    expect(botao().textContent).toContain('Medicina 2027');
  });

  it('sem certameNome, o botão não ganha sufixo (compatível com uso sem o input)', () => {
    criar({ publicacoes: medicina });

    expect(botao().textContent?.trim()).toBe('Ver publicações');
  });

  it('o botão aponta para o painel, e o painel se nomeia pelo botão', () => {
    criar({ publicacoes: medicina });

    expect(botao().getAttribute('aria-controls')).toBe(painel().id);
    expect(painel().getAttribute('aria-labelledby')).toBe(botao().id);
    expect(painel().getAttribute('role')).toBe('region');
  });

  it('abre e fecha a cada clique', () => {
    criar({ publicacoes: medicina });

    abrir();
    expect(botao().getAttribute('aria-expanded')).toBe('true');
    expect(painel().hidden).toBe(false);

    abrir();
    expect(botao().getAttribute('aria-expanded')).toBe('false');
    expect(painel().hidden).toBe(true);
  });

  it('aberto, mostra os atos na ordem recebida, com o motivo da retificação', () => {
    criar({ publicacoes: medicina });
    abrir();

    const titulos = Array.from(host().querySelectorAll('.publicacao-timeline__evento-titulo')).map(
      (el) => el.firstChild?.textContent?.trim(),
    );
    expect(titulos).toEqual(['Retificação nº YY/2026', 'Edital de abertura nº XX/2026']);
    expect(host().querySelector('.publicacao-timeline__evento-desc')?.textContent).toContain(
      'Corrige o cronograma.',
    );
  });

  it('só o primeiro ato da lista, o mais recente, é marcado como atual', () => {
    criar({ publicacoes: medicina });
    abrir();

    const atuais = Array.from(host().querySelectorAll('.publicacao-timeline__card')).map((cartao) =>
      cartao.classList.contains('is-current'),
    );
    expect(atuais).toEqual([true, false]);
    expect(host().querySelector('.publicacao-timeline__card.is-current')?.textContent).toContain(
      'Retificação nº YY/2026',
    );
  });

  function links(): HTMLAnchorElement[] {
    return Array.from(host().querySelectorAll<HTMLAnchorElement>('.publicacao-timeline__link'));
  }

  it('mostra o principal e "Anexos (2)", cada documento com nome, formato e tamanho, em nova aba', () => {
    criar({ publicacoes: medicina });
    abrir();

    expect(links().map((a) => a.getAttribute('href'))).toEqual([
      editalPdf.url,
      anexoDocx.url,
      anexoOdt.url,
    ]);
    expect(links().map((a) => a.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      'edital-medicina-2027.pdf (PDF, 1,2 MB) — Retificação nº YY/2026, abre em nova aba',
      'cronograma.docx (DOCX, 84 KB) — Retificação nº YY/2026, abre em nova aba',
      'quadro-de-vagas.odt (ODT, 2,5 MB) — Retificação nº YY/2026, abre em nova aba',
    ]);
    for (const link of links()) {
      expect(link.target).toBe('_blank');
      expect(link.rel).toContain('noopener');
    }
    const titulos = Array.from(host().querySelectorAll('.publicacao-documentos__titulo')).map(
      (el) => el.textContent?.trim(),
    );
    expect(titulos).toEqual(['Documento principal', 'Anexos (2)']);
  });

  it.each([
    ['Convocação nº 1/2027', 'Convocação', 'convocacao.pdf'],
    ['Edital de abertura nº 1/2027', 'Edital de abertura', 'edital.pdf'],
    ['Retificação — Preliminar', medicina.publicacoes[1].tipo, 'retificacao.pdf'],
    ['Convocação', medicina.publicacoes[1].tipo, 'convocacao.pdf'],
  ])('preserva título e nome acessível do documento de %s', (titulo, tipo, nome) => {
    const principal = { ...editalPdf, nome, url: 'https://acervo.example/' + nome };
    const ato = { ...medicina.publicacoes[1], titulo, tipo, documentos: { principal, anexos: [] } };
    criar({ publicacoes: { ...medicina, publicacoes: [ato] } });
    abrir();
    expect(
      host().querySelector('.publicacao-timeline__evento-titulo')?.firstChild?.textContent?.trim(),
    ).toBe(titulo);
    const link = links()[0];
    expect(link.getAttribute('href')).toBe(principal.url);
    axe.setup(document);
    try {
      expect(axe.commons.text.accessibleText(link)).toBe(
        nome + ' (PDF, 1,2 MB) — ' + titulo + ', abre em nova aba',
      );
    } finally {
      axe.teardown();
    }
  });

  it('cada lista de documentos é nomeada pelo rótulo do seu grupo', () => {
    criar({ publicacoes: medicina });
    abrir();

    const nomes = Array.from(host().querySelectorAll('.publicacao-documentos__lista')).map(
      (lista) =>
        host()
          .querySelector(`[id="${lista.getAttribute('aria-labelledby')}"]`)
          ?.textContent?.trim(),
    );
    expect(nomes).toEqual(['Documento principal', 'Anexos (2)']);
  });

  it('ato sem documentos no acervo avisa que o arquivo ainda está sendo disponibilizado, sem link nem grupos', () => {
    criar({ publicacoes: medicina });
    abrir();

    const cartaoSemDocumento = host().querySelectorAll('.publicacao-timeline__card')[1];
    expect(cartaoSemDocumento.textContent).toContain('O arquivo ainda está sendo disponibilizado.');
    expect(cartaoSemDocumento.querySelector('a')).toBeNull();
    expect(cartaoSemDocumento.querySelector('.publicacao-documentos__titulo')).toBeNull();
  });

  it('ato só com o principal não mostra o grupo de anexos nem o aviso de disponibilização', () => {
    criar({
      publicacoes: {
        publicacoes: [
          { ...medicina.publicacoes[0], documentos: { principal: editalPdf, anexos: [] } },
        ],
      },
    });
    abrir();

    expect(links()).toHaveLength(1);
    expect(host().textContent).not.toContain('Anexos');
    expect(host().textContent).not.toContain('ainda está sendo disponibilizado');
  });

  it('a linha do tempo não oferece inscrição', () => {
    criar({ publicacoes: medicina });
    abrir();

    expect(host().textContent).not.toContain('Inscrever');
  });

  it('a linha do tempo incompleta mostra o aviso junto da lista', () => {
    criar({ publicacoes: { ...medicina, aviso: 'Pode estar incompleta.' } });
    abrir();

    expect(host().querySelector('.alert--warning')?.textContent).toContain(
      'Pode estar incompleta.',
    );
    expect(host().querySelectorAll('.publicacao-timeline__item')).toHaveLength(2);
  });

  it('com o aviso e sem nenhum ato, não diz que não há publicações', () => {
    criar({ publicacoes: { publicacoes: [], aviso: 'Pode estar incompleta.' } });
    abrir();

    expect(host().querySelector('.alert--warning')).not.toBeNull();
    expect(host().querySelector('.empty-state')).toBeNull();
  });

  it('enquanto as publicações carregam, avisa numa região viva', () => {
    criar({ carregando: true });
    abrir();

    expect(host().querySelector('[role="status"]')?.textContent).toContain(
      'Carregando publicações',
    );
    expect(host().querySelector('.publicacao-timeline')).toBeNull();
  });

  it('falha na consulta mostra o alerta, não uma linha do tempo vazia', () => {
    criar({ erro: true });
    abrir();

    expect(host().querySelector('.alert--danger')?.textContent).toContain(
      'Não foi possível carregar as publicações',
    );
  });

  describe('nova tentativa depois da falha', () => {
    const macrotarefa = (): Promise<void> => new Promise((resolver) => setTimeout(resolver));
    const tentar = (): HTMLButtonElement =>
      Array.from(host().querySelectorAll<HTMLButtonElement>('button')).find(
        (el) => el.textContent?.trim() === 'Tentar novamente',
      ) as HTMLButtonElement;

    it('o alerta da falha oferece "Tentar novamente", que pede a leitura de novo', () => {
      criar({ erro: true });
      abrir();
      const pedidos: unknown[] = [];
      fixture.componentInstance.recarregar.subscribe((pedido) => pedidos.push(pedido));

      tentar().click();

      expect(pedidos).toHaveLength(1);
    });

    it('com a leitura em curso, o botão não usa disabled e o aviso da falha segue na tela', async () => {
      criar({ erro: true });
      abrir();
      tentar().focus();
      tentar().click();

      fixture.componentRef.setInput('erro', false);
      fixture.componentRef.setInput('carregando', true);
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();

      expect(tentar().disabled).toBe(false);
      expect(tentar().getAttribute('aria-disabled')).toBe('true');
      expect(document.activeElement).toBe(tentar());
      expect(host().querySelectorAll('[role="status"]')).toHaveLength(1);
    });

    it('trocar o certame durante a nova tentativa recomeça o acompanhamento', async () => {
      criar({ erro: true, abertoInicialmente: true });
      tentar().click();
      fixture.componentRef.setInput('erro', false);
      fixture.componentRef.setInput('carregando', true);
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();

      fixture.componentRef.setInput('certameId', 'certame-2');
      fixture.componentRef.setInput('carregando', false);
      fixture.componentRef.setInput('erro', true);
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();

      expect(host().textContent).not.toContain('também falhou');
      expect(tentar().getAttribute('aria-disabled')).toBeNull();
    });

    it('a leitura que dá certo devolve o foco ao botão do accordion', async () => {
      criar({ erro: true });
      abrir();
      tentar().focus();
      tentar().click();
      fixture.componentRef.setInput('erro', false);
      fixture.componentRef.setInput('carregando', true);
      fixture.detectChanges();
      await fixture.whenStable();

      fixture.componentRef.setInput('carregando', false);
      fixture.componentRef.setInput('publicacoes', medicina);
      fixture.detectChanges();
      await macrotarefa();
      fixture.detectChanges();

      expect(document.activeElement).toBe(botao());
    });
  });

  it('edital sem publicações mostra estado vazio', () => {
    criar({});
    abrir();

    expect(host().querySelector('.empty-state')?.textContent).toContain('Nenhuma publicação ainda');
  });

  it('sem nenhum ato, mostra o estado vazio', () => {
    criar({ publicacoes: { publicacoes: [] } });
    abrir();

    expect(host().querySelector('.empty-state')?.textContent).toContain('Nenhuma publicação ainda');
  });
});
