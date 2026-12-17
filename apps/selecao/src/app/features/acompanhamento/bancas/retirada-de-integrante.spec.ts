import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { PermissoesService, UserContextService } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { EstadoDaDesignacaoNaBancaCodigo, SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';

import { BancaDoProcessoComponent } from './banca-do-processo.component';
import { ROTA_DA_BANCA_DA_FASE, composicao, designacao, PRESIDENCIA } from './bancas.testing';
import { LOCAL_DA_FASE, assentar, clicar, recusar, textoDe } from './dialogos.testing';

const EM_MONTAGEM = {
  estado: { codigo: EstadoDaDesignacaoNaBancaCodigo.EM_MONTAGEM, rotulo: 'Em montagem' },
  portaria: null,
};

describe('BancaDoProcessoComponent — retirada de quem está em montagem', () => {
  let fixture: ComponentFixture<BancaDoProcessoComponent>;
  let http: HttpTestingController;
  let concedidas: string[];

  const COMPOSICAO = composicao([
    designacao({ designacaoId: 'a', nome: 'Betina Teste', ...PRESIDENCIA }),
    designacao({ designacaoId: 'b', nome: 'Caio Teste', ...EM_MONTAGEM }),
  ]);

  async function abrir(): Promise<void> {
    fixture = TestBed.createComponent(BancaDoProcessoComponent);
    fixture.componentRef.setInput('banca', { nome: 'Banca A', recorte: [], local: LOCAL_DA_FASE });
    fixture.componentRef.setInput('idBase', 'banca-a');
    fixture.detectChanges();
    await clicar(fixture, 'Banca A');
    http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/composicao`).flush(COMPOSICAO);
    await assentar(fixture);
  }

  beforeEach(() => {
    concedidas = ['selecao:bancas:consultar', 'selecao:bancas:designar'];
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
        { provide: UserContextService, useValue: { user: () => ({ emissor: 'e' }) } },
        {
          provide: PermissoesService,
          useValue: {
            temAlguma: (...codigos: string[]) => codigos.some((c) => concedidas.includes(c)),
          },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('só oferece as ações a quem pode designar', async () => {
    concedidas = ['selecao:bancas:consultar'];
    await abrir();

    expect(textoDe(fixture)).not.toContain('Incluir integrante');
    expect(textoDe(fixture)).not.toContain('Retirar');
  });

  it('oferece retirar só de quem está em montagem e confirmar só quando há alguém a confirmar', async () => {
    await abrir();

    const retirar = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button'),
    ).filter((botao) => botao.textContent?.includes('Retirar'));
    expect(retirar).toHaveLength(1);
    expect(retirar[0].textContent).toContain('Caio Teste');
  });

  it('oferece revogar só de quem está designado e abre a confirmação antes de enviar', async () => {
    await abrir();

    const revogar = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('td button'),
    ).filter((botao) => botao.textContent?.includes('Revogar'));
    expect(revogar).toHaveLength(1);
    expect(revogar[0].textContent).toContain('Betina Teste');

    await clicar(fixture, 'Revogar');

    expect(textoDe(fixture)).toContain('Revogar a designação de Betina Teste?');
    http.expectNone(`${ROTA_DA_BANCA_DA_FASE}/designacoes/a/revogacao`);
  });

  it('retira, avisa na região de leitura e lê a composição de novo', async () => {
    await abrir();

    await clicar(fixture, 'Retirar');
    const req = http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/designacoes/b`);
    req.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(fixture);
    http
      .expectOne(`${ROTA_DA_BANCA_DA_FASE}/composicao`)
      .flush(composicao([COMPOSICAO.designacoes[0]]));
    await assentar(fixture);

    expect(req.request.method).toBe('DELETE');
    expect(req.request.headers.has('Idempotency-Key')).toBe(false);
    const avisos = TestBed.inject(NotificationService).notifications();
    expect(avisos.map((aviso) => aviso.title)).toContain('Pessoa retirada da composição');
    expect(textoDe(fixture)).not.toContain('Caio Teste');
  });

  it('explica a recusa da retirada e lê a composição de novo', async () => {
    await abrir();

    await clicar(fixture, 'Retirar');
    recusar(http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/designacoes/b`), 409, [
      'uniplus.selecao.banca.designacao_ja_registrada',
    ]);
    await assentar(fixture);
    http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/composicao`).flush(COMPOSICAO);

    const avisos = TestBed.inject(NotificationService).notifications();
    expect(avisos.some((aviso) => aviso.detail?.includes('já foi confirmada'))).toBe(true);
  });
});
