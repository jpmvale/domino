import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { LIMITS, type ChatMessage, type PublicPlayer } from '@domino/protocol';
import { Avatar } from './Avatar';
import { IconeChat, IconeEnviar, IconeMudo, IconeOlho } from './Icones';

/** Mensagens seguidas da mesma pessoa: o nome e o avatar aparecem uma vez só. */
interface Grupo {
  playerId: string;
  nickname: string;
  spectator: boolean;
  mensagens: ChatMessage[];
}

function agrupar(mensagens: ChatMessage[]): Grupo[] {
  const grupos: Grupo[] = [];
  for (const m of mensagens) {
    const ultimo = grupos.at(-1);
    // Quem levantou para assistir no meio da conversa abre grupo novo: a
    // marca de "assistindo" vale para as mensagens debaixo dela.
    if (ultimo && ultimo.playerId === m.playerId && ultimo.spectator === m.spectator) ultimo.mensagens.push(m);
    else grupos.push({ playerId: m.playerId, nickname: m.nickname, spectator: m.spectator, mensagens: [m] });
  }
  return grupos;
}

/**
 * O chat da sala. No lobby e na mesa, com o histórico que a sala guarda.
 * Quem assiste aparece marcado: na mesa, palpite de quem está de fora é outra
 * coisa.
 *
 * A lista tem altura fixa (`altura`) ou, com `preencher`, toma o que sobrar do
 * contêiner — que então precisa ter altura definida ou ser flex em coluna
 * (o painel lateral da mesa, a `Gaveta` com `alta`).
 */
export function Chat({
  mensagens, jogadores, eu, aoEnviar, silenciado, altura = 260, preencher = false,
}: {
  mensagens: ChatMessage[];
  jogadores: PublicPlayer[];
  eu: string | null;
  aoEnviar: (texto: string) => void;
  silenciado: boolean;
  altura?: number;
  /** Ignora `altura` e ocupa a altura do contêiner. */
  preencher?: boolean;
}) {
  const [texto, setTexto] = useState('');
  const lista = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = lista.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [mensagens.length]);

  const enviar = () => {
    const t = texto.trim();
    if (!t) return;
    aoEnviar(t);
    setTexto('');
  };

  const grupos = agrupar(mensagens);

  return (
    <div className={`chat${preencher ? ' chat--preencher' : ''}`} style={{ '--chat-altura': `${altura}px` } as CSSProperties}>
      <div ref={lista} className="chat-lista" role="log" aria-live="polite" aria-label="Conversa da sala" tabIndex={0}>
        {grupos.length === 0 && (
          <div className="chat-vazio">
            <span className="emblema" aria-hidden><IconeChat tamanho={22} /></span>
            <strong>Ninguém falou nada ainda.</strong>
            <span>Mande um oi para a mesa.</span>
          </div>
        )}
        {grupos.map((g) => {
          const marca = g.spectator && (
            <span className="chat-marca"><IconeOlho tamanho={12} />assistindo</span>
          );
          const chave = g.mensagens[0]!.id;
          if (g.playerId === eu) {
            return (
              <div key={chave} className="chat-grupo chat-grupo--meu">
                <span className="sr-only">Você{g.spectator ? ' (assistindo)' : ''}:</span>
                {marca}
                {g.mensagens.map((m) => <p key={m.id} className="chat-balao">{m.text}</p>)}
              </div>
            );
          }
          // Quem já saiu da sala não tem mais avatar: fica a inicial, em âmbar.
          const avatar = jogadores.find((p) => p.id === g.playerId)?.avatar
            ?? { emoji: g.nickname.slice(0, 1).toUpperCase(), color: 'amber' };
          return (
            <div key={chave} className="chat-grupo">
              <Avatar avatar={avatar} tamanho={24} />
              <span className="chat-autor" style={{ color: `var(--avatar-${avatar.color})` }}>
                <span className="truncar">{g.nickname}</span>
                {marca}
              </span>
              {g.mensagens.map((m) => <p key={m.id} className="chat-balao">{m.text}</p>)}
            </div>
          );
        })}
      </div>
      <form className="chat-envio" onSubmit={(e) => { e.preventDefault(); enviar(); }}>
        <input
          value={texto}
          onChange={(e) => setTexto(e.target.value.slice(0, LIMITS.chatTextMax))}
          placeholder={silenciado ? 'O anfitrião silenciou você' : 'Mensagem'}
          disabled={silenciado}
          aria-label="Mensagem para a sala"
          maxLength={LIMITS.chatTextMax}
          enterKeyHint="send"
          autoComplete="off"
        />
        <button type="submit" className="botao-icone" disabled={silenciado || texto.trim().length === 0} aria-label="Enviar">
          {silenciado ? <IconeMudo /> : <IconeEnviar />}
        </button>
      </form>
    </div>
  );
}
