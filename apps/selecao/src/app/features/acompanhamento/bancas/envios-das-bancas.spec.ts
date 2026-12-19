import { HttpHeaders } from '@angular/common/http';
import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { apiFailure, apiOk } from '@uniplus/shared-core/http';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { of, Subject } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { CapacidadesNaBancaDoProcesso } from '../../../acesso/capacidades-na-banca.service';
import { EnviosDasBancas } from './envios-das-bancas';
import { designacao } from './bancas.testing';
import { LOCAL_DA_FASE } from './dialogos.testing';

const falha = apiFailure(
  { type: '', title: 'Falha', status: 503, code: 'falha', traceId: '' },
  503,
  new HttpHeaders(),
);

describe('EnviosDasBancas', () => {
  const sessao = signal({ pessoa: 'pessoa', token: 'primeiro' });
  const pessoa = computed(() => sessao().pessoa);
  let envios: EnviosDasBancas;
  beforeEach(() => {
    sessao.set({ pessoa: 'pessoa', token: 'primeiro' });
    TestBed.configureTestingModule({
      providers: [
        EnviosDasBancas,
        { provide: CapacidadesNaBancaDoProcesso, useValue: { pessoaDaSessao: pessoa } },
      ],
    });
    envios = TestBed.inject(EnviosDasBancas);
    TestBed.tick();
  });
  it('mantém o mesmo registro para a mesma banca e separa outras bancas', async () => {
    const primeira = envios.daBanca(LOCAL_DA_FASE);
    const outra = envios.daBanca({ ...LOCAL_DA_FASE, bancaId: 'outra' });
    await primeira.confirmacao.enviar(
      { pedido: { numeroDaPortaria: '123' }, emMontagem: 1 },
      null,
      () => of(falha),
    );
    expect(envios.daBanca(LOCAL_DA_FASE)).toBe(primeira);
    expect(outra.confirmacao.retido()).toBeNull();
  });
  it('descarta pedidos ao mudar de processo', async () => {
    const pedido = envios.daBanca(LOCAL_DA_FASE).confirmacao;
    await pedido.enviar({ pedido: { numeroDaPortaria: '123' }, emMontagem: 1 }, null, () =>
      of(falha),
    );
    envios.daBanca({ ...LOCAL_DA_FASE, processoId: 'outro' });
    expect(envios.daBanca(LOCAL_DA_FASE).confirmacao).not.toBe(pedido);
  });
  it('descarta ao trocar de pessoa, mas conserva para a mesma pessoa', () => {
    const pedido = envios.daBanca(LOCAL_DA_FASE);
    sessao.set({ pessoa: 'pessoa', token: 'renovado' });
    TestBed.tick();
    expect(envios.daBanca(LOCAL_DA_FASE)).toBe(pedido);
    sessao.set({ pessoa: 'outra', token: 'novo' });
    TestBed.tick();
    expect(envios.daBanca(LOCAL_DA_FASE)).not.toBe(pedido);
  });
  it('atualiza um computed montado ao trocar de processo e de pessoa', () => {
    const local = signal(LOCAL_DA_FASE);
    const atual = computed(() => envios.daBanca(local()));
    const primeira = atual();
    local.set({ ...LOCAL_DA_FASE, processoId: 'outro' });
    expect(atual()).not.toBe(primeira);
    local.set(LOCAL_DA_FASE);
    expect(atual()).not.toBe(primeira);
    const anterior = atual();
    sessao.set({ pessoa: 'outra', token: 'novo' });
    TestBed.tick();
    expect(atual()).not.toBe(anterior);
  });
  it('descarta o pedido anterior quando o efeito observa a troca de pessoa', async () => {
    const anterior = envios.daBanca(LOCAL_DA_FASE);
    await anterior.confirmacao.enviar(
      { pedido: { numeroDaPortaria: '123' }, emMontagem: 1 },
      null,
      () => of(falha),
    );
    sessao.set({ pessoa: 'outra', token: 'novo' });
    TestBed.tick();
    const atual = envios.daBanca(LOCAL_DA_FASE);
    expect(atual).not.toBe(anterior);
    expect(anterior.confirmacao.retido()).toBeNull();
    expect(envios.daBanca(LOCAL_DA_FASE)).toBe(atual);
  });
  it('descarta o pedido retido e renova sua chave', async () => {
    const pedido = envios.daBanca(LOCAL_DA_FASE).confirmacao;
    const chaves: (string | null)[] = [];
    const enviar = () =>
      pedido.enviar({ pedido: { numeroDaPortaria: '123' }, emMontagem: 1 }, null, (contexto) => {
        chaves.push(contexto.get(IDEMPOTENCY_KEY_TOKEN));
        return of(falha);
      });
    await enviar();
    envios.descartar();
    expect(pedido.retido()).toBeNull();
    await enviar();
    expect(chaves[0]).toBeTruthy();
    expect(chaves[1]).not.toBe(chaves[0]);
  });
  it('ignora resposta tardia após descarte por troca de pessoa', async () => {
    const anterior = envios.daBanca(LOCAL_DA_FASE).confirmacao;
    const resposta = new Subject<ReturnType<typeof apiOk>>();
    const envio = anterior.envio.enviar(null, () => resposta);
    sessao.set({ pessoa: 'outra', token: 'novo' });
    TestBed.tick();
    const atual = envios.daBanca(LOCAL_DA_FASE).confirmacao;
    resposta.next(apiOk(null, 200, new HttpHeaders()));
    resposta.complete();
    expect(await envio).toBe(false);
    expect(atual).not.toBe(anterior);
    expect(atual.envio.recusa()).toBeNull();
  });
  it('mantém pedidos e chaves de revogação separados por alvo', async () => {
    const banca = envios.daBanca(LOCAL_DA_FASE);
    const primeiro = banca.revogacao('primeiro');
    const segundo = banca.revogacao('segundo');
    const chaves: (string | null)[] = [];
    for (const [pedido, alvo] of [
      [primeiro, designacao({ designacaoId: 'primeiro', nome: 'Fernanda Teste' })],
      [segundo, designacao({ designacaoId: 'segundo', nome: 'Pessoa Teste' })],
    ] as const)
      await pedido.enviar(alvo, null, (contexto) => {
        chaves.push(contexto.get(IDEMPOTENCY_KEY_TOKEN));
        return of(falha);
      });
    expect(banca.revogacao('primeiro')).toBe(primeiro);
    expect(segundo).not.toBe(primeiro);
    expect(primeiro.retido()?.nome).toBe('Fernanda Teste');
    expect(segundo.retido()?.nome).toBe('Pessoa Teste');
    expect(chaves[0]).toBeTruthy();
    expect(chaves[1]).not.toBe(chaves[0]);
  });
});
