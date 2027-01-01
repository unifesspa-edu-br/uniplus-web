import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AppConfigService } from '@uniplus/shared-data/config';
import { apiOk } from '@uniplus/shared-core/http';
import { HttpHeaders } from '@angular/common/http';
import { ModalidadesApi } from '@uniplus/shared-data/configuracao';
import { TipoRegraCodigo, type RegraCatalogoDto } from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import { By } from '@angular/platform-browser';
import { RegraDoPreenchimentoComponent } from '../../wizard/shared/preenchimento-das-vagas/regra-do-preenchimento.component';
import { configuracaoDoEnvio } from '../configuracao-do-envio';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { beforeEach, expect, it, vi } from 'vitest';
import { CatalogoDasRegrasDoPreenchimento } from '../../wizard/shared/preenchimento-das-vagas/catalogo-das-regras-do-preenchimento.service';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { PreenchimentoDasVagasDaRetificacaoComponent } from './preenchimento-das-vagas-da-retificacao.component';
import { PreenchimentoDasVagasDaRetificacao } from './preenchimento-das-vagas-da-retificacao.service';
import { RegrasDeDistribuicaoDoDocumento } from './regras-de-distribuicao-do-documento.service';
import { conjuntoDoDocumentoParaTeste } from './conjunto-do-documento.testing';
import type { RecusaOrdenada } from '../../wizard/shared/recusas/ordem-das-recusas';

const aberta = signal(false);
const situacao = signal<'pronta' | 'falhou'>('pronta');
const regras = signal<RegraCatalogoDto[]>([]);
const recarregar = vi.fn();
const ocupacao = {
  codigo: 'O',
  versao: '1',
  tipo: { codigo: TipoRegraCodigo.REGRA_OCUPACAO_VAGAS },
  ordemDeOcupacao: ['A'],
} as unknown as RegraCatalogoDto;
const quadro = {
  codigo: 'Q',
  versao: '1',
  tipo: { codigo: TipoRegraCodigo.REGRA_QUADRO_REMANEJAMENTO },
  quadroDeRemanejamento: [{ modalidadeCodigo: 'A', destinos: [] }],
} as unknown as RegraCatalogoDto;

beforeEach(() => {
  aberta.set(false);
  situacao.set('pronta');
  regras.set([]);
  recarregar.mockReset();
  TestBed.configureTestingModule({
    providers: [
      RetificacaoEmEdicao,
      {
        provide: ModalidadesApi,
        useValue: {
          listar: () =>
            of(apiOk([{ codigo: 'A', nome: 'Ampla concorrência' }], 200, new HttpHeaders())),
        },
      },
      { provide: AppConfigService, useValue: { config: () => ({}) } },
    ],
  });
  TestBed.overrideComponent(PreenchimentoDasVagasDaRetificacaoComponent, {
    remove: { providers: [CatalogoDasRegrasDoPreenchimento, RegrasDeDistribuicaoDoDocumento] },
    add: {
      providers: [
        PreenchimentoDasVagasDaRetificacao,
        {
          provide: CatalogoDasRegrasDoPreenchimento,
          useValue: { regras, situacao, carregar: vi.fn(), recarregar },
        },
        {
          provide: RegrasDeDistribuicaoDoDocumento,
          useFactory: () => ({
            conjunto: conjuntoDoDocumentoParaTeste(),
            situacao: signal('pronta'),
            temOfertaAberta: aberta,
            tentarDeNovo: vi.fn(),
          }),
        },
      ],
    },
  });
});

it('grava no documento a regra que completa o bloco e mostra ordem e quadro dele', () => {
  regras.set([ocupacao, { ...ocupacao, codigo: 'P' }, quadro]);
  montar(['A']);
  const fixture = TestBed.createComponent(PreenchimentoDasVagasDaRetificacaoComponent);
  fixture.detectChanges();
  fixture.debugElement
    .query(By.directive(RegraDoPreenchimentoComponent))
    .componentInstance.escolher.emit({ codigo: 'O', versao: '1' });
  fixture.detectChanges();
  expect(
    TestBed.inject(RetificacaoEmEdicao).documento()?.preenchimentoDasVagas?.ordemDeOcupacao,
  ).toEqual(['A']);
  expect(
    TestBed.inject(RetificacaoEmEdicao).documento()?.preenchimentoDasVagas?.quadroDeRemanejamento,
  ).toEqual([{ modalidadeCodigo: 'A', destinos: [] }]);
  expect(fixture.nativeElement.querySelector('sel-ordem-de-ocupacao').textContent).toContain(
    'A — Ampla concorrência',
  );
  expect(fixture.nativeElement.querySelector('tbody').textContent).toContain(
    'A — Ampla concorrência',
  );
});

