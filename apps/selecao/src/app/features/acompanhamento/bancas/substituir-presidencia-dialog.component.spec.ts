import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';

import { PRESIDENCIA, ROTA_DA_BANCA_DA_FASE, VICE, composicao, designacao } from './bancas.testing';
import {
  LOCAL_DA_FASE,
  assentar,
  clicar,
  escolher,
  escrever,
  provedoresDosDialogos,
  recusar,
  textoDe,
} from './dialogos.testing';
import { SubstituirPresidenciaDialogComponent } from './substituir-presidencia-dialog.component';

const ROTA = `${ROTA_DA_BANCA_DA_FASE}/substituicoes`;

const COMPOSICAO = composicao([
  designacao({ designacaoId: 'a', nome: 'Betina Teste', ...PRESIDENCIA }),
  designacao({ designacaoId: 'b', nome: 'Caio Teste', ...VICE }),
]);

describe('SubstituirPresidenciaDialogComponent', () => {
  let fixture: ComponentFixture<SubstituirPresidenciaDialogComponent>;
  let http: HttpTestingController;
  let atualizacoes = 0;

  async function montar(): Promise<void> {
    atualizacoes = 0;
    TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(SubstituirPresidenciaDialogComponent);
    fixture.componentRef.setInput('local', LOCAL_DA_FASE);
    fixture.componentRef.setInput('composicao', COMPOSICAO);
    fixture.componentInstance.atualizar.subscribe(() => atualizacoes++);
    fixture.componentInstance.aberto.set(true);
    fixture.detectChanges();
    await assentar(fixture);
  }

  async function preencher(): Promise<void> {
    await escolher(fixture, 'Quem será substituído', 'a');
    await escolher(fixture, 'Quem substitui', 'b');
    await escrever(fixture, 'Início da substituição', '2027-03-01T08:00');
    await escrever(fixture, 'Fim da substituição', '2027-03-15T18:00');
    await escrever(fixture, 'Motivo', ' Licença médica ');
  }

  afterEach(() => http.verify());

  it('oferece as pessoas da composição, com função e titularidade', async () => {
    await montar();

    expect(textoDe(fixture)).toContain('Betina Teste (Presidência, Titular)');
    expect(textoDe(fixture)).toContain('Caio Teste (Vice-presidência, Titular)');
  });

  it('registra a substituição com o período no fuso institucional e a chave de idempotência', async () => {
    await montar();
    await preencher();

    await clicar(fixture, 'Registrar substituição');
    const req = http.expectOne(ROTA);
    req.flush('01960000-0000-7000-0000-0000000000e1', { status: 201, statusText: 'Created' });
    await assentar(fixture);

    expect(req.request.headers.get('Idempotency-Key')).toBeTruthy();
    expect(req.request.body).toEqual({
      designacaoSubstituidaId: 'a',
      designacaoSubstitutaId: 'b',
      inicio: '2027-03-01T08:00:00-03:00',
      fim: '2027-03-15T18:00:00-03:00',
      motivo: 'Licença médica',
    });
    expect(fixture.componentInstance.aberto()).toBe(false);
    expect(atualizacoes).toBe(1);
  });

  it('não envia com campo vazio e diz o que falta junto de cada campo', async () => {
    await montar();

    await clicar(fixture, 'Registrar substituição');

    http.expectNone(ROTA);
    expect(textoDe(fixture)).toContain('Escolha quem será substituído.');
    expect(textoDe(fixture)).toContain('Informe o motivo da substituição.');
  });

  it('põe a recusa de quem substitui junto do campo e a do período no aviso do diálogo', async () => {
    await montar();
    await preencher();

    await clicar(fixture, 'Registrar substituição');
    recusar(http.expectOne(ROTA), 422, [
      'uniplus.selecao.banca.substituta_nao_e_suplente',
      'uniplus.selecao.banca.periodo_sobreposto',
    ]);
    await assentar(fixture);

    expect(textoDe(fixture)).toContain('Quem substitui precisa ser suplente da banca');
    expect(textoDe(fixture)).toContain('O período se sobrepõe ao de outra substituição');
    expect(fixture.componentInstance.aberto()).toBe(true);
    expect(atualizacoes).toBe(1);
  });
});
