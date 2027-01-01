import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { esperarUmTurno, ligarRelogioControlado, passarOTempo } from '@uniplus/shared-testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  assentar,
  botaoComTexto,
  escolher,
  provedoresDosDialogos,
  textoDe,
} from '../dialogos.testing';
import { PROCESSO } from '../bancas.testing';
import { EscolhaDaPessoaComponent } from './escolha-da-pessoa.component';
import {
  BANCA_DA_PESSOA,
  PESSOA_ESCOLHIVEL,
  PORTARIA,
  ROTA_DAS_PORTARIAS,
  ROTA_DA_PORTARIA,
  pessoaDaPortaria,
} from './portaria.testing';

const OUTRA = { ...PORTARIA, id: 'outra', numero: '13/2027' };
const ROTA_DA_OUTRA = `${ROTA_DAS_PORTARIAS}/${OUTRA.id}`;
const ERRO = [null, { status: 500, statusText: 'Internal Server Error' }] as const;

describe('EscolhaDaPessoaComponent', () => {
  let fixture: ComponentFixture<EscolhaDaPessoaComponent>;
  let http: HttpTestingController;
  const portaria = new FormControl('', { nonNullable: true });
  const pessoa = new FormControl('', { nonNullable: true });

  const situacaoDaTentativa = (): string =>
    (fixture.nativeElement as HTMLElement)
      .querySelector('ui-situacao-da-nova-tentativa')
      ?.textContent?.trim() ?? '';

  /** Roda os efeitos sem esperar a estabilidade: há leitura pendente. */
  async function avancar(): Promise<void> {
    fixture.detectChanges();
    TestBed.tick();
    await esperarUmTurno();
  }

  /** Roda os efeitos e o relógio controlado até a próxima leitura pendente aparecer. */
  async function avancarNoRelogio(): Promise<void> {
    fixture.detectChanges();
    await passarOTempo(0);
    fixture.detectChanges();
  }

  async function montar(portarias: readonly unknown[], semEstas: string[] = []): Promise<void> {
    portaria.reset();
    pessoa.reset();
    TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(EscolhaDaPessoaComponent);
    const entradas = {
      processoId: PROCESSO,
      analiseId: 'a1',
      bancaId: 'montada',
      portaria,
      pessoa,
      semEstas,
    };
    Object.entries(entradas).forEach(([nome, valor]) => fixture.componentRef.setInput(nome, valor));
    await avancar();
    const lista = http.expectOne((pedido) => pedido.url === ROTA_DAS_PORTARIAS);
    expect(lista.request.params.get('analiseId')).toBe('a1');
    lista.flush(portarias);
    await avancar();
  }

  async function responderPessoas(pessoas: readonly unknown[]): Promise<void> {
    TestBed.tick();
    http.expectOne(ROTA_DA_PORTARIA).flush({ ...PORTARIA, pessoas });
    await assentar(fixture);
  }

  const opcoesDePessoa = () =>
    [...(fixture.nativeElement as HTMLElement).querySelectorAll('select')][1]?.textContent ?? '';

  afterEach(() => http.verify());

  it('escolhe a única portaria e oferece só quem pode entrar na banca', async () => {
    await montar([PORTARIA]);
    await responderPessoas([
      PESSOA_ESCOLHIVEL,
      pessoaDaPortaria({ id: 'pessoa-2', nome: 'Pessoa Recusada' }),
      { ...PESSOA_ESCOLHIVEL, id: 'pessoa-3', nome: 'Pessoa Retirada', retiradaEm: '2027-01-01' },
    ]);

    expect(portaria.value).toBe(PORTARIA.id);
    expect(opcoesDePessoa()).toContain('Fernanda Teste');
    expect(opcoesDePessoa()).not.toContain('Recusada');
    expect(opcoesDePessoa()).not.toContain('Retirada');
    expect(fixture.componentInstance.nomeDa(PESSOA_ESCOLHIVEL.id)).toBe('Fernanda Teste');
  });

  it('com mais de uma portaria, só lê as pessoas depois da escolha', async () => {
    await montar([PORTARIA, OUTRA]);
    http.expectNone(ROTA_DA_PORTARIA);

    portaria.setValue(PORTARIA.id);
    await avancar();
    await responderPessoas([PESSOA_ESCOLHIVEL]);

    await escolher(fixture, 'Pessoa', PESSOA_ESCOLHIVEL.id);
    expect(pessoa.value).toBe(PESSOA_ESCOLHIVEL.id);
  });

  it('de quem se escolhe, mostra as outras bancas e os horários, sem a que se monta', async () => {
    const montada = { ...BANCA_DA_PESSOA, bancaId: 'montada', nome: 'Banca montada' };
    const semHorario = { ...BANCA_DA_PESSOA, bancaId: 'b2', nome: 'Banca B' };
    const bancas = [montada, BANCA_DA_PESSOA, { ...semHorario, periodosDeTrabalho: [] }];
    await montar([PORTARIA]);
    await responderPessoas([{ ...PESSOA_ESCOLHIVEL, bancas }]);
    expect(textoDe(fixture)).not.toContain('Outras bancas');

    await escolher(fixture, 'Pessoa', PESSOA_ESCOLHIVEL.id);

    expect(textoDe(fixture)).toContain(
      'Banca A (Titular, Presidência): chamada 1, de 25/01/2027 às 08:00 a 25/01/2027 às 12:00.',
    );
    expect(textoDe(fixture)).toContain('Banca B (Titular, Presidência): sem horário cadastrado.');
    expect(textoDe(fixture)).not.toContain('Banca montada');
  });

  it('não oferece quem foi excluído e explica por que não há ninguém', async () => {
    await montar([PORTARIA], [PESSOA_ESCOLHIVEL.id]);
    await responderPessoas([PESSOA_ESCOLHIVEL]);

    expect(textoDe(fixture)).toContain('Ninguém desta portaria pode ser escolhido');
  });

  describe('com relógio controlado', () => {
    beforeEach(() => ligarRelogioControlado());
    afterEach(() => vi.useRealTimers());

    it('a primeira falha da portaria nova não é anunciada como nova tentativa repetida', async () => {
      await montar([PORTARIA, OUTRA]);
      portaria.setValue(PORTARIA.id);
      await avancarNoRelogio();
      http.expectOne(ROTA_DA_PORTARIA).flush(...ERRO);
      await avancarNoRelogio();

      botaoComTexto(fixture, 'Tentar novamente').click();
      await avancarNoRelogio();
      const tentativaDaAntiga = http.expectOne(ROTA_DA_PORTARIA);

      portaria.setValue(OUTRA.id);
      await avancarNoRelogio();
      if (!tentativaDaAntiga.cancelled) tentativaDaAntiga.flush(...ERRO);
      http.expectOne(ROTA_DA_OUTRA).flush(...ERRO);
      await avancarNoRelogio();

      expect(textoDe(fixture)).not.toContain('também falhou');
      expect(situacaoDaTentativa()).toBe('');

      botaoComTexto(fixture, 'Tentar novamente').click();
      await avancarNoRelogio();
      http.expectOne(ROTA_DA_OUTRA).flush({ ...OUTRA, pessoas: [PESSOA_ESCOLHIVEL] });
      await avancarNoRelogio();
      expect(opcoesDePessoa()).toContain('Fernanda Teste');
    });
  });

  it('avisa quando nenhuma portaria cobre a análise', async () => {
    await montar([]);
    await assentar(fixture);

    expect(textoDe(fixture)).toContain('Nenhuma portaria para esta análise');
  });
});
