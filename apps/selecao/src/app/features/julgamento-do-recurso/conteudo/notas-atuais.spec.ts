import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { ConteudoDoRecursoComponent } from './conteudo-do-recurso.component';
import type { NotaAtual } from './notas-atuais';

const edicao = {
  edicao: '2025',
  situacao: { rotulo: 'Comparada' },
  valor: 600,
  valorSemAcrescimo: 600,
  usada: true,
  motivoDaEscolha: null,
  areaDoDesempate: null,
  zeroPorAusencia: false,
  causas: [],
  notasDasAreas: [{ area: { codigo: 'REDACAO', rotulo: 'Redação' }, nota: 600, presente: true }],
};
const curso = { opcao: 1, nome: 'Curso fictício', eliminada: false, causas: [], edicoes: [edicao] };
const conteudo = {
  pessoa: {},
  recursos: [],
  resultadoContestado: {
    situacao: { rotulo: 'Sem parecer' },
    itensDoEdital: [],
    documentos: [],
    cursos: [curso, curso],
  },
};

describe('Publicação das notas atuais', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [ConteudoDoRecursoComponent],
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
      ],
    }),
  );

  it('publica uma nota por edição e área e limpa ao mudar o julgamento', async () => {
    const fixture = TestBed.createComponent(ConteudoDoRecursoComponent);
    const recebidas: NotaAtual[][] = [];
    fixture.componentInstance.notasAtuais.subscribe((notas) => recebidas.push(notas));
    for (const [campo, valor] of Object.entries({
      id: 'p',
      faseId: 'f',
      bancaId: 'b',
      julgamentoId: 'j',
    }))
      fixture.componentRef.setInput(campo, valor);
    fixture.detectChanges();
    TestBed.tick();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne((pedido) => pedido.url.endsWith('/j/conteudo')).flush(conteudo);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(recebidas.at(-1)).toEqual([
      { edicaoCodigo: '2025', areaCodigo: 'REDACAO', nota: 600, presente: true },
    ]);
    fixture.componentRef.setInput('julgamentoId', 'outro');
    fixture.detectChanges();
    TestBed.tick();
    expect(recebidas.at(-1)).toEqual([]);
    http
      .expectOne((pedido) => pedido.url.endsWith('/outro/conteudo'))
      .flush({ title: 'Sem acesso', status: 403 }, { status: 403, statusText: 'Erro' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(recebidas.at(-1)).toEqual([]);
    http.verify();
  });
});
