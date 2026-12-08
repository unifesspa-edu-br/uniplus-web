import { ErrorHandler, Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ProblemI18nService, isApiOk } from '@uniplus/shared-core/http';
import {
  FinalidadeDoDocumentoCodigo,
  ProcessoSeletivoDto,
  ProcessosSeletivosApi,
  PublicacaoDoProcessoApi,
  DocumentosEAtosDoProcessoApi,
} from '@uniplus/shared-data/selecao';

import { encerrarLeituraComFalha } from '../wizard/leituras-do-servidor';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { CadastroInicial } from '../wizard/shared/cadastro-inicial.service';
import { classificarDocumentos } from '../wizard/shared/hidratacao';
import { passosConcluidosDe } from '../wizard/shared/passos-concluidos';
import { CatalogosDeClassificacao } from '../wizard/passos/classificacao/catalogos-de-classificacao.service';
import { ehIdentificadorDoProcesso } from '../identificador-do-processo';
import { ConducaoDoWizard } from './conducao-do-wizard.service';
import { motivoDaFalhaDeLeitura } from './motivo-da-falha-de-leitura';

const FALHA_AO_MONTAR_O_PROCESSO =
  'O servidor devolveu o processo seletivo, mas esta tela não conseguiu ler o conteúdo.';

/**
 * Dona única da troca de processo no editor: lê o que o servidor tem e limpa o que a tela guardava
 * do anterior. A página reusa a mesma instância entre endereços, então quem lê e quem esquece
 * precisam ser um só, ou o estado de um processo vaza para o seguinte.
 */
@Injectable()
export class LeituraDoProcesso {
  private readonly store = inject(ProcessoSeletivoStore);
  private readonly api = inject(ProcessosSeletivosApi);
  private readonly publicacaoApi = inject(PublicacaoDoProcessoApi);
  private readonly documentosApi = inject(DocumentosEAtosDoProcessoApi);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly cadastro = inject(CadastroInicial);
  private readonly catalogosDeClassificacao = inject(CatalogosDeClassificacao);
  private readonly conducao = inject(ConducaoDoWizard);
  private readonly errorHandler = inject(ErrorHandler);

  /** Vez da leitura em curso; as respostas de vezes anteriores são descartadas. */
  private leituraEmCurso = 0;

  /**
   * Retomada por endereço: lê o detalhe oficial e os documentos registrados
   * do edital. Falha de leitura nunca vira rascunho vazio: abrir um cadastro novo sob o id de
   * outro processo levaria o operador a preencher tudo de novo e, na identificação, a criar uma
   * duplicata.
   */
  async retomar(id: string): Promise<void> {
    // Com a página reusada, trocar de processo antes de a leitura anterior responder deixa duas em
    // andamento. Se a mais antiga chegar por último, o endereço mostraria B com os dados de A, e um
    // anexo enviado ali iria para o processo errado. Cada leitura identifica sua vez e desiste ao
    // descobrir que foi superada.
    const leitura = ++this.leituraEmCurso;
    const superada = (): boolean => leitura !== this.leituraEmCurso;

    if (!this.validarIdentificador(id)) return;
    this.prepararEditorParaLeitura();
    await this.lerProcesso(id, superada).catch((erro: unknown) => {
      this.errorHandler.handleError(erro);
      if (!superada()) this.encerrarLeituraIlegivel();
    });
  }

  private encerrarLeituraIlegivel(): void {
    this.limparEditor();
    encerrarLeituraComFalha(this.store, 'falhaTemporaria', FALHA_AO_MONTAR_O_PROCESSO);
  }

  /** Encerra também o carregamento anterior quando o novo endereço é inválido. */
  private validarIdentificador(id: string): boolean {
    if (ehIdentificadorDoProcesso(id)) return true;
    encerrarLeituraComFalha(
      this.store,
      'idInvalido',
      'O endereço não aponta para um identificador de processo válido.',
    );
    return false;
  }

  /** Evita atribuir ao novo processo dados que o detalhe não traz. */
  private prepararEditorParaLeitura(): void {
    this.limparEditor();
    this.store.falhaDeLeitura.set(null);
    this.store.hidratando.set(true);
  }

