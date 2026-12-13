import { TestBed } from '@angular/core/testing';
import { expect, it } from 'vitest';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { AutoridadeERecursoComponent } from './autoridade-e-recurso.component';
import { recusasDoProblema } from '@uniplus/shared-core/http';
import { recusasDaAutoridade } from './recusas-da-autoridade';
import { diferencasDasBancas } from './diferencas-das-bancas';
import { PublicacaoDaRetificacao } from '../publicacao-da-retificacao';
import { CatalogoDeBancas } from '../../wizard/passos/cronograma/catalogos/catalogo-de-bancas.service';
import {
  bancaParaDocumento,
  bancaParaModelo,
} from '../../wizard/documento/adaptadores/banca.adaptador';
import { focarPrimeiraRecusa } from '../foco-da-primeira-recusa';

const documento: DocumentoDaConfiguracao = {
  formato: 'uniplus.selecao.configuracao',
  versaoFormato: 1,
  cronograma: {
    fases: [
      {
        chave: 'fase',
        tipoFaseCodigo: 'TIPO',
        noMesmoMomentoDaAnterior: false,
        bancasRequeridas: [{ chave: 'a', tipoBancaCodigo: 'TIPO', tipoBancaNome: 'Documental' }],
        publicacoesPrevistas: [{ atoCodigo: 'ATO', bancaResponsavelChave: 'retirada' }],
        regraRecurso: { regraCodigo: 'REGRA' },
      },
    ],
  },
  etapas: [
    { chave: 'etapa', bancas: [{ chave: 'b', tipoBancaCodigo: 'TIPO', tipoBancaNome: 'Outra' }] },
  ],
} as DocumentoDaConfiguracao;

function montar(desabilitado = false) {
  TestBed.configureTestingModule({ providers: [RetificacaoEmEdicao] });
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  edicao.abrir({ id: 'processo', versao: 1, etag: 'um', documento });
  const tela = TestBed.createComponent(AutoridadeERecursoComponent);
  tela.componentRef.setInput('fase', documento.cronograma?.fases?.[0]);
  tela.componentRef.setInput('idBase', 'teste');
  tela.componentRef.setInput('desabilitado', desabilitado);
  tela.detectChanges();
  return { tela, edicao };
}

it('apresenta a banca retirada e apenas as bancas da fase', () => {
  const { tela } = montar();
  const texto = (tela.nativeElement as HTMLElement).textContent ?? '';
  expect(texto).toContain('Banca retirada');
  expect(texto).toContain('Documental');
  expect(texto).not.toContain('Outra');
  expect(texto).not.toContain('retirada</option>');
});

it('escolhe a banca sem alterar os demais dados', () => {
  const { tela, edicao } = montar();
  const campo = tela.nativeElement.querySelector('#teste-responsavel-0') as HTMLSelectElement;
  campo.value = 'a';
  campo.dispatchEvent(new Event('change'));
  const esperado = structuredClone(documento);
  const publicacao = esperado.cronograma?.fases?.[0].publicacoesPrevistas?.[0];
  Object.assign(publicacao ?? {}, { bancaResponsavelChave: 'a' });
  expect(edicao.documento()).toEqual(esperado);
});

it('não grava quando desabilitado e não apresenta divisão de votos na fase', () => {
  const { tela, edicao } = montar(true);
  const campo = tela.nativeElement.querySelector('#teste-responsavel-0') as HTMLSelectElement;
  campo.value = 'a';
  campo.dispatchEvent(new Event('change'));
  expect(edicao.documento()).toEqual(documento);
  expect(tela.nativeElement.querySelector('#teste-divisao')).toBeNull();
});

it('compara a autoridade, a abertura e a divisão de votos', () => {
  const atual: DocumentoDaConfiguracao = {
    ...documento,
    etapas: [
      {
        chave: 'etapa',
        publicacoesPrevistas: [{ atoCodigo: 'ATO' }],
        recursos: [{ regraCodigo: 'R' }],
      },
    ],
  };
  const depois: DocumentoDaConfiguracao = {
    ...atual,
    etapas: [
      {
        ...atual.etapas?.[0],
        chave: 'etapa',
        publicacoesPrevistas: [{ atoCodigo: 'ATO', bancasQuePublicamChaves: ['b'] }],
        recursos: [{ regraCodigo: 'R', formaDeAberturaDoRecurso: 'RESULTADO_POR_BANCA' }],
        regraDeDivisaoDeVotos: 'RESULTADO_FAVORAVEL_A_PESSOA_CANDIDATA',
      },
    ],
  };
  expect(diferencasDasBancas(atual, depois).map((item) => item.estado)).toEqual([
    'recurso',
    'publicacao',
    'divisao',
  ]);
});

it('troca a autoridade individual por várias bancas sem apagar outros campos', () => {
  const { tela, edicao } = montar();
  const radios = tela.nativeElement.querySelectorAll(
    'input[type=radio]',
  ) as NodeListOf<HTMLInputElement>;
  radios[2].dispatchEvent(new Event('change'));
  const publicacao = edicao.documento()?.cronograma?.fases?.[0].publicacoesPrevistas?.[0];
  expect(publicacao).toEqual({ atoCodigo: 'ATO', bancasQuePublicamChaves: [] });
});

