import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { apiOk } from '@uniplus/shared-core/http';
import type { ProcessoSeletivoDto } from '@uniplus/shared-data/selecao';
import { beforeEach, describe, expect, it } from 'vitest';
import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';
import { ReleituraDoSnapshot } from '../../shared/releitura-do-snapshot.service';
import { montarGravacaoDasEdicoes, respostaRecusada } from './gravacao-das-edicoes.testing';

const LUGARES: Readonly<Record<string, string>> = {
  'opcoes[1].codigo': 'ENEM 2025: ',
  'opcoes[1].rotulo': 'ENEM 2025: ',
  quantidadeMaximaDeEscolhas: 'Quantidade máxima de edições: ',
  opcoes: 'Edições do ENEM aceitas: ',
};

function lugarEsperado(campo: string): string {
  return LUGARES[campo] ?? '';
}

describe('GravacaoDasEdicoes', () => {
  let definir: ReturnType<typeof montarGravacaoDasEdicoes>['definir'];
  let obterDetalhe: ReturnType<typeof montarGravacaoDasEdicoes>['obterDetalhe'];
  let store: ReturnType<typeof montarGravacaoDasEdicoes>['store'];
  let gravacao: ReturnType<typeof montarGravacaoDasEdicoes>['gravacao'];
  let caixa: ReturnType<typeof montarGravacaoDasEdicoes>['caixa'];

  beforeEach(() => {
    ({ definir, obterDetalhe, store, gravacao, caixa } = montarGravacaoDasEdicoes());
  });

  it('exige classificação gravada baseada no ENEM', async () => {
    await gravacao.gravar();
    expect(definir).not.toHaveBeenCalled();
  });

  it('envia opções e máximo juntos sem mínima', async () => {
    store.classificacao.baseadaEmEnemGravada.set(true);
    definir.mockResolvedValue({ ok: true });
    await gravacao.gravar();
    expect(definir).toHaveBeenCalledWith('processo', 'EDICOES_DO_ENEM', {
      opcoes: [
        { codigo: '2024', rotulo: 'ENEM 2024' },
        { codigo: '2025', rotulo: 'ENEM 2025' },
      ],
      quantidadeMaximaDeEscolhas: 2,
    });
    expect(store.classificacao.quantidadeMaximaDeEdicoesGravada()).toBe(2);
    expect(gravacao.sucesso()).toBe(true);
  });

  it('fecha a repetição das edições com os valores enviados e limpa as recusas', async () => {
    store.classificacao.baseadaEmEnemGravada.set(true);
    store.travamentoDeOrquestracao.set(true);
    definir.mockResolvedValue(
      respostaRecusada(
        { errors: [{ code: 'ano', field: 'opcoes[0].codigo', message: 'Recusa' }] },
        true,
      ),
    );
    await gravacao.gravar();
    expect(caixa()).toEqual(['ENEM 2024: Recusa (código ano)']);
    store.patchObjectSection('classificacao', { edicoesEnem: ['2026'] });
    TestBed.inject(GravacaoDoProcesso).confirmarRepeticao({
      recurso: 'classificacao',
      passo: 'Fórmula e precisão',
    });
    expect(gravacao.sucesso()).toBe(false);
    TestBed.inject(GravacaoDoProcesso).confirmarRepeticao({
      recurso: 'opcoesDosDados',
      passo: 'Fórmula e precisão',
    });
    expect(store.classificacao.edicoesGravadas()).toEqual(['2024', '2025']);
    expect(store.classificacao.quantidadeMaximaDeEdicoesGravada()).toBe(2);
    expect(gravacao.recusasDosAnos().size).toBe(0);
    expect(caixa()).toBeNull();
    expect(gravacao.sucesso()).toBe(true);
  });

  it.each([
    ['opcoesDosDados', null],
    ['classificacao', ['Recusa da repetição.']],
  ] as const)(
    'na edição seguinte à repetição recusada de %s, a caixa fica %j',
    (recurso, restante) => {
      store.definirErroDoPasso({ mensagens: ['Recusa da repetição.'], referencias: [] });
      TestBed.inject(GravacaoDoProcesso).recusarRepeticao({
        recurso,
        passo: 'Fórmula e precisão',
      });

      gravacao.limpar();

      expect(caixa()).toEqual(restante);
    },
  );

  it.each([
    [
      'uniplus.selecao.opcoes_do_dado.quantidade_maxima_invalida',
      'quantidadeMaximaDeEscolhas',
      'maximo',
    ],
    [
      'uniplus.selecao.opcoes_do_dado.quantidade_maxima_maior_que_opcoes',
      'quantidadeMaximaDeEscolhas',
      'maximo',
    ],
    ['uniplus.selecao.edicoes_do_enem.edicao_sem_leiaute', 'opcoes[1].codigo', 'ano'],
    ['uniplus.selecao.edicoes_do_enem.ano_da_edicao_invalido', 'opcoes[1].codigo', 'ano'],
    ['uniplus.selecao.opcoes_do_dado.codigo_invalido', 'opcoes[1].codigo', 'ano'],
    ['uniplus.selecao.opcoes_do_dado.codigo_repetido', 'opcoes[1].codigo', 'ano'],
    ['uniplus.selecao.opcoes_do_dado.rotulo_invalido', 'opcoes[1].rotulo', 'geral'],
    ['uniplus.selecao.opcoes_do_dado.origem_das_opcoes_incompativel', 'dadoCodigo', 'geral'],
    [
      'uniplus.selecao.opcoes_do_dado.limites_nao_permitidos',
      'quantidadeMinimaDeEscolhas',
      'geral',
    ],
    [
      'uniplus.selecao.opcoes_do_dado.quantidade_minima_invalida',
      'quantidadeMinimaDeEscolhas',
      'geral',
    ],
    [
      'uniplus.selecao.opcoes_do_dado.quantidade_minima_maior_que_maxima',
      'quantidadeMinimaDeEscolhas',
      'geral',
    ],
    [
      'uniplus.selecao.edicoes_do_enem.quantidade_minima_nao_configuravel',
      'quantidadeMinimaDeEscolhas',
      'geral',
    ],
    ['uniplus.selecao.opcoes_do_dado.opcao_ainda_referenciada', 'opcoes', 'geral'],
    ['uniplus.selecao.edicoes_do_enem.configuracao_nao_permitida', 'dadoCodigo', 'geral'],
    ['uniplus.selecao.processo_seletivo.mutacao_pos_publicacao_bloqueada', '', 'geral'],
    ['uniplus.selecao.processo_seletivo.mutacao_fora_de_estado_editavel', '', 'geral'],
  ])('encaminha %s', async (code, field, destino) => {
    store.classificacao.baseadaEmEnemGravada.set(true);
    definir.mockResolvedValue(respostaRecusada({ errors: [{ code, field, message: 'Recusa' }] }));
    await gravacao.gravar();
    expect(gravacao.recusasDosAnos().get(1) ?? []).toEqual(destino === 'ano' ? ['Recusa'] : []);
    expect(gravacao.recusasDoMaximo()).toEqual(destino === 'maximo' ? ['Recusa'] : []);
    expect(caixa()).toEqual([`${lugarEsperado(field)}Recusa (código ${code})`]);
  });

  it('descarta releitura iniciada antes da gravação aceita', async () => {
    let responder!: (valor: ReturnType<typeof apiOk<ProcessoSeletivoDto>>) => void;
    obterDetalhe.mockReturnValue(
      new Promise((resolve) => {
        responder = resolve;
      }),
    );
    store.classificacao.baseadaEmEnemGravada.set(true);
    store.travamentoDeOrquestracao.set(true);
    definir.mockResolvedValue({ ok: true });
    const leitura = TestBed.inject(ReleituraDoSnapshot).reler();
    await gravacao.gravar();
    responder(
      apiOk({ opcoesDosDados: [] } as unknown as ProcessoSeletivoDto, 200, new HttpHeaders()),
    );
    await expect(leitura).resolves.toBe('superada');
    expect(store.classificacao.edicoesGravadas()).toEqual(['2024', '2025']);
  });

  it('descarta releitura iniciada durante a gravação aceita', async () => {
    let concluir!: (valor: { ok: true }) => void;
    let responder!: (valor: ReturnType<typeof apiOk<ProcessoSeletivoDto>>) => void;
    definir.mockReturnValue(new Promise((resolve) => (concluir = resolve)));
    obterDetalhe.mockReturnValue(new Promise((resolve) => (responder = resolve)));
    store.classificacao.baseadaEmEnemGravada.set(true);
    store.travamentoDeOrquestracao.set(true);
    const envio = gravacao.gravar();
    const leitura = TestBed.inject(ReleituraDoSnapshot).reler();
    concluir({ ok: true });
    await envio;
    responder(
      apiOk({ opcoesDosDados: [] } as unknown as ProcessoSeletivoDto, 200, new HttpHeaders()),
    );
    await expect(leitura).resolves.toBe('superada');
    expect(store.classificacao.edicoesGravadas()).toEqual(['2024', '2025']);
  });

  it('descarta releitura anterior à resposta inconclusiva e aceita uma posterior', async () => {
    let concluir!: (valor: ReturnType<typeof respostaRecusada>) => void;
    let responder!: (valor: ReturnType<typeof apiOk<ProcessoSeletivoDto>>) => void;
    definir.mockReturnValue(new Promise((resolve) => (concluir = resolve)));
    obterDetalhe.mockReturnValueOnce(new Promise((resolve) => (responder = resolve)));
    store.classificacao.baseadaEmEnemGravada.set(true);
    store.travamentoDeOrquestracao.set(true);
    const envio = gravacao.gravar();
    const releitura = TestBed.inject(ReleituraDoSnapshot);
    const leituraAnterior = releitura.reler();
    concluir(respostaRecusada({ status: 503 }, true));
    await envio;
    responder(
      apiOk({ opcoesDosDados: [] } as unknown as ProcessoSeletivoDto, 200, new HttpHeaders()),
    );
    await expect(leituraAnterior).resolves.toBe('superada');
    expect(store.classificacao.edicoesGravadas()).toBeNull();

    obterDetalhe.mockResolvedValue(
      apiOk({ opcoesDosDados: [] } as unknown as ProcessoSeletivoDto, 200, new HttpHeaders()),
    );
    await expect(releitura.reler()).resolves.toBe('lida');
    expect(store.classificacao.edicoesGravadas()).toEqual([]);
  });

  it('impede dois envios simultâneos', async () => {
    store.classificacao.baseadaEmEnemGravada.set(true);
    let concluir: (valor: { ok: true }) => void = () => undefined;
    definir.mockReturnValue(
      new Promise((resolve) => {
        concluir = resolve;
      }),
    );
    const primeira = gravacao.gravar();
    await gravacao.gravar();
    expect(definir).toHaveBeenCalledTimes(1);
    concluir({ ok: true });
    await primeira;
  });
});