  private async lerProcesso(id: string, superada: () => boolean): Promise<void> {
    const detalhe = await firstValueFrom(this.api.obter(id));
    if (superada()) return;
    if (!isApiOk(detalhe)) {
      encerrarLeituraComFalha(
        this.store,
        motivoDaFalhaDeLeitura(detalhe.problem.status),
        this.problemI18n.resolve(detalhe.problem).title,
      );
      return;
    }
    await this.restaurarProcesso(id, detalhe.data, superada);
    if (!superada()) this.store.hidratando.set(false);
  }

  /** Põe o detalhe no editor e restaura o que ele não traz: o edital e os passos concluídos. */
  private async restaurarProcesso(
    id: string,
    detalhe: ProcessoSeletivoDto,
    superada: () => boolean,
  ): Promise<void> {
    this.store.hidratar(detalhe);
    await this.restaurarDocumentoEdital(id, superada);
    if (superada()) return;
    await this.derivarPassosConcluidos(detalhe, superada);
  }

  /** Invalida a leitura em andamento e limpa o editor: o operador voltou ao cadastro novo. */
  abandonar(): void {
    this.leituraEmCurso += 1;
    this.limparEditor();
  }

  /**
   * Limpa o editor por inteiro. O store guarda o que está em tela; o cadastro guarda o comando
   * retido e as chaves de idempotência da criação em andamento. Os dois descrevem o mesmo processo
   * e são esquecidos juntos: deixar as chaves para trás faria o próximo envio repetir o cadastro
   * anterior.
   */
  private limparEditor(): void {
    this.store.reset();
    this.cadastro.descartarCadastroEmAndamento();
    this.catalogosDeClassificacao.esquecerPesosAreaEnem();

    // A rota reusa a página, então o resumo aberto sobreviveria à troca: confirmá-lo resolveria o
    // passo pelo estado novo enquanto exibe os dados do editor anterior. O efeito que o zera ao
    // trocar de passo só roda na detecção de mudanças, depois da leitura que já saiu.
    this.conducao.confirmacaoPendente.set(null);
  }

  /**
   * O stepper de um processo retomado mostra o que o servidor tem gravado e conforme, não a
   * navegação desta sessão, que recomeça vazia a cada abertura. Sem o checklist não há como
   * afirmar a conformidade, então nenhum passo é dado por concluído, em vez de um verde que a
   * Revisão contradiria.
   */
  private async derivarPassosConcluidos(
    detalhe: ProcessoSeletivoDto,
    superada: () => boolean,
  ): Promise<void> {
    const checklist = await firstValueFrom(this.publicacaoApi.obterConformidade(detalhe.id));
    if (superada() || !isApiOk(checklist)) return;
    this.store.syncCompleted(passosConcluidosDe(detalhe, checklist.data.itens));
  }

  /**
   * Um único documento confirmado restaura o vínculo sozinho; havendo mais de um, a escolha é do
   * administrador, porque presumir o mais recente trocaria o edital do certame em silêncio.
   *
   * Falha aqui não bloqueia o editor: o aviso diz que o anexo existente não pôde ser verificado,
   * para o operador não concluir que não há nenhum.
   */
  private async restaurarDocumentoEdital(
    processoSeletivoId: string,
    superada: () => boolean,
  ): Promise<void> {
    if (!this.conducao.podePublicar()) return;
    const resultado = await this.listarDocumentosDoEdital(processoSeletivoId);
    if (superada()) return;
    if (!isApiOk(resultado)) {
      this.store.avisoDocumentos.set(
        `${this.problemI18n.resolve(resultado.problem).title} Confira antes de enviar outro.`,
      );
      return;
    }
    this.aplicarDocumentosDoEdital(resultado.data);
  }

  private listarDocumentosDoEdital(processoSeletivoId: string) {
    return firstValueFrom(
      this.documentosApi.listarDocumentosAPublicar(
        processoSeletivoId,
        FinalidadeDoDocumentoCodigo.DOCUMENTO_DO_EDITAL,
      ),
    );
  }

  private aplicarDocumentosDoEdital(documentos: Parameters<typeof classificarDocumentos>[0]): void {
    this.store.avisoDocumentos.set(null);
    const { vinculo, escolha } = classificarDocumentos(documentos);
    if (vinculo !== null) {
      this.store.projetarSecao('identificacao', { uploads: [vinculo] });
    }
    this.store.documentosParaEscolha.set(escolha);
  }
}