it('mostra no DOM o mesmo que a configuração do envio leva', () => {
  regras.set([ocupacao, quadro]);
  const documento = {
    distribuicaoVagas: [{ modalidades: [{ codigo: 'A' }] }],
    preenchimentoDasVagas: {
      regraDeOcupacao: { codigo: 'O', versao: '1' },
      regraDoQuadroDeRemanejamento: { codigo: 'Q', versao: '1' },
      ordemDeOcupacao: ['DOCUMENTO'],
      quadroDeRemanejamento: [{ modalidadeCodigo: 'DOCUMENTO', destinos: ['DESTINO'] }],
    },
  } as unknown as DocumentoDaConfiguracao;
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  edicao.abrir({ id: 'processo', versao: 1, etag: 'versao', documento });
  const fixture = TestBed.createComponent(PreenchimentoDasVagasDaRetificacaoComponent);
  fixture.detectChanges();
  const atual = edicao.documento();
  if (!atual) throw new Error('Documento ausente');
  const enviado = configuracaoDoEnvio(atual).preenchimentoDasVagas;
  if (!enviado?.quadroDeRemanejamento) throw new Error('Preenchimento ausente');
  expect(
    Array.from(fixture.nativeElement.querySelectorAll('sel-ordem-de-ocupacao li'), (li) =>
      (li as HTMLElement).textContent?.trim(),
    ),
  ).toEqual(enviado.ordemDeOcupacao);
  const linha = fixture.nativeElement.querySelector('tbody tr');
  expect(linha.querySelector('th').textContent.trim()).toBe(
    enviado.quadroDeRemanejamento[0].modalidadeCodigo,
  );
  expect(
    Array.from(linha.querySelectorAll('li'), (li) => (li as HTMLElement).textContent?.trim()),
  ).toEqual(enviado.quadroDeRemanejamento[0].destinos);
});

const blocoComRegraIndisponivel = {
  regraDeOcupacao: { codigo: 'ANTIGA', versao: '1' },
  regraDoQuadroDeRemanejamento: { codigo: 'Q', versao: '1' },
  ordemDeOcupacao: ['ANTIGA'],
  quadroDeRemanejamento: [{ modalidadeCodigo: 'A', destinos: [] }],
};
const blocoComRegraSubstituta = {
  ...blocoComRegraIndisponivel,
  regraDeOcupacao: { codigo: 'O', versao: '1' },
  ordemDeOcupacao: ['A'],
};

function abrirComRegraIndisponivel(): RetificacaoEmEdicao {
  const documento = {
    distribuicaoVagas: [{ modalidades: [{ codigo: 'A' }] }],
    preenchimentoDasVagas: blocoComRegraIndisponivel,
  } as unknown as DocumentoDaConfiguracao;
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  edicao.abrir({ id: 'processo', versao: 1, etag: 'versao', documento });
  return edicao;
}

it('permite substituir a regra gravada indisponível pela única opção compatível', () => {
  regras.set([ocupacao, quadro]);
  const edicao = abrirComRegraIndisponivel();
  const fixture = TestBed.createComponent(PreenchimentoDasVagasDaRetificacaoComponent);
  fixture.detectChanges();
  const radio = fixture.nativeElement.querySelector(
    'sel-regra-do-preenchimento input',
  ) as HTMLInputElement;
  expect(radio.checked).toBe(false);
  radio.click();
  fixture.detectChanges();
  expect(edicao.documento()?.preenchimentoDasVagas).toEqual(blocoComRegraSubstituta);
  expect(fixture.nativeElement.querySelector('[role="status"]')).toBeNull();
});

function blocoComMomento(indisponivel: boolean) {
  return {
    ...blocoComRegraIndisponivel,
    regraDeOcupacao: indisponivel
      ? blocoComRegraIndisponivel.regraDeOcupacao
      : { codigo: 'O', versao: '1' },
    regraDoMomentoDoRemanejamento: { codigo: 'M', versao: '1' },
  };
}

function prepararMomento(indisponivel: boolean) {
  regras.set([ocupacao, quadro]);
  const edicao = abrirComRegraIndisponivel();
  const bloco = blocoComMomento(indisponivel);
  const documento = {
    distribuicaoVagas: [{ modalidades: [{ codigo: 'A' }] }],
    preenchimentoDasVagas: bloco,
  } as unknown as DocumentoDaConfiguracao;
  edicao.abrir({ id: 'processo', versao: 1, etag: 'versao', documento });
  return { edicao, bloco };
}

