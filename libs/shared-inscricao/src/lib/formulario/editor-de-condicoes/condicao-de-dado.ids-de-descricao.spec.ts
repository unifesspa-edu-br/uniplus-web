import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { CondicaoDeDadoComponent } from './condicao-de-dado';
import { dadoEscolhivel } from './condicoes/dados-escolhiveis';
import { SO_IGUALDADE } from './operadores-de-exemplo.testing';

describe('descrições da condição de dado', () => {
  it.each([
    { nome: 'não associa descrição sem alcance e sem erro', valor: '', erro: '', esperado: null },
    { nome: 'associa somente o alcance', valor: 'true', erro: '', esperado: 'condicao-alcance' },
    { nome: 'associa somente o erro', valor: '', erro: 'Erro', esperado: 'condicao-erro' },
    {
      nome: 'associa alcance e erro nessa ordem',
      valor: 'true',
      erro: 'Erro',
      esperado: 'condicao-alcance condicao-erro',
    },
  ])('$nome', ({ valor, erro, esperado }) => {
    const dado = dadoEscolhivel({
      codigo: 'DADO',
      nome: 'Dado',
      dominio: { codigo: 'SIM_OU_NAO', rotulo: 'SIM_OU_NAO' },
      binding: 'CAMPO_FORMULARIO:DADO',
      operadoresAdmitidos: SO_IGUALDADE,
    });
    const fixture = TestBed.createComponent(CondicaoDeDadoComponent);
    fixture.componentRef.setInput('idBase', 'condicao');
    fixture.componentRef.setInput('dados', [dado]);
    fixture.componentRef.setInput('condicao', { dado: 'DADO', operador: 'IGUAL', valor });
    fixture.componentRef.setInput('erro', erro);
    fixture.detectChanges();
    const elemento = (fixture.nativeElement as HTMLElement).querySelector('#condicao-valor');
    expect(elemento).not.toBeNull();
    expect(elemento?.getAttribute('aria-describedby')).toBe(esperado);
  });
});
