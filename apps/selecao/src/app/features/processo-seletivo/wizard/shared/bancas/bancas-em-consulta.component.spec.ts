import { TestBed } from '@angular/core/testing';
import { DocumentoDaConfiguracaoBancasFormaDaSessaoForma } from '@uniplus/shared-data/selecao';
import axe from 'axe-core';
import { describe, expect, it } from 'vitest';

import type { BancaDeclarada } from '../../modelos/banca.models';
import { umaBancaDeclarada } from './banca-declarada.testing';
import { bancaLida } from './banca-lida';
import { BancasEmConsultaComponent } from './bancas-em-consulta.component';

const ITENS = [
  { chave: 'identidade', texto: 'Documento de identidade legível' },
  { chave: 'historico', texto: 'Histórico escolar completo' },
];

const PRESENCIAL: BancaDeclarada['formaDaSessao'] = {
  forma: DocumentoDaConfiguracaoBancasFormaDaSessaoForma.PRESENCIAL,
  local: 'Sala A',
};

async function mostrar(...bancas: readonly BancaDeclarada[]): Promise<HTMLElement> {
  const tela = TestBed.createComponent(BancasEmConsultaComponent);
  const nativo = tela.nativeElement as HTMLElement;
  const titulo = document.createElement('h3');
  titulo.id = 'titulo-das-bancas';
  titulo.textContent = 'Bancas';
  nativo.prepend(titulo);
  tela.componentRef.setInput(
    'bancas',
    bancas.map((banca) => bancaLida('Banca de análise', banca)),
  );
  tela.componentRef.setInput('rotuladoPor', titulo.id);
  tela.componentRef.setInput('seVazio', 'Nenhuma banca');
  await tela.whenStable();
  return nativo;
}

const texto = (nativo: HTMLElement): string =>
  (nativo.textContent ?? '').replace(/\s+/g, ' ').trim();

describe('bancas na consulta', () => {
  it('lista os itens de conferência numerados, na ordem gravada', async () => {
    const nativo = await mostrar(umaBancaDeclarada({ itensDeConferencia: ITENS }));

    expect([...nativo.querySelectorAll('ol li')].map((item) => item.textContent?.trim())).toEqual([
      'Documento de identidade legível',
      'Histórico escolar completo',
    ]);
  });

  it('mostra a sessão presencial com o local e o limite de cadastros', async () => {
    const nativo = await mostrar(
      umaBancaDeclarada({ formaDaSessao: PRESENCIAL, limiteDeCadastrosPorAvaliador: 5 }),
    );

    expect(texto(nativo)).toContain('Forma da sessão sessão presencial, local: Sala A');
    expect(texto(nativo)).toContain('Limite de cadastros por avaliador 5');
  });

  it('mostra a videoconferência com o endereço institucional', async () => {
    const nativo = await mostrar(
      umaBancaDeclarada({
        formaDaSessao: {
          forma: DocumentoDaConfiguracaoBancasFormaDaSessaoForma.VIDEOCONFERENCIA,
          enderecoInstitucional: 'https://reuniao.example.edu.br/banca',
        },
      }),
    );

    expect(texto(nativo)).toContain(
      'videoconferência, endereço institucional: https://reuniao.example.edu.br/banca',
    );
  });

  it('não mostra o campo que a banca não declara', async () => {
    const nativo = await mostrar(umaBancaDeclarada());

    expect(texto(nativo)).not.toMatch(/Forma da sessão|Limite de cadastros|Itens de conferência/);
    expect(nativo.querySelectorAll('ul > li')).toHaveLength(1);
  });

  it('diz que não há banca quando a lista está vazia', async () => {
    const nativo = await mostrar();

    expect(texto(nativo)).toContain('Nenhuma banca');
    expect(nativo.querySelector('ul')).toBeNull();
  });

  it('não apresenta violações de acessibilidade', async () => {
    const nativo = await mostrar(
      umaBancaDeclarada({ formaDaSessao: PRESENCIAL, itensDeConferencia: ITENS }),
    );
    document.body.append(nativo);

    const resultado = await axe.run(nativo, {
      rules: { region: { enabled: false }, 'color-contrast': { enabled: false } },
    });

    expect(resultado.violations).toEqual([]);
    nativo.remove();
  });
});
