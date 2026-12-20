import { TestBed } from '@angular/core/testing';
import { EditorDeCondicoesComponent } from '../../editor-de-condicoes/editor-de-condicoes';
import { describe, expect, it } from 'vitest';
import { citaveisAntesDe, dadosOferecidos } from './citacoes';
import { conteudoInicial } from './constantes';
import type { DadoDoFormulario } from './tipos';

const modalidade: DadoDoFormulario = {
  codigo: 'CONCORRENCIA',
  nome: 'Modalidade',
  binding: 'REGRA_DE_CALCULO:MODALIDADE',
  origem: { codigo: 'CALCULADO', rotulo: 'Calculado' },
  dominio: { codigo: 'OPCAO', rotulo: 'Opção' },
  cardinalidade: { codigo: 'VALOR_UNICO', rotulo: 'Único' },
  fonteValores: { codigo: 'MODALIDADE', rotulo: 'Modalidade' },
  operadoresAdmitidos: [{ codigo: 'IGUAL', rotulo: 'é' }],
  escopo: 'CANDIDATO',
  ativo: true,
  pontoResolucao: 'INSCRICAO',
};
const modalidades = { codigos: ['AC'], rotulos: new Map([['AC', 'AC — Ampla concorrência']]) };

function prepararEditorComCondicao(
  dados: ReturnType<typeof dadosOferecidos>,
  condicao: { clausula: number; dado: string; operador: string; valor: string },
) {
  const fixture = TestBed.createComponent(EditorDeCondicoesComponent);
  fixture.componentRef.setInput('idBase', 'formulario');
  fixture.componentRef.setInput('dados', dados);
  fixture.componentRef.setInput('condicoes', [condicao]);
  const emitidas: unknown[] = [];
  fixture.componentInstance.condicoesChange.subscribe((valor) => emitidas.push(valor));
  fixture.detectChanges();
  const botao = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
    '.editor-condicoes__acoes button',
  );
  return { botao, emitidas };
}

