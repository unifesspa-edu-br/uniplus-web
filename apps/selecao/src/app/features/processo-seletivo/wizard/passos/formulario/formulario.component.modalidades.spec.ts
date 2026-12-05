import { By } from '@angular/platform-browser';
import { dadoComOperadores } from '@uniplus/shared-data/configuracao';
import { EditorDeCondicoesComponent } from '@uniplus/shared-inscricao/formulario';
import { describe, expect, it } from 'vitest';
import { distribuicao } from '../vagas/distribuicao-de-vagas.testing';
import {
  DADO_OPCAO,
  ORIGEM_CALCULADA,
  VALORES_MODALIDADE,
} from '../../shared/valores-do-catalogo.testing';
import { CatalogosDoFormulario } from './servicos/catalogos-do-formulario.service';
import { PCD_NO_CATALOGO, usarPasso, type ContextoDoPasso } from './formulario-passo.testing';

describe('modalidades nas condições do formulário do processo', () => {
  let contexto: ContextoDoPasso;
  usarPasso((atual) => {
    contexto = atual;
    contexto.store.patchObjectSection('formulario', {
      derivacao: [{ codigoDado: 'MODALIDADE', regras: [] }],
    });
    const catalogo = contexto.fixture.debugElement.injector.get(CatalogosDoFormulario);
    catalogo.catalogo.update((dados) => [
      ...dados,
      dadoComOperadores({
        ...PCD_NO_CATALOGO,
        dado: {
          ...PCD_NO_CATALOGO.dado,
          codigo: 'MODALIDADE',
          nome: 'Modalidade',
          binding: 'REGRA_DE_CALCULO:MODALIDADE',
          dominio: DADO_OPCAO,
          origem: ORIGEM_CALCULADA,
          fonteValores: VALORES_MODALIDADE,
        },
      }),
    ]);
  });

  it('oferece os valores das ofertas na condição', () => {
    contexto.store.patchObjectSection('vagas', {
      ofertas: [
        distribuicao({ modalidades: [{ id: '1', codigo: 'AC', nome: 'Ampla concorrência' }] }),
      ],
    });
    contexto.fixture.detectChanges();
    const editor = contexto.fixture.debugElement
      .query(By.css('insc-item-do-formulario'))
      .query(By.directive(EditorDeCondicoesComponent));
    const dados = (editor.componentInstance as EditorDeCondicoesComponent).dados();
    expect(dados.find((dado) => dado.codigo === 'MODALIDADE')?.rotulos?.get('AC')).toBe(
      'AC — Ampla concorrência',
    );
  });

  it('não oferece modalidade quando o processo não tem ofertas', () => {
    contexto.store.patchObjectSection('vagas', { ofertas: [] });
    contexto.fixture.detectChanges();
    const editor = contexto.fixture.debugElement
      .query(By.css('insc-item-do-formulario'))
      .query(By.directive(EditorDeCondicoesComponent));
    expect(
      (editor.componentInstance as EditorDeCondicoesComponent)
        .dados()
        .some((dado) => dado.codigo === 'MODALIDADE'),
    ).toBe(false);
  });

  it('não oferece modalidade quando o processo não a calcula', () => {
    contexto.store.patchObjectSection('formulario', { derivacao: [] });
    contexto.store.patchObjectSection('vagas', {
      ofertas: [
        distribuicao({ modalidades: [{ id: '1', codigo: 'AC', nome: 'Ampla concorrência' }] }),
      ],
    });
    contexto.fixture.detectChanges();
    const editor = contexto.fixture.debugElement
      .query(By.css('insc-item-do-formulario'))
      .query(By.directive(EditorDeCondicoesComponent));
    expect(
      (editor.componentInstance as EditorDeCondicoesComponent)
        .dados()
        .some((dado) => dado.codigo === 'MODALIDADE'),
    ).toBe(false);
  });
});
