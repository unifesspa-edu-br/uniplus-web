import type {
  ParticipanteDaSessaoDto,
  PresencaNaSessaoRequest,
} from '@uniplus/shared-data/selecao';

export interface EscolhaDaPresenca {
  readonly participacaoId: string;
  readonly situacao: 'PRESENTE' | 'FALTA' | null;
  readonly motivoId: string | null;
}

export function escolhasIniciais(
  participantes: readonly ParticipanteDaSessaoDto[],
): EscolhaDaPresenca[] {
  return participantes.map(({ participacaoId, presenca }) => ({
    participacaoId,
    situacao: presenca?.situacao.codigo ?? null,
    motivoId: presenca?.motivo?.id ?? null,
  }));
}

function escolhaMudou(escolha: EscolhaDaPresenca, participante?: ParticipanteDaSessaoDto): boolean {
  const anterior = participante?.presenca;
  const motivoId = escolha.situacao === 'FALTA' ? escolha.motivoId : null;
  return (
    !anterior ||
    anterior.situacao.codigo !== escolha.situacao ||
    (anterior.motivo?.id ?? null) !== motivoId
  );
}

function registroDaEscolha(
  escolha: EscolhaDaPresenca,
  participantes: readonly ParticipanteDaSessaoDto[],
): PresencaNaSessaoRequest[] {
  const anterior = participantes.find(
    ({ participacaoId }) => participacaoId === escolha.participacaoId,
  );
  if (!escolha.situacao || !escolhaMudou(escolha, anterior)) return [];
  const situacao = escolha.situacao as PresencaNaSessaoRequest['situacao'];
  const motivoId = escolha.situacao === 'FALTA' ? escolha.motivoId : null;
  return [{ participacaoId: escolha.participacaoId, situacao, ...(motivoId ? { motivoId } : {}) }];
}

export function registrosDoPedido(
  escolhas: readonly EscolhaDaPresenca[],
  participantes: readonly ParticipanteDaSessaoDto[],
): PresencaNaSessaoRequest[] {
  return escolhas.flatMap((escolha) => registroDaEscolha(escolha, participantes));
}

export function exigeJustificativa(
  registros: readonly PresencaNaSessaoRequest[],
  participantes: readonly ParticipanteDaSessaoDto[],
): boolean {
  return registros.some(({ participacaoId }) =>
    participantes.some(
      (participante) => participante.participacaoId === participacaoId && !!participante.presenca,
    ),
  );
}

export function quantidadeDeFaltas(registros: readonly PresencaNaSessaoRequest[]): number {
  return registros.filter(({ situacao }) => situacao === 'FALTA').length;
}

export function pendenciasDaPresenca(
  registros: readonly PresencaNaSessaoRequest[],
  justificativaExigida: boolean,
  justificativa: string,
): { faltaSemMotivo: boolean; nadaAEnviar: boolean; justificativaVazia: boolean } {
  return {
    faltaSemMotivo: registros.some(({ situacao, motivoId }) => situacao === 'FALTA' && !motivoId),
    nadaAEnviar: registros.length === 0,
    justificativaVazia: justificativaExigida && !justificativa.trim(),
  };
}
