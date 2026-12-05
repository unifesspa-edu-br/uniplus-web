import { By } from '@angular/platform-browser';
import { expect, it } from 'vitest';
import { EditorDeCondicoesComponent } from '../editor-de-condicoes/editor-de-condicoes';
import {
  CenarioDoEditorDeFormulario,
  conteudo,
  dado,
  FAMILIA,
  item,
} from './editor-de-formulario.testing';

function modalidadeDoCatalogo() {
  return {
    ...dado('MODALIDADE'),
    nome: 'Modalidade',
    binding: 'REGRA_DE_CALCULO:MODALIDADE',
    pontoResolucao: 'INSCRICAO',
    origem: { codigo: 'CALCULADO', rotulo: 'Calculado' },
    dominio: { codigo: 'OPCAO', rotulo: 'Opção' },
    fonteValores: { codigo: 'MODALIDADE', rotulo: 'Modalidade' },
  };
}

const CONTEUDO_COM_GRUPO_E_TERMO = {
  ...conteudo,
  paginas: [
    ...(conteudo.paginas ?? []),
    {
      codigo: 'REVISAO',
      ordem: 1,
      tipo: 'BLOCO',
      bloco: 'REVISAO_E_ACEITE',
      apresentacao: { titulo: 'Revisão', descricao: null, aviso: null },
    },
  ],
  grupos: [{ ...FAMILIA, subitens: [item('MEMBRO', 0, { paginaCodigo: null })] }],
  termos: [
    {
      codigo: 'T',
      ordem: 0,
      termo: { termoId: 'T', versaoId: 'V' },
      regras: { exibicao: null, obrigatoriedade: { tipo: 'SEMPRE', predicado: null } },
    },
  ],
};

function prepararModalidadeNoEditor(cenario: CenarioDoEditorDeFormulario): void {
  cenario.entrada('catalogo', [
    dado('A'),
    dado('B'),
    dado('C'),
    dado('MEMBRO'),
    modalidadeDoCatalogo(),
  ]);
  cenario.entrada('tiposDeFase', [{ codigo: 'INSCRICAO', coletaInscricao: true }]);
  cenario.entrada('modalidades', {
    codigos: ['AC'],
    rotulos: new Map([['AC', 'AC — Ampla concorrência']]),
  });
  cenario.entrada('conteudo', CONTEUDO_COM_GRUPO_E_TERMO);
}

const SELETORES_DO_EDITOR = [
  'insc-item-do-formulario',
  'insc-secao-do-formulario',
  'insc-termo-do-formulario',
  'insc-grupo-do-formulario',
  'insc-campos-do-grupo insc-item-do-formulario',
];

it('oferece modalidade com rótulo em item, seção, termo, grupo e campo do grupo', () => {
  const cenario = CenarioDoEditorDeFormulario.preparar();
  cenario.montar();
  prepararModalidadeNoEditor(cenario);
  cenario.detectar();
  for (const seletor of SELETORES_DO_EDITOR) {
    const hospedeiro = cenario.fixture.debugElement.query(By.css(seletor));
    expect(hospedeiro, seletor).toBeTruthy();
    const editores = hospedeiro.queryAll(By.directive(EditorDeCondicoesComponent));
    expect(editores.length, seletor).toBeGreaterThan(0);
    const dados = (editores[0].componentInstance as EditorDeCondicoesComponent).dados();
    expect(dados.find((d) => d.codigo === 'MODALIDADE')?.rotulos?.get('AC'), seletor).toBe(
      'AC — Ampla concorrência',
    );
  }
});
