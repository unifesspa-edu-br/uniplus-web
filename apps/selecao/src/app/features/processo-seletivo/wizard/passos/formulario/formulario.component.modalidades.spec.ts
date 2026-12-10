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

function dadosOferecidosPeloEditor(contexto: ContextoDoPasso) {
  const editor = contexto.fixture.debugElement
    .query(By.css('insc-item-do-formulario'))
    .query(By.directive(EditorDeCondicoesComponent));
  return (editor.componentInstance as EditorDeCondicoesComponent).dados();
}

function ofereceODado(contexto: ContextoDoPasso, codigo: string): boolean {
  return dadosOferecidosPeloEditor(contexto).some((dado) => dado.codigo === codigo);
}

describe('modalidades nas condições do formulário do processo', () => {
  let contexto: ContextoDoPasso;
  usarPasso((atual) => {
    contexto = atual;
    contexto.store.oferta.derivacoesDaOferta.set([{ codigoDado: 'MODALIDADE', regras: [] }]);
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
      ...['OPTOU_PELAS_COTAS_DA_LEI', 'RENDA_PER_CAPITA'].map((codigo) =>
        dadoComOperadores({
          ...PCD_NO_CATALOGO,
          dado: {
            ...PCD_NO_CATALOGO.dado,
            codigo,
            nome: codigo,
            binding: `REGRA_DE_CALCULO:${codigo}`,
            origem: ORIGEM_CALCULADA,
          },
        }),
      ),
    ]);
  });

  it('oferece modalidade calculada pela oferta sem regra declarada no rascunho', () => {
    contexto.store.patchObjectSection('vagas', {
      ofertas: [
        distribuicao({ modalidades: [{ id: '1', codigo: 'AC', nome: 'Ampla concorrência' }] }),
      ],
    });
    contexto.fixture.detectChanges();
    const dados = dadosOferecidosPeloEditor(contexto);
    expect(dados.find((dado) => dado.codigo === 'MODALIDADE')?.rotulos?.get('AC')).toBe(
      'AC — Ampla concorrência',
    );
  });

  it('não oferece modalidade quando o processo não tem ofertas', () => {
    contexto.store.patchObjectSection('vagas', { ofertas: [] });
    contexto.fixture.detectChanges();
    expect(ofereceODado(contexto, 'MODALIDADE')).toBe(false);
  });

  it('não oferece modalidade quando o processo não a calcula', () => {
    contexto.store.oferta.derivacoesDaOferta.set([]);
    contexto.store.patchObjectSection('vagas', {
      ofertas: [
        distribuicao({ modalidades: [{ id: '1', codigo: 'AC', nome: 'Ampla concorrência' }] }),
      ],
    });
    contexto.fixture.detectChanges();
    expect(ofereceODado(contexto, 'MODALIDADE')).toBe(false);
  });

  it('oferece a opção pelas cotas da lei calculada pela oferta', () => {
    contexto.store.oferta.derivacoesDaOferta.set([
      { codigoDado: 'OPTOU_PELAS_COTAS_DA_LEI', regras: [] },
    ]);
    contexto.fixture.detectChanges();
    expect(ofereceODado(contexto, 'OPTOU_PELAS_COTAS_DA_LEI')).toBe(true);
  });

  it('não oferece renda por pessoa da família sem cálculo pelo processo', () => {
    contexto.fixture.detectChanges();
    expect(ofereceODado(contexto, 'RENDA_PER_CAPITA')).toBe(false);
  });
});
