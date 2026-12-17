import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';

import { ROTA_DA_BANCA_DA_FASE, designacao } from './bancas.testing';
import {
  LOCAL_DA_FASE,
  assentar,
  clicar,
  provedoresDosDialogos,
  recusar,
  textoDe,
} from './dialogos.testing';
import { RevogarDesignacaoDialogComponent } from './revogar-designacao-dialog.component';

const ROTA = `${ROTA_DA_BANCA_DA_FASE}/designacoes/a/revogacao`;

describe('RevogarDesignacaoDialogComponent', () => {
  let fixture: ComponentFixture<RevogarDesignacaoDialogComponent>;
  let http: HttpTestingController;
  let atualizacoes = 0;

  async function montar(): Promise<void> {
    atualizacoes = 0;
    TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(RevogarDesignacaoDialogComponent);
    fixture.componentRef.setInput('local', LOCAL_DA_FASE);
    fixture.componentInstance.atualizar.subscribe(() => atualizacoes++);
    fixture.componentInstance.designacao.set(
      designacao({ designacaoId: 'a', nome: 'Betina Teste' }),
    );
    fixture.detectChanges();
    await assentar(fixture);
  }

  afterEach(() => http.verify());

  it('diz o que a revogação faz antes de pedir a confirmação', async () => {
    await montar();

    expect(textoDe(fixture)).toContain('Revogar a designação de Betina Teste?');
    expect(textoDe(fixture)).toContain('não pode ser desfeita');
    expect(textoDe(fixture)).toContain('sem aprovação');
  });

  it('revoga com a chave de idempotência, avisa e fecha', async () => {
    await montar();

    await clicar(fixture, 'Revogar designação');
    const req = http.expectOne(ROTA);
    req.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(fixture);

    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('Idempotency-Key')).toBeTruthy();
    expect(fixture.componentInstance.designacao()).toBeNull();
    expect(atualizacoes).toBe(1);
  });

  it('explica a recusa e mantém o diálogo aberto', async () => {
    await montar();

    await clicar(fixture, 'Revogar designação');
    recusar(http.expectOne(ROTA), 409, ['uniplus.selecao.banca.designacao_ja_revogada']);
    await assentar(fixture);

    expect(textoDe(fixture)).toContain('Esta designação já foi revogada.');
    expect(fixture.componentInstance.designacao()).not.toBeNull();
    expect(atualizacoes).toBe(1);
  });

  it('cancelar fecha sem enviar nada', async () => {
    await montar();

    await clicar(fixture, 'Cancelar');

    http.expectNone(ROTA);
    expect(fixture.componentInstance.designacao()).toBeNull();
  });
});
