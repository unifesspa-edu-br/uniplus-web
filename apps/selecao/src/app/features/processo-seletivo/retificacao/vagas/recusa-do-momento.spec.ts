import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH, type PedidoDeRetificacao } from '@uniplus/shared-data/selecao';
import { expect, it } from 'vitest';
import { EnvioDaRetificacao } from '../envio-da-retificacao.service';
import { montarTelaComPublicacao } from './inventario-do-preenchimento.testing';

const mensagem = 'A regra do momento é necessária.';
const codigo = 'uniplus.selecao.preenchimento_das_vagas.regra_do_momento_obrigatoria';
const pedido: PedidoDeRetificacao = {
  motivo: 'Correção',
  documentoEditalId: 'documento',
  ato: {
    orgao: 'Reitoria',
    serie: '1',
    ano: 2027,
    dataDoAto: '2027-01-15',
    assinante: 'Reitoria',
    tipoAtoCodigo: 'PORTARIA',
  },
  configuracao: { formato: 'uniplus.selecao.configuracao', versaoFormato: 1 },
};
const problema = {
  type: 'about:blank',
  title: 'Recusado',
  status: 422,
  code: codigo,
  traceId: '',
  errors: [
    {
      field: '/preenchimentoDasVagas/regraDoMomentoDoRemanejamento',
      code: codigo,
      message: mensagem,
    },
  ],
};

function preparar() {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([apiResultInterceptor])),
      provideHttpClientTesting(),
      { provide: SELECAO_BASE_PATH, useValue: 'http://localhost:5000' },
    ],
  });
  return montarTelaComPublicacao(
    { ocupacao: 'DISPONIVEL', quadro: 'DISPONIVEL', momento: 'SEM_REGRA' },
    undefined,
    true,
  );
}

function recusar(http: HttpTestingController): void {
  http
    .expectOne('http://localhost:5000/api/selecao/processos-seletivos/processo/retificacoes')
    .flush(problema, {
      status: 422,
      statusText: 'Recusado',
      headers: { 'Content-Type': 'application/problem+json' },
    });
}

it('mostra no grupo do momento o texto recebido na recusa 422', async () => {
  const contexto = preparar();
  const envio = TestBed.inject(EnvioDaRetificacao).enviar('processo', pedido, 'v');
  const http = TestBed.inject(HttpTestingController);
  recusar(http);
  await envio;
  contexto.fixture.componentRef.setInput('recusas', contexto.publicacao.recusasDoPreenchimento());
  contexto.fixture.detectChanges();
  const grupo = contexto.fixture.nativeElement.querySelector(
    '[role="group"][aria-label="Momento do remanejamento"]',
  );
  expect(grupo.textContent).toContain(mensagem);
  http.verify();
});
