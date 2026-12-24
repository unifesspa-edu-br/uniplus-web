import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { curso, modalidade } from '../totais-do-calculo/calculo.testing';
import { ELIMINADO_POR_FALTA, VAGA_REMANEJADA, pessoa } from './pessoas-do-calculo.testing';
import { TUDO, TelaDasPessoas } from './pessoas-do-curso.page.testing';

describe('PessoasDoCursoPage', () => {
  let tela: TelaDasPessoas;

  beforeEach(() => {
    tela = new TelaDasPessoas();
  });

  afterEach(() => tela.controller.verify());

  it('mostra as pessoas na ordem recebida, com nome, modalidade e vaga', async () => {
    await tela.abrir();
    await tela.responderCalculo();
    await tela.responder([pessoa(), VAGA_REMANEJADA]);

    expect(tela.texto()).toContain('Medicina — cálculo nº 2');
    expect(tela.texto()).toContain('2 pessoas no total, 2 nesta página.');
    expect(tela.texto()).toContain('Marta');
    expect(tela.texto()).toContain('vaga remanejada, ocupada por LB_PPI');
    expect(tela.colunas()).toContain('Modalidades em que concorre');
  });

  it('sem as permissões, esconde nome e modalidade e só deixa filtrar os eliminados', async () => {
    await tela.abrir();
    await tela.responderCalculo({});
    await tela.responder([ELIMINADO_POR_FALTA]);

    expect(tela.colunas()).toEqual(['Posição', 'Inscrição', 'Nota final', 'Opção', 'Situação']);
    expect(tela.host().querySelector('#pessoas-modalidade')).toBeNull();
    const situacoes = tela.host().querySelectorAll('#pessoas-situacao option');
    expect(Array.from(situacoes, (o) => o.textContent?.trim())).toEqual([
      'Todas as situações',
      'Eliminada',
    ]);
    expect(tela.texto()).toContain('ENEM 2026: Falta em dia de prova');
  });

  it('envia na consulta os filtros do endereço', async () => {
    await tela.abrir({ situacao: 'LISTA_DE_ESPERA', modalidade: 'LB_PPI' });
    await tela.responderCalculo();

    const { request } = tela.pedido();
    expect(request.params.get('situacao')).toBe('LISTA_DE_ESPERA');
    expect(request.params.get('modalidade')).toBe('LB_PPI');
  });

  it('diz a colocação nesta modalidade, também na que não tem vaga', async () => {
    const semVaga = modalidade('LB_PCD', { vagas: 0, preenchidas: 0, semCandidato: 0 });
    const codigo = { codigo: 'LB_PCD', nome: semVaga.nome };

    await tela.abrir({ modalidade: 'LB_PCD' });
    await tela.responderCalculo({ ...TUDO, cursos: [curso({ modalidades: [semVaga] })] });
    await tela.responder([
      pessoa({ vaga: null, colocacoesNaListaDeEspera: [{ modalidade: codigo, colocacao: 2 }] }),
    ]);

    const opcoes = tela.host().querySelectorAll('#pessoas-modalidade option');
    expect(Array.from(opcoes, (o) => o.getAttribute('value'))).toContain('LB_PCD');
    const coluna = tela.colunas().indexOf('Colocação nesta modalidade');
    expect(coluna).toBeGreaterThan(-1);
    const celulas = tela.host().querySelectorAll('tbody tr th, tbody tr td');
    expect(celulas[coluna]?.textContent).toContain('2');
  });

  it('leva o filtro escolhido para o endereço', async () => {
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await tela.abrir();
    await tela.responderCalculo();
    await tela.responder([pessoa()]);

    tela.escolher('#pessoas-situacao', 'ELIMINADA');

    expect(navegar).toHaveBeenCalledWith(
      [],
      expect.objectContaining({
        queryParams: { situacao: 'ELIMINADA', modalidade: undefined, remanejadas: undefined },
      }),
    );
  });

  it('avisa quando o cálculo não é o vigente', async () => {
    await tela.abrir();
    await tela.responderCalculo({ ...TUDO, vigente: false });
    await tela.responder([]);

    expect(tela.texto()).toContain('Este não é o cálculo vigente do item');
    expect(tela.texto()).toContain('Nenhuma pessoa com estes filtros.');
  });

  it('ao limpar os filtros, deixa o foco no campo da situação', async () => {
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await tela.abrir({ situacao: 'ELIMINADA' });
    await tela.responderCalculo();
    await tela.responder([pessoa()]);

    tela.botao('Limpar filtros')?.click();

    expect(document.activeElement?.id).toBe('pessoas-situacao');
  });

  it('ao trocar o filtro, abandona o pedido anterior, que ainda não respondeu', async () => {
    await tela.abrir();
    await tela.responderCalculo();
    const anterior = tela.pedido();

    tela.fixture.componentRef.setInput('situacao', 'ELIMINADA');
    await tela.propagar();

    expect(anterior.cancelled).toBe(true);
    await tela.responder([]);
  });

  it('explica o que a conta não vê, em vez de mostrar campo vazio', async () => {
    await tela.abrir();
    await tela.responderCalculo({});
    await tela.responder([pessoa()]);

    expect(tela.texto()).toContain('visíveis só com permissão para dados sensíveis');
    expect(tela.texto()).toContain('visível só com permissão para dados identificadores');
    expect(tela.colunas()).not.toContain('Vaga ocupada');
  });

  it('não avisa de dado escondido a quem vê tudo', async () => {
    await tela.abrir();
    await tela.responderCalculo();
    await tela.responder([pessoa()]);

    expect(tela.texto()).not.toContain('Dados que a sua conta não vê');
  });

  it('diz «Nenhuma» e «Nenhum» a quem não espera vaga nem teve desempate', async () => {
    await tela.abrir();
    await tela.responderCalculo();
    await tela.responder([pessoa()]);

    const celulas = [...tela.host().querySelectorAll('tbody td ul li')].map((li) =>
      li.textContent?.trim(),
    );
    expect(celulas).toEqual(['AC — Ampla concorrência', 'Nenhuma', 'Nenhum']);
  });
  it('ao entrar outra conta, consulta de novo o que ela pode ver no curso', async () => {
    await tela.abrir();
    await tela.responderCalculo();
    await tela.responder([pessoa()]);

    tela.usuario.user.set({ id: 'pessoa-b' });
    await tela.propagar();
    await tela.responderCalculo({});
    await tela.responder([ELIMINADO_POR_FALTA]);

    expect(tela.colunas()).not.toContain('Vaga ocupada');
    expect(tela.texto()).toContain('Dados que a sua conta não vê');
  });

  it('diz o empate sem critério também a quem não vê o desempate', async () => {
    await tela.abrir();
    await tela.responderCalculo({});
    await tela.responder([pessoa({ empateSemCriterio: 3, desempate: undefined })]);

    expect(tela.colunas()).not.toContain('Desempate');
    expect(tela.texto()).toContain('Empate sem critério nº 3');
  });

  it('o link da inscrição leva junto os filtros da lista', async () => {
    await TestBed.inject(Router).navigateByUrl('/?modalidade=LB_PPI');
    await tela.abrir({ modalidade: 'LB_PPI' });
    await tela.responderCalculo();
    await tela.responder([pessoa()]);

    const link = tela.host().querySelector('tbody th a');
    expect(link?.getAttribute('href')).toContain('?modalidade=LB_PPI');
  });
});
