import { HttpHeaders } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { type ApiResult } from '@uniplus/shared-core/http';
import { Subject, of } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { BUSCA_DE_MUNICIPIOS } from '../valor-de-municipio/valor-de-municipio';
import { EnderecoGeoComponent } from './endereco-geo';
import { BUSCA_DE_CEP, type CepEncontrado } from './endereco-geo.model';
import { CIDADE_DE_MARABA, enderecoEstruturado } from './endereco-geo.testing';

describe('descrições do endereço', () => {
  let fixture: ComponentFixture<EnderecoGeoComponent>;
  let resposta: Subject<ApiResult<CepEncontrado>>;

  beforeEach(() => {
    resposta = new Subject();
    TestBed.configureTestingModule({
      providers: [
        { provide: BUSCA_DE_CEP, useValue: () => resposta },
        {
          provide: BUSCA_DE_MUNICIPIOS,
          useValue: () => of({ ok: true, data: [CIDADE_DE_MARABA] }),
        },
      ],
    });
    fixture = TestBed.createComponent(EnderecoGeoComponent);
    fixture.componentRef.setInput('idPrefix', 'teste');
    fixture.componentRef.setInput('exigeCep', true);
    fixture.detectChanges();
  });

  function descricao(seletor: string): string | null {
    const elemento = (fixture.nativeElement as HTMLElement).querySelector(seletor);
    expect(elemento).not.toBeNull();
    return elemento?.getAttribute('aria-describedby') ?? null;
  }

  async function atualizar(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('omite a descrição do grupo quando não há ajuda nem recusa', () => {
    fixture.componentRef.setInput('descritoPor', '');
    fixture.detectChanges();
    expect(descricao('fieldset')).toBeNull();
  });

  it('descreve o CEP apenas pela dica inicialmente', () => {
    expect(descricao('#teste-cep')).toBe('teste-cep-hint');
  });

  async function buscarCep(): Promise<void> {
    const campo = fixture.nativeElement.querySelector('#teste-cep') as HTMLInputElement;
    campo.value = '68507-590';
    campo.dispatchEvent(new Event('input'));
    await atualizar();
    campo.parentElement?.querySelector('button')?.click();
    await atualizar();
  }

  it('acrescenta a descrição da consulta pendente à dica do CEP', async () => {
    await buscarCep();
    expect(descricao('#teste-cep')).toBe('teste-cep-hint teste-cep-pendente');
  });

  it('acrescenta o erro à dica do CEP quando a consulta falha', async () => {
    await buscarCep();
    resposta.next({ ok: false, status: 404, problem: {}, headers: new HttpHeaders() } as never);
    await atualizar();
    expect(descricao('#teste-cep')).toBe('teste-cep-hint teste-cep-error');
  });

  it('acrescenta a indicação de CEP geral à dica', async () => {
    fixture.componentInstance.writeValue(enderecoEstruturado('cep-geral', CIDADE_DE_MARABA));
    await atualizar();
    expect(descricao('#teste-cep')).toBe('teste-cep-hint teste-cep-geral');
  });

  it('descreve a confirmação do CEP de faixa antes e depois da confirmação', async () => {
    fixture.componentInstance.writeValue({
      ...enderecoEstruturado('faixa-cidade', CIDADE_DE_MARABA),
      origem: 'faixa-cidade',
    });
    await atualizar();
    const seletor = 'input[type="checkbox"]';
    expect(descricao(seletor)).toBe('teste-cep-faixa teste-cep-confirmacao');
    const campo = fixture.nativeElement.querySelector(seletor) as HTMLInputElement;
    campo.checked = true;
    campo.dispatchEvent(new Event('change'));
    await atualizar();
    expect(descricao(seletor)).toBe('teste-cep-faixa');
  });

  it('descreve o complemento pela dica e pela contagem', async () => {
    fixture.componentInstance.writeValue({
      ...enderecoEstruturado('faixa-cidade', CIDADE_DE_MARABA),
      cepConfirmado: true,
    });
    await atualizar();
    expect(descricao('#teste-complemento')).toBe(
      'teste-complemento-hint teste-complemento-contagem',
    );
  });
});
