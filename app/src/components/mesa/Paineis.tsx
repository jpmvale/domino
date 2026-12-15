import type { CSSProperties } from 'react';
import type { PublicPlayer, RoomView } from '@domino/protocol';
import type { MatchView } from '@domino/rules';
import { Avatar } from '../Avatar';
import { IconeCoroa, IconeEstrela, IconeInfo, IconePausa, IconeRecarregar, IconeRelogio, IconeSair, IconeTrofeu } from '../Icones';
import { Pedra } from '../Pedra';
import { COR_EQUIPE, NOME_BATIDA, nomeDaEquipe, type Enviar } from './comum';

/**
 * Os painéis que sobem sobre o feltro: pausa, fim da mão e fim da partida.
 * Todos usam o mesmo véu (a mesa fica desfocada atrás, ainda reconhecível) e
 * o mesmo cartão centrado, que rola por dentro se o feltro for baixo.
 */

export function Pausa({ sala, eu, agora, enviar, porId }: {
  sala: RoomView; eu: string; agora: number; enviar: Enviar; porId: Map<string, PublicPlayer>;
}) {
  const pausa = sala.pause!;
  const nomes = pausa.absentPlayerIds.map((id) => porId.get(id)?.nickname ?? 'alguém').join(', ');
  const liberada = agora >= pausa.decisionUnlockedAt;
  const souHost = sala.hostId === eu;
  return (
    <div className="mesa-veu">
      <div className="painel painel--pausa" role="status">
        <span className="emblema emblema--alerta"><IconePausa tamanho={24} /></span>
        <div className="painel-titulo">
          <strong className="t-titulo">Partida pausada</strong>
          <p className="medio">Esperando {nomes} voltar.</p>
        </div>
        {!liberada ? (
          <span className="chip chip--alerta">
            <IconeRelogio tamanho={14} />
            Decisão liberada em {Math.ceil((pausa.decisionUnlockedAt - agora) / 1000)}s
          </span>
        ) : souHost ? (
          <div className="painel-acoes">
            <button className="botao--bloco" onClick={() => enviar('host:resolveAbsence', { action: 'BOT_ASSUME' })}>Um bot assume</button>
            <button className="perigo botao--bloco" onClick={() => enviar('host:resolveAbsence', { action: 'ENCERRAR' })}>Encerrar partida</button>
          </div>
        ) : (
          <p className="fraco">O anfitrião decide se um bot assume.</p>
        )}
        <p className="painel-nota">A partida acaba sozinha em {Math.max(0, Math.ceil((pausa.hardDeadline - agora) / 60_000))} min.</p>
      </div>
    </div>
  );
}

export function FimDaMao({ view, porId, eu, fracao }: {
  view: MatchView; porId: Map<string, PublicPlayer>; eu: string;
  /** Quanto falta para a próxima mão (1 = tudo). `null` sem prazo. */
  fracao: number | null;
}) {
  const r = view.resultado!;
  const nome = (id: string | null) => (id === null ? 'Ninguém' : id === eu ? 'Você' : porId.get(id)?.nickname ?? 'Alguém');
  const comEquipes = view.equipes.some((e) => e.length > 1);
  const titulo = r.tipo === 'BATIDA'
    ? `${nome(r.vencedorId)} bateu${r.batida ? ` (${NOME_BATIDA[r.batida]})` : ''}`
    : r.tipo === 'TRANCADA' ? 'Jogo trancado' : 'Fim de jogo';
  const pontuou = r.pontos > 0;
  const emDupla = r.equipeVencedora !== null && view.equipes[r.equipeVencedora]!.length > 1;
  const vencedores = r.equipeVencedora !== null ? view.equipes[r.equipeVencedora] ?? [] : [];
  return (
    <div className="mesa-veu">
      <div className="painel painel--mao" role="status">
        <div className="painel-titulo">
          <strong className="t-subtitulo">{titulo}</strong>
          {pontuou ? (
            <p className="painel-pontos">
              <IconeEstrela tamanho={18} />
              <strong className="num">+{r.pontos}</strong>
              <span>{r.pontos === 1 ? 'ponto' : 'pontos'} para {emDupla ? 'a dupla de ' : ''}{nome(r.vencedorId)}</span>
            </p>
          ) : (
            <p className="painel-sem-pontos">
              <IconeInfo tamanho={16} />
              {view.options.modo === 'MULTIPLO_DE_5' ? 'No múltiplo de 5, a mão só recomeça.' : 'Empate: ninguém pontua.'}
            </p>
          )}
        </div>

        <ul className="sobras">
          {view.playerOrder.map((id) => {
            const jogador = porId.get(id);
            const pedras = r.maos[id] ?? [];
            const equipe = view.equipes.findIndex((e) => e.includes(id));
            return (
              <li
                key={id}
                className={`sobra${vencedores.includes(id) ? ' sobra--vencedor' : ''}`}
                style={comEquipes ? ({ '--equipe': COR_EQUIPE[equipe] } as CSSProperties) : undefined}
              >
                {jogador ? <Avatar avatar={jogador.avatar} tamanho={24} /> : <span className="assento-vago" aria-hidden />}
                <span className="sobra-nome">
                  <span className="truncar">{nome(id)}</span>
                  {id === r.vencedorId && <IconeCoroa tamanho={14} titulo="venceu a mão" />}
                </span>
                <span className="sobra-soma num" aria-label={`soma ${r.somas[id] ?? 0}`}>{r.somas[id] ?? 0}</span>
                {pedras.length > 0 && (
                  <span className="sobra-pedras">
                    {pedras.map((t) => <Pedra key={t} tileId={t} largura={13} deitada sombra={false} />)}
                  </span>
                )}
              </li>
            );
          })}
        </ul>

        <div className="painel-proxima">
          <span>A próxima mão já vem.</span>
          {fracao !== null && (
            <span className="barra-tempo" aria-hidden><span style={{ width: `${fracao * 100}%` }} /></span>
          )}
        </div>
      </div>
    </div>
  );
}

