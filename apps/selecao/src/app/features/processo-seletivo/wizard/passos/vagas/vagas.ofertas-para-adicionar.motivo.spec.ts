import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { CatalogosDeDistribuicao } from './catalogos-de-distribuicao.service';
import { OfertaParaAdicionarComponent } from './secoes/oferta-para-adicionar.component';
import { EstadoDoPassoDeVagas } from './servicos/estado-do-passo-de-vagas';

const parada = signal(false);
const marcadas = signal(new Set<string>());
const ofertas = signal([{ id: 'oferta-1' }]);
const substituir = vi.fn();
let aviso: HTMLParagraphElement;

describe('Motivos na escolha de ofertas', () => {
  beforeEach(() => {
    aviso = document.createElement('p');
    aviso.id = 'motivo-pagina';
    document.body.appendChild(aviso);
    parada.set(false);
    marcadas.set(new Set());
    ofertas.set([{ id: 'oferta-1' }]);
    substituir.mockClear();
    TestBed.configureTestingModule({
      imports: [OfertaParaAdicionarComponent],
      providers: [
        { provide: MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, useValue: signal('motivo-pagina') },
        {
          provide: ProcessoSeletivoStore,
          useValue: { aceitaEdicao: () => !parada(), emConsulta: () => false },
        },
        {
          provide: CatalogosDeDistribuicao,
          useValue: { nomeDaOfertaOuSemNome: () => 'Curso', detalheDaOfertaOuVazio: () => '' },
        },
        {
          provide: EstadoDoPassoDeVagas,
          useValue: {
            ofertasMarcadas: marcadas,
            ofertasParaEscolher: ofertas,
            ofertasDisponiveis: ofertas,
            filtroDeOferta: signal(''),
            substituir,
          },
        },
      ],
    });
  });
  afterEach(() => aviso.remove());

  function montar() {
    const fixture = TestBed.createComponent(OfertaParaAdicionarComponent);
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    document.body.appendChild(tela);
    const botao = tela.querySelector('button') as HTMLButtonElement;
    return { fixture, tela, botao };
  }

  function conferirIdsUnicos(): void {
    const ids = Array.from(document.body.querySelectorAll('[id]'), (elemento) => elemento.id);
    expect(new Set(ids).size).toBe(ids.length);
  }

  it('informa a ausência de marcação e recusa o clique', () => {
    const { tela, botao } = montar();
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(botao.disabled).toBe(false);
    botao.focus();
    expect(document.activeElement).toBe(botao);
    expect(botao.getAttribute('aria-describedby')).toBe('vagas-escolha-sem-marca');
    expect(tela.querySelector('#vagas-escolha-sem-marca')).not.toBeNull();
    conferirIdsUnicos();
    botao.click();
    expect(substituir).not.toHaveBeenCalled();
  });

  it('prioriza a edição parada e mantém os campos desabilitados', async () => {
    parada.set(true);
    const { fixture, tela, botao } = montar();
    await fixture.whenStable();
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(botao.disabled).toBe(false);
    expect(botao.getAttribute('aria-describedby')).toBe('motivo-pagina');
    expect(document.getElementById('motivo-pagina')).toBe(aviso);
    expect(tela.querySelector('[role=group]')?.getAttribute('aria-describedby')).toBe(
      'motivo-pagina',
    );
    expect(tela.querySelector<HTMLInputElement>('#f-filtro-oferta')?.disabled).toBe(true);
    botao.click();
    expect(substituir).not.toHaveBeenCalled();
  });

  it('descreve a edição parada e a lista vazia', () => {
    parada.set(true);
    ofertas.set([]);
    const { tela } = montar();
    expect(tela.querySelector('[role=group]')?.getAttribute('aria-describedby')).toBe(
      'motivo-pagina vagas-escolha-sem-oferta',
    );
    expect(document.getElementById('motivo-pagina')).toBe(aviso);
    expect(tela.querySelector('#vagas-escolha-sem-oferta')).not.toBeNull();
  });

  it('recusa a edição parada mesmo com oferta marcada', () => {
    parada.set(true);
    marcadas.set(new Set(['oferta-1']));
    const { botao } = montar();
    expect(botao.getAttribute('aria-describedby')).toBe('motivo-pagina');
    botao.click();
    expect(substituir).not.toHaveBeenCalled();
  });

  it('permite o botão marcado e descreve a lista vazia com id único', () => {
    marcadas.set(new Set(['oferta-1']));
    const { fixture, tela, botao } = montar();
    expect(botao.hasAttribute('aria-disabled')).toBe(false);
    expect(botao.hasAttribute('aria-describedby')).toBe(false);
    ofertas.set([]);
    fixture.detectChanges();
    expect(tela.querySelector('[role=group]')?.getAttribute('aria-describedby')).toBe(
      'vagas-escolha-sem-oferta',
    );
    conferirIdsUnicos();
    expect(tela.querySelector('#vagas-escolha-sem-oferta')).not.toBeNull();
  });
});