describe('modalidades oferecidas nas condições', () => {
  it('oferece a modalidade calculada fora dos citáveis com os rótulos', () => {
    const dados = dadosOferecidos([modalidade], new Set(), [], {
      comMunicipios: false,
      modalidades,
      lugar: { pontosConhecidos: new Set(['INSCRICAO']) },
    });
    expect(dados.map((dado) => dado.codigo)).toEqual(['CONCORRENCIA']);
    expect(dados[0].valores).toEqual(['AC']);
    expect(dados[0].rotulos?.get('AC')).toBe('AC — Ampla concorrência');
  });

  it('não oferece modalidade sem valores e preserva a saída sem modalidades', () => {
    expect(dadosOferecidos([modalidade], new Set(), [])).toEqual([]);
    expect(
      dadosOferecidos([modalidade], new Set(), [], {
        comMunicipios: false,
        modalidades: { ...modalidades, codigos: [] },
      }),
    ).toEqual([]);
  });

  it('preserva dado já citado mesmo quando não é citável', () => {
    const dado = { ...modalidade, binding: 'CLASSIFICACAO:MODALIDADE_CONVOCACAO' };
    const predicados = [[[{ dado: dado.codigo, operador: 'IGUAL', valor: 'AC' }]]];
    expect(
      dadosOferecidos([dado], new Set(), predicados, { comMunicipios: false, modalidades }),
    ).toHaveLength(1);
    expect(dadosOferecidos([dado], new Set(), [], { comMunicipios: false, modalidades })).toEqual(
      [],
    );
  });

  it('preserva valores de condição fora do alcance quando o domínio está vazio', () => {
    const dado = { ...modalidade, pontoResolucao: 'CONVOCACAO' };
    const predicado = [[[{ dado: dado.codigo, operador: 'IGUAL', valor: 'AC' }]]];
    const valores = { comMunicipios: false, lugar: { pontosConhecidos: new Set(['INSCRICAO']) } };
    expect(dadosOferecidos([dado], new Set(), [], valores)).toEqual([]);
    const escolhido = dadosOferecidos([dado], new Set(), predicado, valores)[0];
    expect(escolhido.valores).toEqual(['AC']);
    expect(escolhido.soSeMantemOndeJaCitado).toBe('FORA_DO_ALCANCE');
  });

  it('mantém editável com aviso a condição gravada cujo cálculo saiu do processo', () => {
    const condicao = { clausula: 1, dado: modalidade.codigo, operador: 'IGUAL', valor: 'AC' };
    const valores = {
      comMunicipios: false,
      modalidades: { ...modalidades, codigos: ['AC', 'PCD'] },
      lugar: {
        pontosConhecidos: new Set(['INSCRICAO']),
        dadosCalculadosPeloProcesso: new Set<string>(),
      },
    };
    expect(dadosOferecidos([modalidade], new Set(), [], valores)).toEqual([]);
    const dados = dadosOferecidos([modalidade], new Set(), [[[condicao]]], valores);
    const fixture = TestBed.createComponent(EditorDeCondicoesComponent);
    fixture.componentRef.setInput('idBase', 'formulario');
    fixture.componentRef.setInput('dados', dados);
    fixture.componentRef.setInput('condicoes', [condicao]);
    const emitidas: unknown[] = [];
    fixture.componentInstance.condicoesChange.subscribe((valor) => emitidas.push(valor));
    fixture.detectChanges();
    const raiz = fixture.nativeElement as HTMLElement;
    const opcao = raiz.querySelector<HTMLOptionElement>(
      '#formulario-0-dado option[value="CONCORRENCIA"]',
    );
    expect(opcao?.selected).toBe(true);
    expect(opcao?.disabled).toBe(false);
    expect(opcao?.textContent).toContain('fora do alcance');
    const campo = raiz.querySelector<HTMLSelectElement>('#formulario-0-valor');
    if (campo === null) throw new Error('Campo de valor não encontrado');
    expect(campo?.disabled).toBe(false);
    campo.value = 'PCD';
    campo.dispatchEvent(new Event('change'));
    expect(emitidas).not.toEqual([]);
  });

  it('não permite criar outra condição com valor recuperado sem oferta atual', () => {
    const condicao = { clausula: 1, dado: modalidade.codigo, operador: 'IGUAL', valor: 'AC' };
    const dados = dadosOferecidos([modalidade], new Set(), [[[condicao]]], {
      comMunicipios: false,
      lugar: { pontosConhecidos: new Set(['INSCRICAO']) },
    });
    const { botao, emitidas } = prepararEditorComCondicao(dados, condicao);
    expect(dados[0].valores).toEqual(['AC']);
    expect(dados[0].soSeMantemOndeJaCitado).toBe('DOMINIO_DINAMICO_VAZIO');
    expect(botao?.getAttribute('aria-disabled')).toBe('true');
    botao?.click();
    expect(emitidas).toEqual([]);
  });

  it.each(['INTEGRACAO:', 'INTEGRACAO_EXTERNA:'])(
    'não oferece %s mesmo nos pressupostos',
    (vinculo) => {
      const dado = { ...modalidade, binding: `${vinculo}DADO`, valoresDominio: ['AC'] };
      const citaveis = citaveisAntesDe(
        { ...conteudoInicial(), pressupostos: [dado.codigo] },
        0,
        null,
      );
      expect(dadosOferecidos([dado], citaveis, [])).toEqual([]);
      expect(
        dadosOferecidos([dado], citaveis, [], {
          comMunicipios: false,
          lugar: { pontosConhecidos: new Set(['INSCRICAO']) },
        }),
      ).toEqual([]);
    },
  );

  it('preserva o dado citado com valor vazio e domínio indisponível', () => {
    const dado = { ...modalidade, pontoResolucao: 'CONVOCACAO' };
    const predicado = [[[{ dado: dado.codigo, operador: 'IGUAL', valor: '' }]]];
    const escolhido = dadosOferecidos([dado], new Set(), predicado, {
      comMunicipios: false,
      lugar: { pontosConhecidos: new Set(['INSCRICAO']) },
    })[0];
    expect(escolhido.nome).toBe('Modalidade');
    expect(escolhido.valores).toEqual([]);
    expect(escolhido.soSeMantemOndeJaCitado).toBe('FORA_DO_ALCANCE');
  });

  it('usa somente as modalidades carregadas mesmo com valores declarados', () => {
    const dado = { ...modalidade, valoresDominio: ['ANTIGO'] };
    const dados = dadosOferecidos([dado], new Set([dado.codigo]), [], {
      comMunicipios: false,
      modalidades,
    });
    expect(dados[0].valores).toEqual(['AC']);
    expect(
      dadosOferecidos([dado], new Set([dado.codigo]), [], {
        comMunicipios: false,
        modalidades: { ...modalidades, codigos: [] },
      }),
    ).toEqual([]);
  });

  it('conserva a oferta de município conforme a busca disponível', () => {
    const municipio = {
      ...modalidade,
      codigo: 'MUNICIPIO',
      fonteValores: { codigo: 'MUNICIPIOS', rotulo: 'Municípios' },
    };
    const citaveis = new Set(['MUNICIPIO']);
    expect(dadosOferecidos([municipio], citaveis, [], { comMunicipios: false })).toEqual([]);
    expect(dadosOferecidos([municipio], citaveis, [], { comMunicipios: true })[0].municipio).toBe(
      true,
    );
  });
});
