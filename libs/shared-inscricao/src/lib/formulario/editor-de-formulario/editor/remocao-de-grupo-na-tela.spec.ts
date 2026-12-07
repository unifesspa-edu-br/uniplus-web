import { By } from '@angular/platform-browser';
import { GrupoDoFormularioComponent } from '../grupo-do-formulario';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  CenarioDoEditorDeFormulario,
  conteudo,
  dado,
  FAMILIA,
  item,
} from '../editor-de-formulario.testing';

let cenario: CenarioDoEditorDeFormulario;
const origem = item('ORIGEM', 0);
const calculado = {
  ...dado('CALCULADO'),
  nome: 'Calculado',
  binding: 'ATRIBUTO_CANDIDATO:CALCULADO',
  dependencias: ['ORIGEM'],
};

function prepararGrupo(): void {
  cenario.entrada('catalogo', [dado('ORIGEM'), calculado, dado('C')]);
  cenario.entrada('conteudo', {
    ...conteudo,
    itens: [
      item('C', 1, {
        regras: { exibicao: [[{ dado: 'CALCULADO', operador: 'IGUAL', valor: true }]] },
      }),
    ],
    grupos: [{ ...FAMILIA, subitens: [origem] }],
  });
  cenario.detectar();
}

function remover(): void {
  const grupo = cenario.tela.querySelector('#f-grupo-FAMILIA-titulo')?.closest('article');
  const botao = [...(grupo?.querySelectorAll('button') ?? [])].find((b) =>
    b.textContent?.includes('Remover'),
  );
  botao?.click();
  cenario.detectar();
}

describe('remoção de grupo na tela', () => {
  beforeEach(() => {
    cenario = CenarioDoEditorDeFormulario.preparar();
    cenario.montar();
    prepararGrupo();
  });
  it('anuncia a recusa quando outro campo usa o dado calculado', () => {
    remover();
    expect(cenario.emitidos).toEqual([]);
    expect(cenario.status()).toBe(
      'Não é possível remover o grupo “Família”: o campo “Campo C” usa “Calculado”, que é calculado a partir do campo “ORIGEM” do grupo. Antes de remover, altere a regra que usa esse dado (condição ou restrição).',
    );
  });
  it('informa primeiro a trava do processo', () => {
    cenario.entrada('remocoesTravadas', new Map([['ORIGEM', 'Campo exigido pelo processo.']]));
    cenario.detectar();
    const componente = cenario.fixture.debugElement.query(By.directive(GrupoDoFormularioComponent))
      .componentInstance as GrupoDoFormularioComponent;
    expect(cenario.tela.textContent).toContain('Campo exigido pelo processo.');
    componente.remover.emit();
    cenario.detectar();
    expect(cenario.emitidos).toEqual([]);
    expect(cenario.status()).toBe(
      'O grupo “Família” não pode ser removido: Campo exigido pelo processo.',
    );
  });
});

describe('retirada de pressuposto na tela', () => {
  beforeEach(() => {
    cenario = CenarioDoEditorDeFormulario.preparar();
    cenario.montar();
    cenario.entrada('catalogo', [dado('ORIGEM'), calculado, dado('C')]);
    cenario.entrada('conteudo', {
      ...conteudo,
      pressupostos: ['ORIGEM'],
      itens: [
        item('C', 0, {
          regras: { exibicao: [[{ dado: 'CALCULADO', operador: 'IGUAL', valor: true }]] },
        }),
      ],
    });
    cenario.detectar();
  });
  it('anuncia a recusa de retirada', () => {
    (
      cenario.tela.querySelector('[aria-label="Retirar o pressuposto ORIGEM"]') as HTMLButtonElement
    ).click();
    cenario.detectar();
    expect(cenario.emitidos).toEqual([]);
    expect(cenario.status()).toContain('o campo “Campo C” usa “Calculado”');
  });
  it('retira o dado coletado pela inscrição sem conferência', () => {
    cenario.entrada('dadosDaInscricao', ['ORIGEM']);
    cenario.detectar();
    (
      cenario.tela.querySelector('[aria-label="Retirar o pressuposto ORIGEM"]') as HTMLButtonElement
    ).click();
    cenario.detectar();
    expect(cenario.emitidos.at(-1)?.pressupostos).toEqual([]);
  });
});
