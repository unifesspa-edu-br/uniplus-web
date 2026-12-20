import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { PERMISSAO } from '@uniplus/shared-auth/bootstrap';
import { NotificationService } from '@uniplus/shared-core/notifications';

import { BancaDoProcessoComponent } from './banca-do-processo.component';
import { PRESIDENCIA, ROTA_DA_BANCA_DA_FASE, VICE, composicao, designacao } from './bancas.testing';
import {
  abrirBanca,
  assentar,
  clicar,
  provedoresDaBanca,
  recusar,
  textoDe,
} from './dialogos.testing';

const DESIGNACOES = [
  designacao({ designacaoId: 'a', nome: 'Betina Teste', ...PRESIDENCIA }),
  designacao({ designacaoId: 'b', nome: 'Caio Teste', ...VICE }),
];

const SUBSTITUICAO = {
  id: 's1',
  designacaoSubstituidaId: 'a',
  designacaoSubstitutaId: 'b',
  iniciadaEm: '2027-02-01T11:00:00Z',
  encerradaEm: '2027-03-01T11:00:00Z',
  registradaEm: '2027-01-20T11:00:00Z',
};

const ROTA_DO_FIM = `${ROTA_DA_BANCA_DA_FASE}/substituicoes/s1/antecipacao-do-fim`;

describe('BancaDoProcessoComponent — substituição da presidência', () => {
  let fixture: ComponentFixture<BancaDoProcessoComponent>;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: provedoresDaBanca(() => [
        PERMISSAO.selecao.bancasConsultar,
        PERMISSAO.selecao.bancasDesignar,
      ]),
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const avisos = (): readonly (string | undefined)[] =>
    TestBed.inject(NotificationService)
      .notifications()
      .map((aviso) => aviso.title);

  it('só deixa registrar substituição depois que há quem substituir e quem ser substituído', async () => {
    fixture = await abrirBanca(http, composicao([]));

    const botao = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button'),
    ).find((item) => item.textContent?.includes('Registrar substituição da presidência'));
    expect(botao?.getAttribute('aria-disabled')).toBe('true');
    expect(textoDe(fixture)).toContain(
      'Confirme a composição da banca antes de registrar a substituição da presidência.',
    );
  });

  it('pede confirmação antes de encerrar a substituição, e não envia se a pessoa cancelar', async () => {
    fixture = await abrirBanca(http, composicao(DESIGNACOES, [SUBSTITUICAO]));

    await clicar(fixture, 'Encerrar antes do prazo');
    expect(textoDe(fixture)).toContain(
      'Encerrar agora a substituição de Betina Teste por Caio Teste?',
    );
    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-cancel"]')
      ?.click();
    await assentar(fixture);

    http.expectNone(ROTA_DO_FIM);
    expect(fixture.componentInstance['encerrando']()).toBeNull();
  });

  it('encerra a substituição sem corpo e com chave, avisa e lê a composição de novo', async () => {
    fixture = await abrirBanca(http, composicao(DESIGNACOES, [SUBSTITUICAO]));

    await clicar(fixture, 'Encerrar antes do prazo');
    await clicar(fixture, 'Encerrar substituição');
    const req = http.expectOne(ROTA_DO_FIM);
    req.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(fixture);
    http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/composicao`).flush(composicao(DESIGNACOES));
    await assentar(fixture);

    expect(req.request.body).toBeNull();
    expect(req.request.headers.get('Idempotency-Key')).toBeTruthy();
    expect(avisos()).toContain('Substituição encerrada antes do prazo');
  });

  it('explica a recusa ao encerrar a substituição', async () => {
    fixture = await abrirBanca(http, composicao(DESIGNACOES, [SUBSTITUICAO]));

    await clicar(fixture, 'Encerrar antes do prazo');
    await clicar(fixture, 'Encerrar substituição');
    recusar(http.expectOne(ROTA_DO_FIM), 409, ['uniplus.selecao.banca.substituicao_sem_efeito']);
    await assentar(fixture);
    http.expectOne(`${ROTA_DA_BANCA_DA_FASE}/composicao`).flush(composicao(DESIGNACOES));

    expect(avisos()).toContain('Não foi possível encerrar a substituição');
  });

  it('não oferece encerrar a substituição que já terminou', async () => {
    const terminada = { ...SUBSTITUICAO, encerradaEm: '2027-02-02T11:00:00Z' };
    fixture = await abrirBanca(http, composicao(DESIGNACOES, [terminada]));

    expect(textoDe(fixture)).not.toContain('Encerrar antes do prazo');
  });
});
