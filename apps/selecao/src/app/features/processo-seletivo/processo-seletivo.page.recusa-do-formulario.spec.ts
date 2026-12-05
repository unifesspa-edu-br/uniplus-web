import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { apiOk } from '@uniplus/shared-core/http';
import type { ProcessoSeletivoDto } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { configurarPagina, montarPagina } from './processo-seletivo.page.testing';
import { PASSO_FORMULARIO } from './wizard/processo-seletivo.data';
import { CadastroInicial } from './wizard/shared/cadastro-inicial.service';
import { FormularioPassoComponent } from './wizard/passos/formulario/formulario.component';
import { conteudoDoFormulario } from './wizard/passos/formulario/formulario-do-processo';
import { formularioDoRascunho } from './wizard/passos/formulario/formulario-de-inscricao.testing';
import {
  FASE_INSCRICAO,
  GRAVADO,
  PROCESSO,
  PROCESSO_ID,
} from './wizard/passos/formulario/formulario-gravado.testing';
import { LeituraDoProcessoNoFormulario } from './wizard/passos/formulario/servicos/leitura-do-processo-no-formulario.service';

const RECUSA = {
  type: 'about:blank',
  title: 'Recusado',
  status: 422,
  code: 'validacao',
  traceId: '',
  errors: [{ code: 'dado.fora_do_alcance', message: 'DADO_NOVO — Dado novo' }],
};

function prepararFormulario(store: ReturnType<typeof montarPagina>['store']): void {
  store.processoSeletivoId.set(PROCESSO_ID);
  store.patchObjectSection('cronograma', { fases: [FASE_INSCRICAO] });
  store.patchObjectSection('formulario', {
    formularios: [formularioDoRascunho(conteudoDoFormulario(GRAVADO), { gravado: true })],
    referenciaTemporal: { tipo: 'DATA_ESPECIFICA', data: '2027-01-15', faseCodigo: '' },
  });
  store.goTo(PASSO_FORMULARIO);
}

function prepararRecusa() {
  const pagina = montarPagina();
  vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  prepararFormulario(pagina.store);
  pagina.fixture.detectChanges();
  const passo = pagina.fixture.debugElement.query(By.directive(FormularioPassoComponent));
  vi.spyOn(passo.componentInstance, 'validar').mockReturnValue({ valid: true });
  vi.spyOn(passo.injector.get(LeituraDoProcessoNoFormulario), 'ler').mockResolvedValue(
    apiOk(PROCESSO as unknown as ProcessoSeletivoDto, 200, new HttpHeaders()),
  );
  const gravar = vi
    .spyOn(pagina.fixture.debugElement.injector.get(CadastroInicial), 'gravarFormulario')
    .mockResolvedValue({ ok: false, problem: RECUSA, cabecalhoAceito: true });
  return { ...pagina, gravar };
}

async function clicarParaGravar(pagina: ReturnType<typeof prepararRecusa>): Promise<void> {
  const avancar = vi.spyOn(pagina.page, 'nextOrPublish');
  const botoes = [...(pagina.fixture.nativeElement as HTMLElement).querySelectorAll('button')];
  const botao = botoes.find((elemento) => elemento.textContent?.includes('Gravar e avançar'));
  expect(botao).toBeDefined();
  botao?.click();
  await avancar.mock.results[0].value;
  pagina.fixture.detectChanges();
}

describe('recusa do formulário no assistente', () => {
  beforeEach(configurarPagina);
  afterEach(() => TestBed.resetTestingModule());

  it('mostra a mensagem recebida no resumo acessível ao gravar pela tela', async () => {
    const pagina = prepararRecusa();
    await clicarParaGravar(pagina);
    expect(pagina.gravar).toHaveBeenCalled();
    const resumo = (pagina.fixture.nativeElement as HTMLElement).querySelector(
      '.step-error [role="alert"]',
    );
    expect(resumo?.textContent).toContain('DADO_NOVO — Dado novo');
  });
});
