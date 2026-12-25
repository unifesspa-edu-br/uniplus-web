import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';

import { BancasDoProcessoComponent } from './bancas-do-processo.component';
import { BANCA_DA_FASE, FASE, PROCESSO, processoComBancas } from './bancas.testing';
import { analiseComBancas, LISTA } from './cadastro/cadastro-das-bancas.testing';
import { assentar, provedoresDaBanca, textoDe } from './dialogos.testing';

const DO_PROCESSO = `/api/selecao/processos-seletivos/${PROCESSO}/analises-com-bancas`;

const CONCEDIDAS: readonly string[] = [
  PERMISSAO.selecao.bancasConsultar,
  PERMISSAO.selecao.bancasDesignar,
];

const ANALISE_DO_PROCESSO = {
  fase: { id: FASE, codigo: 'HABILITACAO', nome: 'Habilitação', organizadaEmChamadas: true },
  etapa: null,
  unidade: { sigla: 'CEPS', nome: 'Centro de Processos Seletivos' },
  bancaDeclaradaId: BANCA_DA_FASE,
  rotulo: 'Banca de heteroidentificação',
  categorias: [],
  modalidades: ['LB_PPI'],
  bancas: [{ bancaId: BANCA_DA_FASE, numero: 1 }],
};

/** Quem cuida das bancas sem configurar o processo o recebe sem cronograma e sem etapas. */
describe('BancasDoProcessoComponent, conta que não configura o processo', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        ...provedoresDaBanca(() => CONCEDIDAS),
        provideRouter([]),
        {
          provide: PermissoesService,
          useValue: { estado: () => 'carregada', temAlguma: () => true },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function montar() {
    const fixture = TestBed.createComponent(BancasDoProcessoComponent);
    const processo = { ...processoComBancas(), cronogramaFases: [], etapas: [] };
    fixture.componentRef.setInput('processo', processo);
    fixture.detectChanges();
    TestBed.tick();
    http.expectOne(DO_PROCESSO).flush({ analises: [ANALISE_DO_PROCESSO] });
    // A aba só desenha o cadastro na tarefa seguinte à resposta; `whenStable` esperaria os
    // pedidos que o cadastro abre.
    await new Promise((resolver) => setTimeout(resolver));
    TestBed.tick();
    return fixture;
  }

  it('monta o cadastro de cada análise só com as consultas das bancas', async () => {
    const fixture = await montar();

    http.expectOne((pedido) => pedido.url.endsWith('/tipos-ato')).flush([]);
    http.expectOne((pedido) => pedido.url.endsWith('/portarias')).flush([]);
    const daFase = http.match(LISTA);
    daFase.forEach((pedido) => pedido.flush({ analises: [analiseComBancas()] }));
    await assentar(fixture);

    expect(daFase.length).toBeGreaterThan(0);
    expect(textoDe(fixture)).toContain('Banca de heteroidentificação — Habilitação');
    expect(textoDe(fixture)).toContain('Composição e forma de decidir');
    expect(textoDe(fixture)).not.toContain('Nenhuma banca declarada');
  });
});
