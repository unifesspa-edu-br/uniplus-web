import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of, Subject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type ApiResult, apiOk } from '@uniplus/shared-core/http';
import { type InscricaoDto, SituacaoInscricaoCodigo } from '@uniplus/shared-data/selecao';
import { GravacaoDaInscricao } from './gravacao-da-inscricao';
import {
  botao,
  CenarioDaInscricao,
  inscricao,
  problema,
  RESPONDIDA,
} from './inscricao-do-candidato.page.testing';

describe('Salvar rascunho e sair', () => {
  let cenario: CenarioDaInscricao;

  beforeEach(() => {
    cenario = CenarioDaInscricao.preparar();
  });
  afterEach(() => cenario.encerrar());

  it('aguarda a confirmação e impede outra gravação durante a espera', async () => {
    const tela = await cenario.abrir();
    const resposta = new Subject<ApiResult<InscricaoDto>>();
    const salvar = vi.spyOn(cenario.servico, 'salvar').mockReturnValue(resposta);
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const sair = botao(tela, 'Salvar rascunho e sair');
    await cenario.clicar(sair);
    sair.click();
    expect(salvar).toHaveBeenCalledTimes(1);
    expect(navegar).not.toHaveBeenCalled();
    resposta.next(apiOk(inscricao(), 200, new HttpHeaders()));
    expect(navegar).toHaveBeenCalledWith(['/inscricao'], { state: { rascunhoSalvo: true } });
    expect(navegar).toHaveBeenCalledTimes(1);
  });

  it('identifica a gravação do rascunho ao salvar e sair', async () => {
    const tela = await cenario.abrir();
    cenario.servico.salvar = () => new Subject<ApiResult<InscricaoDto>>();
    const sair = botao(tela, 'Salvar rascunho e sair');
    await cenario.clicar(sair);
    expect(sair.textContent?.trim()).toBe('Salvando e saindo…');
    expect(sair.getAttribute('aria-busy')).toBe('true');
    const salvar = botao(tela, 'Salvar rascunho');
    expect(salvar.getAttribute('aria-disabled')).toBe('true');
    expect(salvar.getAttribute('aria-busy')).toBeNull();
  });

  it('mantém a recusa visível e não navega quando a gravação falha', async () => {
    const tela = await cenario.abrir();
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate');
    cenario.servico.salvar = () => of(problema(422, 'uniplus.teste'));
    await cenario.clicar(botao(tela, 'Salvar rascunho e sair'));
    expect(navegar).not.toHaveBeenCalled();
    expect(tela.textContent).toContain('A inscrição não foi gravada');
    expect(tela.querySelector('ui-alert[heading="Rascunho salvo"]')).toBeNull();
  });

  it('navega com confirmação quando o ETag muda após uma falha incerta', async () => {
    const tela = await cenario.abrir();
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    cenario.servico.salvar = () => of(problema(503, 'uniplus.teste'));
    cenario.servico.inscricao = inscricao({ eTag: '"novo"' });
    await cenario.clicar(botao(tela, 'Salvar rascunho e sair'));
    expect(navegar).toHaveBeenCalledWith(['/inscricao'], { state: { rascunhoSalvo: true } });
    expect(tela.querySelector('ui-alert[heading="Rascunho salvo"]')).not.toBeNull();
    expect(tela.querySelector('[aria-live="polite"].sr-only')?.textContent).toBe('Rascunho salvo.');
  });

  it('permanece no formulário quando o ETag não muda após uma falha incerta', async () => {
    const tela = await cenario.abrir();
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate');
    cenario.servico.salvar = () => of(problema(503, 'uniplus.teste'));
    await cenario.clicar(botao(tela, 'Salvar rascunho e sair'));
    expect(navegar).not.toHaveBeenCalled();
    expect(botao(tela, 'Salvar rascunho e sair')).toBeTruthy();
    expect(tela.querySelector('ui-alert[heading="Rascunho salvo"]')).toBeNull();
    expect(tela.textContent).toContain('Não conseguimos confirmar a gravação');
  });

  it.each([SituacaoInscricaoCodigo.RASCUNHO, SituacaoInscricaoCodigo.ENVIADA])(
    'não anuncia rascunho salvo no envio incerto relido como %s',
    async (situacao) => {
      cenario.servico.inscricao = inscricao(RESPONDIDA);
      const tela = await cenario.abrir();
      cenario.servico.recusaDoEnvio = problema(503, 'uniplus.teste');
      cenario.servico.inscricao = inscricao({
        ...RESPONDIDA,
        eTag: '"novo"',
        situacao: { codigo: situacao, rotulo: 'Situação de teste' },
      });
      await cenario.irAoUltimoPasso(tela);
      await cenario.clicar(botao(tela, 'Enviar inscrição'));
      expect(cenario.fixture.debugElement.injector.get(GravacaoDaInscricao).rascunhoSalvo()).toBe(
        false,
      );
      expect(tela.querySelector('ui-alert[heading="Rascunho salvo"]')).toBeNull();
      expect(tela.querySelector('[aria-live="polite"].sr-only')?.textContent).not.toContain(
        'Rascunho salvo',
      );
    },
  );

  it('não mostra rascunho salvo quando a releitura do salvar está enviada', async () => {
    const tela = await cenario.abrir();
    cenario.servico.salvar = () => of(problema(503, 'uniplus.teste'));
    cenario.servico.inscricao = inscricao({
      eTag: '"novo"',
      situacao: { codigo: SituacaoInscricaoCodigo.ENVIADA, rotulo: 'Enviada' },
    });
    await cenario.clicar(botao(tela, 'Salvar rascunho e sair'));
    expect(tela.querySelector('ui-alert[heading="Rascunho salvo"]')).toBeNull();
    expect(tela.querySelector('[aria-live="polite"].sr-only')?.textContent).toContain(
      'Inscrição enviada.',
    );
  });

  it('não mostra rascunho salvo após o envio confirmado', async () => {
    cenario.servico.inscricao = inscricao(RESPONDIDA);
    const tela = await cenario.abrir();
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));
    expect(cenario.fixture.debugElement.injector.get(GravacaoDaInscricao).rascunhoSalvo()).toBe(
      false,
    );
    expect(tela.querySelector('ui-alert[heading="Rascunho salvo"]')).toBeNull();
  });
});
