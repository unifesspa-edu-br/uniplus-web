import { HttpTestingController } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AceitesPendentes, PERMISSAO } from '@uniplus/shared-auth/bootstrap';
import { beforeEach, expect, it } from 'vitest';
import { composicao, designacao, PRESIDENCIA, ROTA_DA_BANCA_DA_FASE } from './bancas.testing';
import { abrirBanca, assentar, provedoresDaBanca, textoDe } from './dialogos.testing';

const ROTA_DA_COMPOSICAO = `${ROTA_DA_BANCA_DA_FASE}/composicao`;
const dados = composicao([designacao({ designacaoId: 'p', ...PRESIDENCIA })]);
const aceitesRegistrados = signal(0);

beforeEach(() => {
  aceitesRegistrados.set(0);
  TestBed.configureTestingModule({
    providers: [
      ...provedoresDaBanca(() => [PERMISSAO.selecao.bancasDesignar]),
      { provide: AceitesPendentes, useValue: { solicitar: () => undefined, aceitesRegistrados } },
    ],
  });
});

it('lê de novo a composição recusada quando a pessoa aceita o termo', async () => {
  const http = TestBed.inject(HttpTestingController);
  const fixture = await abrirBanca(http, { title: 'Termo pendente', status: 403 }, 403);
  expect(textoDe(fixture)).toContain('Acesso negado');

  aceitesRegistrados.set(1);
  await assentar(fixture);
  http.expectOne(ROTA_DA_COMPOSICAO).flush(dados);
  await assentar(fixture);

  expect(textoDe(fixture)).not.toContain('Acesso negado');
  expect(fixture.nativeElement.querySelector('table')).not.toBeNull();
});

it('não repete a leitura que já tinha dado certo', async () => {
  const http = TestBed.inject(HttpTestingController);
  const fixture = await abrirBanca(http, dados);

  aceitesRegistrados.set(1);
  await assentar(fixture);

  http.expectNone(ROTA_DA_COMPOSICAO);
});