export function FimDaPartida({ sala, m, eu, porId, souHost, enviar, aoSair }: {
  sala: RoomView; m: MatchView; eu: string; porId: Map<string, PublicPlayer>; souHost: boolean; enviar: Enviar; aoSair: () => void;
}) {
  const venci = m.vencedores?.includes(eu) ?? false;
  const vencedores = m.vencedores ?? [];
  const nomes = vencedores.map((id) => (id === eu ? 'Você' : porId.get(id)?.nickname ?? 'Alguém'));
  const ordem = m.equipes.map((e, i) => ({ e, i, p: m.placar[i]! })).sort((a, b) => b.p - a.p);
  const comEquipes = m.equipes.some((e) => e.length > 1);
  const porMeta = m.endReason === 'META';
  return (
    <div className="mesa-veu mesa-veu--forte">
      <section className={`painel painel--final${porMeta && venci ? ' painel--vitoria' : ''}`}>
        <div className="final-topo">
          <span className={`emblema ${porMeta ? 'emblema--alerta' : ''} final-trofeu`}>
            {porMeta ? <IconeTrofeu tamanho={28} /> : <IconeInfo tamanho={26} />}
          </span>
          {porMeta && vencedores.length > 0 && (
            <span className="final-vencedores" aria-hidden>
              {vencedores.map((id) => porId.get(id) && <Avatar key={id} avatar={porId.get(id)!.avatar} tamanho={40} />)}
            </span>
          )}
        </div>
        <div className="painel-titulo">
          <strong className="t-titulo">
            {porMeta
              ? venci ? 'Vitória!' : `${nomes.join(' e ')} ${nomes.length > 1 ? 'venceram' : 'venceu'}`
              : m.endReason === 'ENCERRADA_POR_AUSENCIA' ? 'Partida encerrada por ausência' : 'Partida encerrada'}
          </strong>
          {porMeta && <p className="fraco">{venci ? (nomes.length > 1 ? `${nomes.join(' e ')} fecharam a partida.` : 'Você fechou a partida.') : 'Fica para a revanche.'}</p>}
        </div>

        <ol className="final-placar">
          {ordem.map(({ e, i, p }, pos) => (
            <li
              key={i}
              className={`final-linha${pos === 0 && porMeta ? ' final-linha--primeiro' : ''}`}
              style={comEquipes ? ({ '--equipe': COR_EQUIPE[i] } as CSSProperties) : undefined}
            >
              <span className="final-posicao num">{pos + 1}º</span>
              <span className="final-avatares" aria-hidden>
                {e.map((id) => porId.get(id) && <Avatar key={id} avatar={porId.get(id)!.avatar} tamanho={24} />)}
              </span>
              <span className="final-nome truncar">{nomeDaEquipe(e, porId, eu)}</span>
              <strong className="final-pontos num">{p}</strong>
            </li>
          ))}
        </ol>

        <div className="painel-acoes">
          {souHost ? (
            <>
              <button className="botao--grande botao--bloco" onClick={() => enviar('host:rematch')}>
                <IconeRecarregar tamanho={18} />
                Revanche
              </button>
              <button className="tonal botao--bloco" onClick={() => enviar('host:toLobby')}>Arrumar a mesa</button>
            </>
          ) : (
            <p className="final-espera">
              <span className="girando girando--pequeno" aria-hidden />
              Esperando {porId.get(sala.hostId ?? '')?.nickname ?? 'o anfitrião'} decidir a revanche.
            </p>
          )}
          <button className="sutil botao--bloco" onClick={aoSair}>
            <IconeSair tamanho={18} />
            Sair
          </button>
        </div>
      </section>
    </div>
  );
}