it('grava a abertura sem alterar os outros parâmetros', () => {
  const { tela, edicao } = montar();
  const campo = tela.nativeElement.querySelector('#teste-abertura') as HTMLSelectElement;
  campo.value = 'RESULTADO_POR_BANCA';
  campo.dispatchEvent(new Event('change'));
  expect(edicao.documento()?.cronograma?.fases?.[0].regraRecurso).toEqual({
    regraCodigo: 'REGRA',
    formaDeAberturaDoRecurso: 'RESULTADO_POR_BANCA',
  });
});

it('associa as recusas ao lugar enviado e conserva a ordem das mensagens', () => {
  const problema = {
    code: 'recusa',
    title: 'Falha',
    status: 422,
    type: 'about:blank',
    traceId: '',
    errors: [
      {
        field: '/cronograma/fases/0/publicacoesPrevistas/0/bancaResponsavelChave',
        code: 'publicacao_prevista.banca_fora_do_contexto',
        message: 'Primeira',
      },
      {
        field: '/cronograma/fases/0/publicacoesPrevistas/0/bancaResponsavelChave',
        code: 'outra',
        message: 'Segunda',
      },
    ],
  };
  const recusas = recusasDoProblema(problema).deCampo;
  const destino = {
    tipo: 'fase' as const,
    chave: 'fase',
    campo: 'publicacoesPrevistas',
    posicao: 0,
  };
  expect(recusasDaAutoridade(recusas, documento, destino).map((item) => item.mensagem)).toEqual([
    'Primeira',
    'Segunda',
  ]);
  expect(recusasDaAutoridade(recusas, documento, { ...destino, chave: 'outra' })).toEqual([]);
});

it('grava a divisão de votos somente na etapa', () => {
  const { tela, edicao } = montar();
  tela.componentRef.setInput('fase', undefined);
  tela.componentRef.setInput('etapa', {
    ...documento.etapas?.[0],
    tiposDeDecisao: ['NOTA_DA_ETAPA'],
  });
  tela.detectChanges();
  const campo = tela.nativeElement.querySelector('#teste-divisao') as HTMLSelectElement;
  campo.value = 'RESULTADO_FAVORAVEL_A_PESSOA_CANDIDATA';
  campo.dispatchEvent(new Event('change'));
  expect(edicao.documento()?.etapas?.[0].regraDeDivisaoDeVotos).toBe(
    'RESULTADO_FAVORAVEL_A_PESSOA_CANDIDATA',
  );
  expect(edicao.documento()?.cronograma).toEqual(documento.cronograma);
});

it('permite focar o grupo de quem publica quando recebe uma recusa', () => {
  const { tela } = montar();
  const grupo = tela.nativeElement.querySelector('fieldset') as HTMLFieldSetElement;
  document.body.append(tela.nativeElement);
  grupo.focus();
  expect(document.activeElement).toBe(grupo);
  tela.nativeElement.remove();
});

const recusaDaPublicacao = recusasDoProblema({
  type: 'about:blank',
  title: 'Falha',
  status: 422,
  code: 'uniplus.validacao',
  traceId: '',
  errors: [
    {
      field: '/cronograma/fases/0/publicacoesPrevistas/0/bancaResponsavelChave',
      code: 'uniplus.recusa',
      message: 'Confira a banca.',
    },
  ],
}).deCampo;

function configurarPublicacaoComRecusa(): void {
  TestBed.configureTestingModule({
    providers: [
      RetificacaoEmEdicao,
      {
        provide: PublicacaoDaRetificacao,
        useValue: { recusas: () => recusaDaPublicacao, documentoDasRecusas: () => documento },
      },
    ],
  });
}

function montarGrupoComRecusa() {
  configurarPublicacaoComRecusa();
  const tela = TestBed.createComponent(AutoridadeERecursoComponent);
  tela.componentRef.setInput('fase', documento.cronograma?.fases?.[0]);
  tela.componentRef.setInput('idBase', 'teste');
  tela.detectChanges();
  return tela;
}

it('leva a primeira recusa ao grupo de quem publica', () => {
  const tela = montarGrupoComRecusa();
  document.body.append(tela.nativeElement);
  expect(focarPrimeiraRecusa(tela.nativeElement)).toBe(true);
  expect(document.activeElement).toBe(tela.nativeElement.querySelector('fieldset'));
  tela.nativeElement.remove();
});

it('mostra o novo tipo no seletor e nas caixas de publicação após a troca', () => {
  TestBed.configureTestingModule({
    providers: [
      RetificacaoEmEdicao,
      {
        provide: CatalogoDeBancas,
        useValue: { bancas: () => [{ codigo: { codigo: 'NOVO', rotulo: 'Banca nova' } }] },
      },
    ],
  });
  const fase = documento.cronograma?.fases?.[0];
  const anterior = fase?.bancasRequeridas?.[0];
  if (!fase || !anterior) throw new Error('Banca ausente');
  const nova = bancaParaDocumento(anterior, { ...bancaParaModelo(anterior), tipoBancaId: 'NOVO' });
  const tela = TestBed.createComponent(AutoridadeERecursoComponent);
  tela.componentRef.setInput('idBase', 'teste');
  tela.componentRef.setInput('fase', {
    ...fase,
    bancasRequeridas: [nova],
    publicacoesPrevistas: [{ atoCodigo: 'ATO', bancasQuePublicamChaves: ['a'] }],
  });
  tela.detectChanges();
  expect(tela.nativeElement.querySelector('option[value="a"]').textContent).toContain('Banca nova');
  const caixa = tela.nativeElement.querySelector('input[type="checkbox"]') as HTMLInputElement;
  expect(caixa.closest('label')?.textContent).toContain('Banca nova');
});
