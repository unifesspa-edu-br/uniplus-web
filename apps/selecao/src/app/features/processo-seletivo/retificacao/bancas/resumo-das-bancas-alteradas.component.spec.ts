import { TestBed } from '@angular/core/testing';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { expect, it, vi } from 'vitest';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { LeituraDaVersaoVigente } from '../leitura-da-versao-vigente.service';
import { baseDaRetificacao } from '../retificacao.testing';
import { ResumoDasBancasAlteradasComponent } from './resumo-das-bancas-alteradas.component';
import { RotulosDoCatalogo } from './rotulos-do-catalogo';

it('mostra uma lista acessível e permite ir à banca alterada', () => {
  TestBed.configureTestingModule({
    providers: [
      RetificacaoEmEdicao,
      {
        provide: LeituraDaVersaoVigente,
        useValue: { andamentoConhecido: () => true, faseConcluida: () => false },
      },
    ],
  });
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  const base = baseDaRetificacao();
  const documento = {
    ...base.documento,
    cronograma: {
      fases: [
        {
          chave: 'fase',
          tipoFaseNome: 'Habilitação',
          tipoFaseCodigo: 'HABILITACAO',
          noMesmoMomentoDaAnterior: false,
          bancasRequeridas: [
            {
              chave: 'banca',
              tipoBancaCodigo: 'DOCUMENTAL',
              tipoBancaNome: 'Documental',
              limiteDeCadastrosPorAvaliador: 20,
            },
          ],
        },
      ],
    },
  } as DocumentoDaConfiguracao;
  edicao.abrir({ ...base, documento });
  const tela = TestBed.createComponent(ResumoDasBancasAlteradasComponent);
  tela.detectChanges();
  expect(tela.nativeElement.querySelector('section')).toBeNull();
  const fase = documento.cronograma?.fases?.[0];
  const banca = fase?.bancasRequeridas?.[0];
  if (!fase || !banca) throw new Error('Banca ausente');
  edicao.aplicar((atual) => ({
    ...atual,
    cronograma: {
      fases: [
        {
          ...fase,
          bancasRequeridas: [
            {
              ...banca,
              limiteDeCadastrosPorAvaliador: 30,
            },
          ],
        },
      ],
    },
  }));
  tela.detectChanges();
  const botao = tela.nativeElement.querySelector(
    'section[aria-label="Bancas e recurso alterados"] ul li button',
  ) as HTMLButtonElement;
  expect(botao.textContent).toContain(
    'Banca Documental, fase Habilitação: alterada: limite de cadastros por avaliador de 20 para 30',
  );
  const selecionado = vi.fn();
  tela.componentInstance.selecionado.subscribe(selecionado);
  botao.click();
  expect(selecionado).toHaveBeenCalledOnce();
  edicao.descartar();
  tela.detectChanges();
  expect(tela.nativeElement.querySelector('section')).toBeNull();
});

it('mostra a escolha e a retirada de motivo na confirmação', () => {
  TestBed.configureTestingModule({ providers: [RetificacaoEmEdicao] });
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  const base = baseDaRetificacao();
  const documento = {
    ...base.documento,
    cronograma: {
      fases: [
        {
          chave: 'fase',
          tipoFaseCodigo: 'HABILITACAO',
          tipoFaseNome: 'Habilitação',
          noMesmoMomentoDaAnterior: false,
        },
      ],
    },
  } as DocumentoDaConfiguracao;
  edicao.abrir({ ...base, documento });
  const tela = TestBed.createComponent(ResumoDasBancasAlteradasComponent);
  edicao.aplicar(
    (atual) =>
      ({
        ...atual,
        motivosDeDecisao: [
          {
            faseChave: 'fase',
            tipoDeDecisaoCodigo: 'HOMOLOGACAO_DAS_INSCRICOES',
            codigo: 'MOTIVO',
            descricao: 'Documento inválido',
          },
        ],
      }) as DocumentoDaConfiguracao,
  );
  tela.detectChanges();
  expect(tela.nativeElement.textContent).toContain(
    'Motivo de decisão “Documento inválido”, fase Habilitação: incluído',
  );
  edicao.descartar();
  edicao.abrir({
    ...base,
    documento: {
      ...documento,
      motivosDeDecisao: [
        {
          faseChave: 'fase',
          tipoDeDecisaoCodigo: 'HOMOLOGACAO_DAS_INSCRICOES',
          codigo: 'MOTIVO',
          descricao: 'Documento inválido',
        },
      ],
    } as DocumentoDaConfiguracao,
  });
  edicao.aplicar((atual) => ({ ...atual, motivosDeDecisao: [] }));
  tela.detectChanges();
  expect(tela.nativeElement.textContent).toContain(
    'Motivo de decisão “Documento inválido”, fase Habilitação: retirado',
  );
});

type Modalidades = string[] | undefined;

function faseComModalidades(modalidades: Modalidades) {
  return {
    chave: 'fase',
    tipoFaseCodigo: 'HABILITACAO',
    tipoFaseNome: 'Habilitação',
    noMesmoMomentoDaAnterior: false,
    bancasRequeridas: [
      { chave: 'banca', tipoBancaCodigo: 'DOCUMENTAL', modalidadesDaConvocacao: modalidades },
    ],
  };
}

function documentoComModalidades(modalidades: Modalidades): DocumentoDaConfiguracao {
  return {
    ...baseDaRetificacao().documento,
    cronograma: { fases: [faseComModalidades(modalidades)] },
  } as DocumentoDaConfiguracao;
}

function resumoDasModalidades(antes: Modalidades, depois: Modalidades): HTMLElement {
  TestBed.configureTestingModule({ providers: [RetificacaoEmEdicao] });
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  const base = baseDaRetificacao();
  TestBed.inject(RotulosDoCatalogo).adicionar([
    { codigo: 'PRIMEIRA', rotulo: 'Primeira' },
    { codigo: 'SEGUNDA', rotulo: 'Segunda' },
  ]);
  edicao.abrir({ ...base, documento: documentoComModalidades(antes) });
  edicao.aplicar(() => documentoComModalidades(depois));
  const tela = TestBed.createComponent(ResumoDasBancasAlteradasComponent);
  tela.detectChanges();
  return tela.nativeElement as HTMLElement;
}

it.each([
  [undefined, [], 'de todas para nenhuma'],
  [[], undefined, 'de nenhuma para todas'],
  [undefined, ['PRIMEIRA'], 'de todas para somente Primeira'],
  [['PRIMEIRA'], undefined, 'de somente Primeira para todas'],
  [[], ['PRIMEIRA'], 'de nenhuma para somente Primeira'],
  [['PRIMEIRA'], [], 'de somente Primeira para nenhuma'],
  [['PRIMEIRA'], ['SEGUNDA', 'PRIMEIRA'], 'de somente Primeira para somente Segunda, Primeira'],
  [
    ['PRIMEIRA', 'SEGUNDA'],
    ['SEGUNDA', 'PRIMEIRA'],
    'de somente Primeira, Segunda para somente Segunda, Primeira',
  ],
])('mostra a alteração das modalidades: %s para %s', (antes, depois, trecho) => {
  const resumo = resumoDasModalidades(antes, depois);
  expect(resumo.textContent).toContain(`modalidades da convocação ${trecho}`);
});

it('não mostra resumo quando a banca continua sem atender modalidades', () => {
  const resumo = resumoDasModalidades([], []);
  expect(resumo.querySelector('section')).toBeNull();
});
