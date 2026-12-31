import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { AnaliseDasBancasComponent } from './analise-das-bancas.component';
import {
  ANALISE,
  BANCA,
  botaoDoPainel as botao,
  IDENTIFICACAO as identificacao,
  montarPainel,
  prepararPainel,
  textoDe,
} from './analise-das-bancas.testing';

describe('AnaliseDasBancasComponent', () => {
  let fixture: ComponentFixture<AnaliseDasBancasComponent>;

  async function montar(analise = ANALISE): Promise<HTMLElement> {
    fixture = await montarPainel(analise);
    return fixture.nativeElement as HTMLElement;
  }

  beforeEach(prepararPainel);

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('mostra a análise, as regras e os dados de cada banca, sem consultar nada', async () => {
    const raiz = await montar();

    expect(raiz.querySelector('h3')?.textContent).toBe('Homologação das inscrições');
    expect(textoDe(raiz)).toContain('Modalidades atendidas');
    expect(textoDe(raiz)).toContain('Banca de homologação das inscrições');
    expect(textoDe(raiz)).toContain('Sala de teste, bloco 1');
    expect(textoDe(raiz)).toContain('25/01/2027, 14:00');
    expect(textoDe(raiz)).toContain('Em funcionamento');
  });

  it('avisa que há só uma banca sem tirar ação alguma', async () => {
    const raiz = await montar({ ...ANALISE, faltaSegundaBanca: true });

    expect(textoDe(raiz)).toContain('pede duas ou mais bancas');
    expect(textoDe(raiz)).toContain('Cadastrar banca');
    expect(textoDe(raiz)).toContain('Alterar dados');
  });

  it('mostra se a discussão é gravada, incluindo o valor não informado', async () => {
    const entrevista = {
      duracaoEmMinutos: 30,
      toleranciaDeAtrasoDaPessoaCandidataEmMinutos: null,
      toleranciaDeAtrasoDaBancaEmMinutos: null,
      antecedenciaMinimaDeAvisoEmHoras: null,
      discussaoGravada: null,
      revisao: '"0"',
    };
    const raiz = await montar({ ...ANALISE, entrevista });
    expect(textoDe(raiz)).toContain('Discussão gravada: Sim');
    fixture.componentRef.setInput('analise', {
      ...ANALISE,
      entrevista: { ...entrevista, discussaoGravada: false },
    });
    await fixture.whenStable();
    expect(textoDe(raiz)).toContain('Discussão gravada: Não');
  });

  it('diz que o horário e o local não foram informados', async () => {
    const banca = { ...BANCA, local: 'Não informado', horarios: [] };
    const raiz = await montar({ ...ANALISE, bancas: [banca] });
    const valores = [...raiz.querySelectorAll('sel-dados-da-banca dd')].map((dd) => dd.textContent);

    expect(valores.slice(0, 2)).toEqual(['Não informado', 'Não informado']);
  });

  it('não oferece ação alguma a quem só consulta', async () => {
    const raiz = await montar({ ...ANALISE, podeAlterar: false });

    expect(botao(raiz, `Encerrar banca ${identificacao.nome}`)).toBeUndefined();
    expect(textoDe(raiz)).not.toContain('Cadastrar banca');
    expect(textoDe(raiz)).not.toContain('Alterar dados');
  });

  it('não oferece mudança na banca encerrada', async () => {
    const raiz = await montar({ ...ANALISE, bancas: [{ ...BANCA, encerrada: true }] });

    expect(textoDe(raiz)).not.toContain('Alterar dados');
    expect(textoDe(raiz)).not.toContain('Encerrar banca');
  });

  it('não oferece outra banca onde a análise não a aceita', async () => {
    const raiz = await montar({ ...ANALISE, aceitaOutraBanca: false });

    expect(textoDe(raiz)).not.toContain('Cadastrar banca');
    expect(textoDe(raiz)).toContain('Alterar dados');
  });

  it('pede o cadastro, a alteração e o encerramento, dizendo de qual banca', async () => {
    const raiz = await montar();
    const [cadastrar, alterar, encerrar] = [vi.fn(), vi.fn(), vi.fn()];
    fixture.componentInstance.cadastrar.subscribe(cadastrar);
    fixture.componentInstance.alterar.subscribe(alterar);
    fixture.componentInstance.encerrar.subscribe(encerrar);

    botao(raiz, 'Cadastrar banca em Homologação das inscrições')?.click();
    botao(raiz, `Alterar dados da banca ${identificacao.nome}`)?.click();
    botao(raiz, `Encerrar banca ${identificacao.nome}`)?.click();

    expect(cadastrar).toHaveBeenCalledOnce();
    expect(alterar).toHaveBeenCalledWith(BANCA);
    expect(encerrar).toHaveBeenCalledWith(BANCA);
  });

  it('diz que a análise ainda não tem banca cadastrada', async () => {
    const raiz = await montar({ ...ANALISE, bancas: [] });

    expect(textoDe(raiz)).toContain('Nenhuma banca cadastrada para esta análise.');
  });
});
