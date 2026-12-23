import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import { afterEach, describe, expect, it } from 'vitest';

import { CadastroDaBancaPage } from './cadastro-da-banca.page';
import { TelaDoCadastro, cadastroAberto } from './cadastro.testing';

const ROTA = convertToParamMap({
  id: 'p',
  faseId: 'f',
  etapaId: 'e',
  bancaId: 'b',
  avaliacaoId: 'a1',
});

describe('página do cadastro', () => {
  let tela: TelaDoCadastro<CadastroDaBancaPage>;

  afterEach(() => tela.desmontar());

  it('lê o cadastro do endereço, com o título e a volta à lista da banca', async () => {
    tela = new TelaDoCadastro(CadastroDaBancaPage, cadastroAberto, [
      { provide: ActivatedRoute, useValue: { paramMap: of(ROTA) } },
    ]);

    await tela.abrir();

    expect(tela.um('h1').textContent?.trim()).toBe('Cadastro para análise');
    expect(tela.um('a').getAttribute('href')).toBe(
      '/processo-seletivo/p/fases/f/etapas/e/bancas/b/analise-documental',
    );
    expect(tela.texto()).toContain('Ampla concorrência');
  });
});
