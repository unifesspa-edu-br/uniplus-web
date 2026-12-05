import { describe, expect, it } from 'vitest';
import { By } from '@angular/platform-browser';
import {
  FonteValoresDadoCodigo,
  OrigemDadoCodigo,
  TipoDoDadoCodigo,
  OperadorCodigo,
} from '@uniplus/shared-data/configuracao';
import { EditorDeCondicoesComponent } from '@uniplus/shared-inscricao/formulario';
import { ModeloFormularioEdicaoStore } from './modelo-formulario-edicao.store';
import {
  dado,
  modelo,
  montarTelaDeEdicao,
  propagarAlteracoes,
  responderCarga,
} from './modelo-formulario-edicao.page.testing';

const modalidade = {
  ...dado('MODALIDADE'),
  dado: {
    ...dado('MODALIDADE').dado,
    binding: 'REGRA_DE_CALCULO:MODALIDADE',
    origem: { codigo: OrigemDadoCodigo.CALCULADO, rotulo: 'Calculado' },
    dominio: { codigo: TipoDoDadoCodigo.OPCAO, rotulo: 'Opção' },
    fonteValores: { codigo: FonteValoresDadoCodigo.MODALIDADE, rotulo: 'Modalidade' },
  },
};

describe('modalidades do modelo', () => {
  it('aguarda a leitura e oferece os códigos com seus nomes', async () => {
    const { fixture, controller } = montarTelaDeEdicao();
    const store = fixture.debugElement.injector.get(ModeloFormularioEdicaoStore);
    expect(store.modalidadesCarregando()).toBe(true);
    expect(store.dadosDoEditor()).toEqual([]);
    responderCarga(controller, { modalidades: [{ codigo: 'AC', nome: 'Ampla concorrência' }] });
    await propagarAlteracoes(fixture);
    expect(store.modalidadesCarregando()).toBe(false);
    expect(store.modalidades()).toEqual({
      codigos: ['AC'],
      rotulos: new Map([['AC', 'AC — Ampla concorrência']]),
    });
    expect(store.dadosDoEditor().length).toBeGreaterThan(0);
    controller.verify();
  });

  it('oferece modalidade nas condições de item, seção e termo', async () => {
    const { fixture, controller } = montarTelaDeEdicao();
    responderCarga(controller, {
      dadosExtras: [modalidade],
      modalidades: [{ codigo: 'AC', nome: 'Ampla concorrência' }],
    });
    await propagarAlteracoes(fixture);
    for (const seletor of [
      'insc-item-do-formulario',
      'insc-secao-do-formulario',
      'insc-termo-do-formulario',
    ]) {
      const hospedeiro = fixture.debugElement.query(By.css(seletor));
      expect(hospedeiro, seletor).toBeTruthy();
      const editor = hospedeiro.query(By.directive(EditorDeCondicoesComponent));
      expect(editor, seletor).toBeTruthy();
      const dados = (editor.componentInstance as EditorDeCondicoesComponent).dados();
      expect(dados.find((d) => d.codigo === 'MODALIDADE')?.rotulos?.get('AC'), seletor).toBe(
        'AC — Ampla concorrência',
      );
    }
    controller.verify();
  });

  it('reconhece a modalidade de uma condição já gravada', async () => {
    const { fixture, controller } = montarTelaDeEdicao();
    const termo = modelo.conteudo.termos[0];
    const condicao = [
      [
        {
          dado: 'MODALIDADE',
          operador: { codigo: OperadorCodigo.IGUAL, rotulo: 'é' },
          valor: 'AC',
        },
      ],
    ];
    responderCarga(controller, {
      modelo: {
        ...modelo,
        conteudo: {
          ...modelo.conteudo,
          termos: [{ ...termo, regras: { ...termo.regras, exibicao: condicao } }],
        },
      },
      dadosExtras: [modalidade],
      modalidades: [{ codigo: 'AC', nome: 'Ampla concorrência' }],
    });
    const tela = await propagarAlteracoes(fixture);
    expect(tela.textContent?.toLowerCase()).not.toContain('fora do vocabulário');
    const editor = fixture.debugElement
      .query(By.css('insc-termo-do-formulario'))
      .query(By.directive(EditorDeCondicoesComponent));
    expect(
      (editor.componentInstance as EditorDeCondicoesComponent)
        .dados()
        .find((d) => d.codigo === 'MODALIDADE')
        ?.rotulos?.get('AC'),
    ).toBe('AC — Ampla concorrência');
    controller.verify();
  });

  it('não oferece modalidade quando a leitura falha e permite tentar novamente', async () => {
    const { fixture, controller } = montarTelaDeEdicao();
    responderCarga(controller, { dadosExtras: [modalidade], falhando: ['modalidades'] });
    const tela = await propagarAlteracoes(fixture);
    const editor = fixture.debugElement
      .query(By.css('insc-item-do-formulario'))
      .query(By.directive(EditorDeCondicoesComponent));
    expect(
      (editor.componentInstance as EditorDeCondicoesComponent)
        .dados()
        .some((d) => d.codigo === 'MODALIDADE'),
    ).toBe(false);
    expect(tela.textContent).toContain('Modalidades não carregadas');
    expect(tela.textContent).toContain('Tentar novamente');
    controller.verify();
  });

  it('preserva uma condição comum editável quando modalidades falham', async () => {
    const { fixture, controller } = montarTelaDeEdicao();
    const termo = modelo.conteudo.termos[0];
    const exibicao = [
      [
        {
          dado: 'ESCOLA_PUBLICA',
          operador: { codigo: OperadorCodigo.IGUAL, rotulo: 'é' },
          valor: true,
        },
      ],
    ];
    responderCarga(controller, {
      modelo: {
        ...modelo,
        conteudo: {
          ...modelo.conteudo,
          termos: [{ ...termo, regras: { ...termo.regras, exibicao } }],
        },
      },
      falhando: ['modalidades'],
    });
    const tela = await propagarAlteracoes(fixture);
    const editor = fixture.debugElement
      .query(By.css('insc-termo-do-formulario'))
      .query(By.directive(EditorDeCondicoesComponent));
    expect(
      (editor.componentInstance as EditorDeCondicoesComponent)
        .dados()
        .some((d) => d.codigo === 'ESCOLA_PUBLICA'),
    ).toBe(true);
    expect(tela.textContent?.toLowerCase()).not.toContain('fora do vocabulário');
    expect(editor.query(By.css('select:not(:disabled)'))).toBeTruthy();
    controller.verify();
  });

  it('aguarda todas as páginas de modalidades', async () => {
    const { fixture, controller } = montarTelaDeEdicao();
    responderCarga(controller, { modalidadesPendentes: true });
    await propagarAlteracoes(fixture);
    expect(fixture.debugElement.query(By.css('insc-editor-de-formulario'))).toBeNull();
    controller
      .expectOne((r) => r.url.endsWith('/modalidades'))
      .flush([{ codigo: 'AC', nome: 'Ampla' }], {
        headers: { Link: '</api/configuracao/modalidades?cursor=proximo>; rel="next"' },
      });
    expect(
      fixture.debugElement.injector.get(ModeloFormularioEdicaoStore).modalidadesCarregando(),
    ).toBe(true);
    controller
      .expectOne((r) => r.url.endsWith('/modalidades') && r.params.get('cursor') === 'proximo')
      .flush([{ codigo: 'COTA', nome: 'Cota' }]);
    await propagarAlteracoes(fixture);
    expect(
      fixture.debugElement.injector.get(ModeloFormularioEdicaoStore).modalidades().codigos,
    ).toEqual(['AC', 'COTA']);
    controller.verify();
  });

  it('descarta todas as modalidades quando uma página posterior falha', async () => {
    const { fixture, controller } = montarTelaDeEdicao();
    responderCarga(controller, { modalidadesPendentes: true });
    controller
      .expectOne((r) => r.url.endsWith('/modalidades'))
      .flush([{ codigo: 'AC', nome: 'Ampla' }], {
        headers: { Link: '</api/configuracao/modalidades?cursor=proximo>; rel="next"' },
      });
    controller
      .expectOne((r) => r.params.get('cursor') === 'proximo')
      .flush({}, { status: 500, statusText: 'Erro' });
    const tela = await propagarAlteracoes(fixture);
    const store = fixture.debugElement.injector.get(ModeloFormularioEdicaoStore);
    expect(store.modalidades().codigos).toEqual([]);
    expect(store.modalidadesComErro()).toBe(true);
    expect(tela.textContent).toContain('Tentar novamente');
    controller.verify();
  });

  it('não oferece modalidade enquanto uma nova leitura está pendente', async () => {
    const { fixture, controller } = montarTelaDeEdicao();
    responderCarga(controller, {
      dadosExtras: [modalidade],
      modalidades: [{ codigo: 'AC', nome: 'Ampla concorrência' }],
    });
    await propagarAlteracoes(fixture);
    fixture.debugElement.injector.get(ModeloFormularioEdicaoStore).carregarModalidades();
    await propagarAlteracoes(fixture);
    expect(fixture.debugElement.query(By.css('insc-editor-de-formulario'))).toBeNull();
    controller
      .expectOne((requisicao) => requisicao.url.endsWith('/modalidades'))
      .flush([{ codigo: 'AC', nome: 'Ampla concorrência' }]);
    controller.verify();
  });
});
