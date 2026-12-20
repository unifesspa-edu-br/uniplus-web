import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { PERMISSAO } from '@uniplus/shared-auth/bootstrap';
import { EstadoDaDesignacaoNaBancaCodigo } from '@uniplus/shared-data/selecao';
import { ConfirmDialogComponent } from '@uniplus/shared-ui/components';
import { beforeEach, expect, it } from 'vitest';
import { composicao, designacao, PRESIDENCIA, ROTA_DA_BANCA_DA_FASE } from './bancas.testing';
import { abrirBanca, assentar, clicar, provedoresDaBanca } from './dialogos.testing';
import { ConfirmarComposicaoDialogComponent } from './confirmar-composicao-dialog.component';
import { RevogarDesignacaoDialogComponent } from './revogar-designacao-dialog.component';

const montagem = designacao({
  designacaoId: 'm',
  estado: { codigo: EstadoDaDesignacaoNaBancaCodigo.EM_MONTAGEM, rotulo: 'Em montagem' },
});
const titular = designacao({ designacaoId: 'p', ...PRESIDENCIA });
const substituicao = {
  id: 's',
  designacaoSubstituidaId: 'p',
  designacaoSubstitutaId: 'm',
  iniciadaEm: '2027-02-01T11:00:00Z',
  encerradaEm: '2027-03-01T11:00:00Z',
  registradaEm: '2027-01-20T11:00:00Z',
};

beforeEach(() =>
  TestBed.configureTestingModule({
    providers: provedoresDaBanca(() => [PERMISSAO.selecao.bancasDesignar]),
  }),
);

it('bloqueia confirmação sem integrantes em montagem', async () => {
  const fixture = await abrirBanca(TestBed.inject(HttpTestingController), composicao([titular]));
  await clicar(fixture, 'Confirmar composição');
  const dialogo = fixture.debugElement.query(By.directive(ConfirmarComposicaoDialogComponent))
    .componentInstance as ConfirmarComposicaoDialogComponent;
  expect(dialogo.aberto()).toBe(false);
});

it('abre confirmação com integrantes em montagem', async () => {
  const fixture = await abrirBanca(TestBed.inject(HttpTestingController), composicao([montagem]));
  await clicar(fixture, 'Confirmar composição');
  const dialogo = fixture.debugElement.query(By.directive(ConfirmarComposicaoDialogComponent))
    .componentInstance as ConfirmarComposicaoDialogComponent;
  expect(dialogo.aberto()).toBe(true);
});

it.each(['Revogar', 'Encerrar antes do prazo'])(
  'bloqueia %s durante uma retirada e abre após o término',
  async (acao) => {
    const http = TestBed.inject(HttpTestingController);
    const dados = composicao([montagem, titular], [substituicao]);
    const fixture = await abrirBanca(http, dados);
    await clicar(fixture, 'Retirar');
    const pendente = http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/designacoes/m`);
    await clicar(fixture, acao);
    verificarDialogo(fixture, acao, false);
    await concluirRetirada(fixture, http, pendente, dados);
    await clicar(fixture, acao);
    verificarDialogo(fixture, acao, true);
  },
);

function verificarDialogo(
  fixture: Awaited<ReturnType<typeof abrirBanca>>,
  acao: string,
  aberto: boolean,
): void {
  if (acao === 'Revogar') {
    const dialogo = fixture.debugElement.query(By.directive(RevogarDesignacaoDialogComponent))
      .componentInstance as RevogarDesignacaoDialogComponent;
    expect(dialogo.designacao() !== null).toBe(aberto);
  } else {
    const dialogo = fixture.debugElement.query(By.directive(ConfirmDialogComponent))
      .componentInstance as ConfirmDialogComponent;
    expect(dialogo.visible()).toBe(aberto);
  }
}

async function concluirRetirada(
  fixture: Awaited<ReturnType<typeof abrirBanca>>,
  http: HttpTestingController,
  pendente: TestRequest,
  dados: ReturnType<typeof composicao>,
): Promise<void> {
  pendente.flush(null);
  await assentar(fixture);
  http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/composicao`).flush(dados);
  await assentar(fixture);
}
