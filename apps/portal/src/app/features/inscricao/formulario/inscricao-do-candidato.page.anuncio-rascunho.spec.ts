import { HttpHeaders } from '@angular/common/http';
import { Subject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type ApiResult, apiOk } from '@uniplus/shared-core/http';
import { type InscricaoDto } from '@uniplus/shared-data/selecao';
import { botao, CenarioDaInscricao, inscricao } from './inscricao-do-candidato.page.testing';

describe('Confirmação de rascunho', () => {
  let cenario: CenarioDaInscricao;

  beforeEach(() => {
    cenario = CenarioDaInscricao.preparar();
  });
  afterEach(() => cenario.encerrar());

  it('mostra a orientação acessível e mantém o foco após salvar', async () => {
    const tela = await cenario.abrir();
    const salvar = botao(tela, 'Salvar rascunho');
    salvar.focus();
    expect(document.activeElement).toBe(salvar);
    await cenario.clicar(salvar);
    const alerta = tela.querySelector('ui-alert[heading="Rascunho salvo"]');
    expect(tela.querySelectorAll('ui-alert[heading="Rascunho salvo"]')).toHaveLength(1);
    const acoes = salvar.closest('ptl-acoes-da-inscricao');
    expect(alerta?.nextElementSibling).toBe(acoes);
    expect(alerta?.parentElement).toBe(acoes?.parentElement);
    expect(alerta?.hasAttribute('aria-hidden')).toBe(false);
    expect(alerta?.textContent).toContain('Você pode continuar preenchendo ou sair desta página');
    expect(alerta?.querySelector('[aria-live], [role="alert"]')).toBeNull();
    expect(document.activeElement).toBe(salvar);
  });

  it('limpa a confirmação ao iniciar outra gravação e anuncia cada sucesso', async () => {
    const tela = await cenario.abrir();
    const resposta = new Subject<ApiResult<InscricaoDto>>();
    vi.spyOn(cenario.servico, 'salvar').mockReturnValue(resposta);
    const salvar = botao(tela, 'Salvar rascunho');
    const anuncio = tela.querySelector('[aria-live="polite"].sr-only');
    await cenario.clicar(salvar);
    resposta.next(apiOk(inscricao(), 200, new HttpHeaders()));
    cenario.fixture.detectChanges();
    expect(anuncio?.textContent).toBe('Rascunho salvo.');
    await cenario.clicar(salvar);
    expect(anuncio?.textContent).toBe('');
    expect(tela.querySelector('ui-alert[heading="Rascunho salvo"]')).toBeNull();
    resposta.next(apiOk(inscricao(), 200, new HttpHeaders()));
    cenario.fixture.detectChanges();
    expect(anuncio?.textContent).toBe('Rascunho salvo.');
  });
});
