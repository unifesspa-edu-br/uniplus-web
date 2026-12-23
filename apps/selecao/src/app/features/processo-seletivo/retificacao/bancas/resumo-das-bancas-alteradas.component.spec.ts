import { TestBed } from '@angular/core/testing';
import { RegraDeDivisaoDeVotos, type DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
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

function documentoComModalidades(
  modalidades: Modalidades,
  doProcesso: readonly string[] = [],
): DocumentoDaConfiguracao {
  return {
    ...baseDaRetificacao().documento,
    distribuicaoVagas: [{ modalidades: doProcesso.map((codigo) => ({ codigo })) }],
    cronograma: { fases: [faseComModalidades(modalidades)] },
  } as unknown as DocumentoDaConfiguracao;
}

function resumoDasModalidades(
  antes: Modalidades,
  depois: Modalidades,
  doProcesso?: { antes: string[]; depois: string[] },
): HTMLElement {
  TestBed.configureTestingModule({ providers: [RetificacaoEmEdicao] });
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  const base = baseDaRetificacao();
  TestBed.inject(RotulosDoCatalogo).adicionar([
    { codigo: 'PRIMEIRA', rotulo: 'Primeira' },
    { codigo: 'SEGUNDA', rotulo: 'Segunda' },
  ]);
  edicao.abrir({ ...base, documento: documentoComModalidades(antes, doProcesso?.antes) });
  edicao.aplicar(() => documentoComModalidades(depois, doProcesso?.depois));
  const tela = TestBed.createComponent(ResumoDasBancasAlteradasComponent);
  tela.detectChanges();
  return tela.nativeElement as HTMLElement;
}

it.each([
  [undefined, [], 'antes, todas; agora, nenhuma'],
  [[], undefined, 'antes, nenhuma; agora, todas'],
  [undefined, ['PRIMEIRA'], 'antes, todas; agora, somente PRIMEIRA — Primeira'],
  [['PRIMEIRA'], undefined, 'antes, somente PRIMEIRA — Primeira; agora, todas'],
  [[], ['PRIMEIRA'], 'antes, nenhuma; agora, somente PRIMEIRA — Primeira'],
  [['PRIMEIRA'], [], 'antes, somente PRIMEIRA — Primeira; agora, nenhuma'],
])('mostra a alteração das modalidades: %s para %s', (antes, depois, trecho) => {
  const resumo = resumoDasModalidades(antes, depois);
  expect(resumo.textContent).toContain(`modalidades atendidas: ${trecho}`);
});

const DUAS = ['PRIMEIRA', 'SEGUNDA'];
const TRES = [...DUAS, 'OUTRA'];

it.each([
  [undefined, DUAS, DUAS, 'antes, todas; agora, as 2 modalidades do processo, uma a uma'],
  [undefined, DUAS, TRES, 'antes, todas; agora, somente 2 modalidades'],
  [DUAS, undefined, TRES, 'antes, as 2 modalidades do processo, uma a uma; agora, todas'],
  [
    DUAS,
    TRES,
    TRES,
    'antes, as 2 modalidades do processo, uma a uma; agora, as 3 modalidades do processo, uma a uma',
  ],
  [
    undefined,
    ['PRIMEIRA'],
    ['PRIMEIRA'],
    'antes, todas; agora, PRIMEIRA — Primeira, a única do processo',
  ],
])('só diz «somente» quando falta modalidade do processo: %s, %s, %s', (...caso) => {
  const [antes, depois, novas, trecho] = caso;
  const resumo = resumoDasModalidades(antes, depois, { antes: DUAS, depois: novas });
  expect(resumo.textContent).toContain(`modalidades atendidas: ${trecho}`);
});

it('mostra em lista as modalidades quando são mais de uma', () => {
  const resumo = resumoDasModalidades(['PRIMEIRA', 'SEGUNDA'], ['SEGUNDA', 'PRIMEIRA', 'OUTRA']);
  expect(resumo.textContent).toContain(
    'antes, somente 2 modalidades; agora, somente 3 modalidades',
  );
  const listas = [...resumo.querySelectorAll('li ul')].map((lista) => [
    lista.previousElementSibling?.textContent,
    ...[...lista.children].map((item) => item.textContent),
  ]);
  expect(listas).toEqual([
    ['Modalidades atendidas antes:', 'PRIMEIRA — Primeira', 'SEGUNDA — Segunda'],
    ['Modalidades atendidas agora:', 'SEGUNDA — Segunda', 'PRIMEIRA — Primeira', 'OUTRA'],
  ]);
});

it('não repete em lista a modalidade única, que já está na frase', () => {
  const resumo = resumoDasModalidades(['PRIMEIRA'], ['SEGUNDA', 'PRIMEIRA']);
  expect(resumo.textContent).toContain(
    'antes, somente PRIMEIRA — Primeira; agora, somente 2 modalidades',
  );
  expect(resumo.querySelectorAll('li ul')).toHaveLength(1);
});

it('diz a divisão de votos de antes e a de agora', () => {
  TestBed.configureTestingModule({ providers: [RetificacaoEmEdicao] });
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  const base = baseDaRetificacao();
  const etapa = { chave: 'etapa', nome: 'Heteroidentificação' };
  edicao.abrir({ ...base, documento: { ...base.documento, etapas: [etapa] } });
  const regraDeDivisaoDeVotos = RegraDeDivisaoDeVotos.RESULTADO_FAVORAVEL_A_PESSOA_CANDIDATA;
  edicao.aplicar((documento) => ({
    ...documento,
    etapas: [{ ...etapa, regraDeDivisaoDeVotos }],
  }));
  const tela = TestBed.createComponent(ResumoDasBancasAlteradasComponent);
  tela.detectChanges();
  expect((tela.nativeElement as HTMLElement).querySelector('li')?.textContent?.trim()).toBe(
    'Divisão de votos, etapa Heteroidentificação: ' +
      'antes não informada; agora, o resultado favorece a pessoa candidata',
  );
});

it('não mostra resumo quando a banca continua sem atender modalidades', () => {
  const resumo = resumoDasModalidades([], []);
  expect(resumo.querySelector('section')).toBeNull();
});
