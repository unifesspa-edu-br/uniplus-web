import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { apiOk } from '@uniplus/shared-core/http';
import { FormulariosDoProcessoApi } from '@uniplus/shared-data/selecao';
import { REGRAS_INICIAIS, type ConteudoDoFormulario } from '@uniplus/shared-inscricao/formulario';
import { errorResult, mockProblemDetails } from '@uniplus/shared-testing';
import { Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { configurarPagina, montarPagina } from './processo-seletivo.page.testing';
import { gravarFormulario } from './wizard/shared/gravacao-do-formulario';
import { gravarNoPasso } from './wizard/shared/gravacao/gravacao-no-passo';
import { GravacaoDoProcesso } from './wizard/shared/gravacao/gravacao-do-processo';

function conteudo(): ConteudoDoFormulario {
  return {
    titulo: 'Inscrição',
    paginas: [
      {
        codigo: 'S1',
        ordem: 1,
        tipo: 'SECAO',
        bloco: null,
        apresentacao: { titulo: 'Seção', descricao: null, aviso: null },
      },
    ],
    itens: [
      {
        fatoCodigo: 'IDADE',
        ordem: 1,
        paginaCodigo: 'S1',
        apresentacao: { rotulo: 'Idade', tipoDeCampo: 'NUMERO', pedirConfirmacao: false },
        regras: REGRAS_INICIAIS,
      },
    ],
    termos: [],
    pressupostos: [],
    grupos: [],
  };
}

function botaoDoRodape(fixture: ReturnType<typeof montarPagina>['fixture']): HTMLButtonElement {
  const botao = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
    '.wiz-footer .btn--primary',
  );
  if (!botao) throw new Error('Botão do rodapé não encontrado');
  return botao;
}

function controlarRespostas() {
  const cabecalho = new Subject<ReturnType<typeof apiOk<void>>>();
  const itens = new Subject<ReturnType<typeof errorResult>>();
  let avisarItens: () => void = () => undefined;
  const itensIniciados = new Promise<void>((resolver) => {
    avisarItens = resolver;
  });
  const api = TestBed.inject(FormulariosDoProcessoApi);
  Object.assign(api, {
    definirCabecalhoDoFormulario: vi.fn(() => cabecalho),
    definirItensDoFormulario: vi.fn(() => {
      avisarItens();
      return itens;
    }),
  });
  return { api, cabecalho, itens, itensIniciados };
}

function iniciarGravacao(montagem: ReturnType<typeof montarPagina>) {
  const { api, cabecalho, itens, itensIniciados } = controlarRespostas();
  const gravacao = montagem.fixture.debugElement.injector.get(GravacaoDoProcesso);
  const resultado = gravarNoPasso(montagem.store, () =>
    gravarFormulario({ gravacao, api }, { processoSeletivoId: 'p1', codigo: 'INSCRICAO' }, null, {
      valoresDoDocumento: [],
      faseId: 'F1',
      obrigatorio: true,
      consequenciaDaFaltaDeEnvio: null,
      conteudo: conteudo(),
    }),
  );
  return { cabecalho, itens, itensIniciados, resultado };
}

describe('Andamento da gravação no rodapé', () => {
  beforeEach(configurarPagina);

  it('mostra Salvando até a última parte terminar e oferece repetição após resposta inconclusiva', async () => {
    const montagem = montarPagina();
    const envio = iniciarGravacao(montagem);
    envio.cabecalho.next(apiOk(undefined, 204, new HttpHeaders()));
    await envio.itensIniciados;
    montagem.fixture.detectChanges();
    const botao = botaoDoRodape(montagem.fixture);
    expect(botao.textContent).toContain('Salvando…');
    expect(botao.disabled).toBe(true);
    expect(botao.textContent).not.toContain('Repetir a gravação');
    envio.itens.next(errorResult(mockProblemDetails({ status: 503 })));
    await envio.resultado;
    montagem.fixture.detectChanges();
    expect(botaoDoRodape(montagem.fixture).textContent).toContain('Repetir a gravação');
  });
});
