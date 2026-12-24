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

  async function montar(analise = ANALISE, permiteMudar = true): Promise<HTMLElement> {
    fixture = await montarPainel(analise, permiteMudar);
    return fixture.nativeElement as HTMLElement;
  }

  beforeEach(prepararPainel);

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('mostra a análise, a unidade, as regras e os dados de cada banca, sem consultar nada', async () => {
    const raiz = await montar();

    expect(raiz.querySelector('h3')?.textContent).toBe('Homologação das inscrições');
    expect(textoDe(raiz)).toContain('Unidade que cuida das bancas: CEPS');
    expect(textoDe(raiz)).toContain('Modalidades atendidas');
    expect(textoDe(raiz)).toContain('Banca de homologação das inscrições');
    expect(textoDe(raiz)).toContain('Sala de teste, bloco 1');
    expect(textoDe(raiz)).toContain('Segunda a sexta, das 8h às 12h');
    expect(textoDe(raiz)).toContain('Em montagem');
  });

  it('diz que o horário não foi informado quando a banca não o tem', async () => {
    const raiz = await montar({ ...ANALISE, bancas: [{ ...BANCA, horarioDeTrabalho: null }] });

    const valores = [...raiz.querySelectorAll('sel-dados-da-banca dd')].map((dd) => dd.textContent);

    expect(valores[1]).toBe('Não informado');
  });

  it('não oferece ação alguma a quem só consulta', async () => {
    const raiz = await montar(ANALISE, false);

    expect(botao(raiz, `Encerrar banca ${identificacao.nome}`)).toBeUndefined();
    expect(textoDe(raiz)).not.toContain('Cadastrar banca');
    expect(textoDe(raiz)).not.toContain('Alterar dados');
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
    const raiz = await montar({ ...ANALISE, unidade: null, bancas: [] });

    expect(textoDe(raiz)).toContain('Nenhuma banca cadastrada para esta análise.');
    expect(textoDe(raiz)).not.toContain('Unidade que cuida das bancas');
  });
});
