import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { FormulariosDoProcessoApi, SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { type ConteudoDoFormulario } from '@uniplus/shared-inscricao/formulario';

import { gravarFormulario } from './gravacao-do-formulario';
import { GravacaoDoProcesso } from './gravacao/gravacao-do-processo';
import { testarPendenciaDoPasso } from './gravacao/cenarios-de-pendencia.testing';

function configurarFormulario() {
  TestBed.configureTestingModule({
    providers: [
      GravacaoDoProcesso,
      { provide: SELECAO_BASE_PATH, useValue: '/api/selecao' },
      provideHttpClient(withInterceptors([apiResultInterceptor])),
      provideHttpClientTesting(),
    ],
  });
  return {
    gravacao: TestBed.inject(GravacaoDoProcesso),
    api: TestBed.inject(FormulariosDoProcessoApi),
  };
}

function conteudoInicial(): ConteudoDoFormulario {
  return {
    titulo: 'Inscrição',
    paginas: [],
    itens: [],
    termos: [],
    pressupostos: [],
    grupos: [],
  };
}

function criarDesejado(conteudo: ConteudoDoFormulario) {
  return {
    valoresDoDocumento: [],
    faseId: 'F1',
    obrigatorio: true,
    consequenciaDaFaltaDeEnvio: null,
    conteudo,
  };
}

testarPendenciaDoPasso(async () => {
  const { gravacao, api } = configurarFormulario();
  const conteudo = conteudoInicial();
  let desejado = criarDesejado(conteudo);
  return {
    http: TestBed.inject(HttpTestingController),
    quandoEstavel: () => Promise.resolve(),
    gravacao,
    rota: '/api/selecao/api/selecao/admin/processos-seletivos/p1/formularios/INSCRICAO',
    alterarRascunho: () => {
      desejado = { ...desejado, conteudo: { ...conteudo, titulo: 'Outro título' } };
    },
    iniciar: () =>
      gravarFormulario(
        { gravacao, api },
        { processoSeletivoId: 'p1', codigo: 'INSCRICAO' },
        null,
        desejado,
      ),
  };
});