function clicarRegra(tela: HTMLElement, grupo: string) {
  const radio = tela.querySelector<HTMLInputElement>(`[data-grupo-foco="${grupo}"] input`);
  if (!radio) throw new Error('Escolha ausente');
  radio.click();
}

it.each([false, true])(
  'não oferece retirar o momento sem regra no catálogo, com ocupação indisponível: %s',
  (indisponivel) => {
    const { edicao, bloco } = prepararMomento(indisponivel);
    const fixture = TestBed.createComponent(PreenchimentoDasVagasDaRetificacaoComponent);
    fixture.detectChanges();
    const grupo = fixture.nativeElement.querySelector('[data-grupo-foco="momento"]');
    expect(grupo.querySelector('input')).toBeNull();
    expect(grupo.textContent).toContain('não está mais entre as opções');
    expect(grupo.textContent).toContain(
      'O catálogo não tem regra do momento do remanejamento. Ela precisa ser cadastrada antes da publicação.',
    );
    expect(edicao.documento()?.preenchimentoDasVagas).toEqual(bloco);
  },
);

function abrirTela(modalidades: string[]) {
  const documento = {
    distribuicaoVagas: [{ modalidades: modalidades.map((codigo) => ({ codigo })) }],
  } as unknown as DocumentoDaConfiguracao;
  TestBed.inject(RetificacaoEmEdicao).abrir({
    id: 'processo',
    versao: 1,
    etag: 'versao',
    documento,
  });
  const fixture = TestBed.createComponent(PreenchimentoDasVagasDaRetificacaoComponent);
  fixture.detectChanges();
  return fixture;
}

function montar(modalidades: string[]): HTMLElement {
  return abrirTela(modalidades).nativeElement as HTMLElement;
}

it('oculta a seção quando não há modalidades ofertadas', () => {
  expect(montar([]).querySelector('section')).toBeNull();
});

it('explica a indisponibilidade da gravação para distribuição institucional sem controles editáveis', () => {
  aberta.set(true);
  const tela = montar(['A']);
  expect(tela.textContent?.replace(/\s+/g, ' ')).toContain(
    'O preenchimento das vagas ainda não pode ser gravado quando as modalidades são escolhidas pelo processo (regra «Distribuição institucional»). Se o processo ainda não tem o preenchimento, a retificação não pode ser enviada.',
  );
  expect(tela.querySelector('input:not(:disabled)')).toBeNull();
});

it('oferece nova tentativa quando o catálogo falha', () => {
  situacao.set('falhou');
  expect(montar(['A']).textContent).toContain('Carregar de novo');
});

it('pede as regras de novo ao clicar e mostra o conteúdo quando a leitura volta', () => {
  situacao.set('falhou');
  recarregar.mockImplementation(() => {
    situacao.set('pronta');
    regras.set([ocupacao, quadro]);
  });
  const fixture = abrirTela(['A']);
  const botao = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
  expect(botao.textContent).toContain('Carregar de novo');
  expect(fixture.nativeElement.textContent).toContain(
    'Não foi possível carregar as regras do preenchimento das vagas.',
  );
  botao.click();
  fixture.detectChanges();
  expect(recarregar).toHaveBeenCalledOnce();
  expect(fixture.nativeElement.textContent).toContain('Regras de preenchimento');
  expect(fixture.nativeElement.querySelector('button')).toBeNull();
});

it.each([
  ['regraDeOcupacao', '#retificacao-recusa-ocupacao'],
  ['regraDoQuadroDeRemanejamento', '#retificacao-recusa-quadro'],
  ['regraDoMomentoDoRemanejamento', '#retificacao-recusa-momento'],
  ['ordemDeOcupacao/0', 'sel-ordem-de-ocupacao'],
  ['quadroDeRemanejamento/0', 'sel-quadro-de-remanejamento'],
  ['', '[role="alert"]'],
])('mostra a recusa de %s no local correspondente', (campo, seletor) => {
  const tela = telaComRecusas([novaRecusa(`/preenchimentoDasVagas${campo ? '/' + campo : ''}`)]);
  expect(tela.querySelector(seletor)?.textContent).toContain('Mensagem da recusa');
});

it.each([
  ['regraDeOcupacao', 'Regra de ocupação das vagas', 'retificacao-recusa-ocupacao'],
  ['regraDoQuadroDeRemanejamento', 'Regra do quadro de remanejamento', 'retificacao-recusa-quadro'],
  ['regraDoMomentoDoRemanejamento', 'Momento do remanejamento', 'retificacao-recusa-momento'],
])('associa a recusa de %s ao grupo com nome e foco', (campo, nome, id) => {
  const tela = telaComRecusas([novaRecusa(`/preenchimentoDasVagas/${campo}`)]);
  const grupo = tela.querySelector(`[role="group"][aria-label="${nome}"]`);
  expect(grupo?.getAttribute('tabindex')).toBe('-1');
  expect(grupo?.getAttribute('aria-invalid')).toBe('true');
  expect(grupo?.getAttribute('aria-describedby')).toBe(id);
  expect(grupo?.querySelector(`#${id}`)?.textContent).toContain('Mensagem da recusa');
});

it.each([
  'preenchimento_das_vagas_com_resultado_da_classificacao_nao_muda',
  'preenchimento_das_vagas.nao_declarado',
])('mostra %s no alerta da seção', (codigo) => {
  const tela = telaComRecusas([novaRecusa('/preenchimentoDasVagas', codigo)]);
  expect(tela.querySelector('[role="alert"]')?.textContent).toContain('Mensagem da recusa');
});

it.each([
  ['/preenchimentoDasVagas', 'preenchimento_das_vagas.nao_declarado'],
  ['/preenchimentoDasVagas/regraDoMomentoDoRemanejamento', 'regra_do_momento_obrigatoria'],
])(
  'com modalidades escolhidas pelo processo, mostra a recusa de %s junto da limitação',
  (campo, codigo) => {
    aberta.set(true);
    const tela = telaComRecusas([novaRecusa(campo, codigo)]);
    expect(tela.textContent).toContain('Mensagem da recusa');
    expect(tela.textContent).toContain('pelo processo (regra «Distribuição institucional»)');
  },
);

it('não mostra recusas de outra seção', () => {
  expect(telaComRecusas([novaRecusa('/datas/inicio')]).textContent).not.toContain(
    'Mensagem da recusa',
  );
});

function novaRecusa(campo: string, codigo = 'erro'): RecusaOrdenada {
  return {
    campo,
    codigo,
    mensagem: 'Mensagem da recusa',
    pagina: 'vagas',
    ordem: 0,
    resposta: 1,
    origem: 'publicacao',
    aConferir: false,
  };
}

function prepararDuasRegrasIndisponiveis() {
  regras.set([ocupacao, quadro]);
  const edicao = abrirComRegraIndisponivel();
  edicao.aplicar((doc) => ({
    ...doc,
    preenchimentoDasVagas: {
      ...blocoComRegraIndisponivel,
      regraDoQuadroDeRemanejamento: { codigo: 'ANTIGA', versao: '1' },
    },
  }));
  const fixture = TestBed.createComponent(PreenchimentoDasVagasDaRetificacaoComponent);
  fixture.componentRef.setInput('recusas', [
    novaRecusa('/preenchimentoDasVagas/regraDeOcupacao'),
    novaRecusa('/preenchimentoDasVagas/regraDoQuadroDeRemanejamento'),
  ]);
  return fixture;
}

it('emite cada regra gravada ao concluir duas escolhas pendentes', () => {
  const fixture = prepararDuasRegrasIndisponiveis();
  const emitido = vi.fn();
  fixture.componentInstance.regraAlterada.subscribe(emitido);
  fixture.detectChanges();
  clicarRegra(fixture.nativeElement, 'ocupacao');
  fixture.detectChanges();
  expect(emitido).not.toHaveBeenCalled();
  clicarRegra(fixture.nativeElement, 'quadro');
  expect(emitido.mock.calls.map(([parte]) => parte).sort()).toEqual(['ocupacao', 'quadro']);
});

function telaComRecusas(recusas: RecusaOrdenada[]): HTMLElement {
  regras.set([ocupacao, quadro]);
  const documento = {
    distribuicaoVagas: [{ modalidades: [{ codigo: 'A' }] }],
    preenchimentoDasVagas: {
      regraDeOcupacao: { codigo: 'O', versao: '1' },
      regraDoQuadroDeRemanejamento: { codigo: 'Q', versao: '1' },
      ordemDeOcupacao: ['A'],
      quadroDeRemanejamento: [{ modalidadeCodigo: 'A', destinos: [] }],
    },
  } as unknown as DocumentoDaConfiguracao;
  TestBed.inject(RetificacaoEmEdicao).abrir({
    id: 'processo',
    versao: 1,
    etag: 'versao',
    documento,
  });
  const fixture = TestBed.createComponent(PreenchimentoDasVagasDaRetificacaoComponent);
  fixture.componentRef.setInput('recusas', recusas);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}
