import { useId, useState, type CSSProperties } from 'react';
import {
  AVATAR_COLORS,
  AVATAR_EMOJIS,
  NICKNAME_MAX,
  NICKNAME_MIN,
  ROOM_CODE_LENGTH,
  type Avatar as AvatarProto,
} from '@domino/protocol';
import { Avatar } from '../components/Avatar';
import { IconeAlerta, IconeCheck, IconeEditar, IconeMais, IconePessoas, IconeRegras } from '../components/Icones';
import { CostasDaPedra, Pedra } from '../components/Pedra';
import type { Identidade } from '../net/sessao';

/**
 * A partida que enfeita o herói: uma fileira de pedras que casam de verdade
 * (ponta com ponta, carroça atravessada), em meia-pedra como unidade. A
 * segunda fileira (`extra`) dobra a esquina e volta — só aparece onde há
 * altura sobrando; o tamanho vem do CSS (`--u`), não daqui.
 */
const PARTIDA: { id: string; x: number; y: number; deitada?: true; extra?: true }[] = [
  { id: '2-6', x: 0, y: 0.5, deitada: true },
  { id: '6-6', x: 2, y: 0 },
  { id: '6-4', x: 3, y: 0.5, deitada: true },
  { id: '4-1', x: 5, y: 0.5, deitada: true },
  { id: '1-1', x: 7, y: 0 },
  { id: '1-5', x: 8, y: 0.5, deitada: true },
  { id: '5-5', x: 10, y: 0 },
  { id: '5-3', x: 11, y: 0.5, deitada: true },
  { id: '3-2', x: 12, y: 1.5, extra: true },
  { id: '0-2', x: 10, y: 2.5, deitada: true, extra: true },
  { id: '0-0', x: 9, y: 2, extra: true },
  { id: '4-0', x: 7, y: 2.5, deitada: true, extra: true },
  { id: '3-4', x: 5, y: 2.5, deitada: true, extra: true },
  { id: '3-3', x: 4, y: 2, extra: true },
];

/** As pedras de costas do monte: posição (em meia-pedra) e um giro de desleixo. */
const MONTE = [
  { x: 0.1, y: 0.45, giro: -13 },
  { x: 1.3, y: 0.1, giro: 5 },
  { x: 2.55, y: 0.5, giro: 19 },
];

/**
 * A porta de entrada: quem você é e para que mesa vai. Uma tela só — entre o
 * link e a mesa, o mínimo de toques.
 */
export function Home({
  codigoDoConvite, identidade, ocupado, aoCriar, aoEntrar, aoAbrirRegras,
}: {
  codigoDoConvite: string | null;
  identidade: Identidade | null;
  ocupado: boolean;
  aoCriar: (i: Identidade) => void;
  aoEntrar: (codigo: string, i: Identidade) => void;
  aoAbrirRegras: () => void;
}) {
  const [nickname, setNickname] = useState(identidade?.nickname ?? '');
  const [avatar, setAvatar] = useState<AvatarProto>(
    (identidade?.avatar as AvatarProto | undefined) ?? {
      emoji: AVATAR_EMOJIS[Math.floor(Math.random() * 8)]!,
      color: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)]!,
    },
  );
  const [codigo, setCodigo] = useState(codigoDoConvite ?? '');
  const [escolhendo, setEscolhendo] = useState(false);
  // Qual botão foi tocado: é nele que o "carregando" aparece enquanto `ocupado`.
  const [acao, setAcao] = useState<'criar' | 'entrar' | null>(null);
  const idDica = useId();
  const idSeletor = useId();

  const apelidoOk = nickname.trim().length >= NICKNAME_MIN && nickname.trim().length <= NICKNAME_MAX;
  const apelidoRuim = !apelidoOk && nickname.length > 0;
  const codigoOk = codigo.length === ROOM_CODE_LENGTH;
  const eu: Identidade = { nickname: nickname.trim(), avatar };

  const criar = () => {
    if (!apelidoOk || ocupado) return;
    setAcao('criar');
    aoCriar(eu);
  };
  const entrar = (c: string) => {
    if (!apelidoOk || ocupado || c.length !== ROOM_CODE_LENGTH) return;
    setAcao('entrar');
    aoEntrar(c, eu);
  };
  const girando = (qual: 'criar' | 'entrar') => ocupado && (acao ?? (codigoDoConvite ? 'entrar' : 'criar')) === qual;

  return (
    <div className="home">
      <header className="home-heroi">
        <div className="home-pedras" aria-hidden>
          {PARTIDA.map((p) => (
            <span
              key={p.id}
              className={p.extra ? 'home-pedra home-pedra--extra' : 'home-pedra'}
              data-deitada={p.deitada}
              style={{ '--x': p.x, '--y': p.y } as CSSProperties}
            >
              <Pedra tileId={p.id} largura={40} deitada={p.deitada ?? false} />
            </span>
          ))}
        </div>
        {/* O monte: pedras de costas num canto, como em toda mesa. Só entra
            onde o feltro é grande o bastante para não disputar com a marca. */}
        <div className="home-monte" aria-hidden>
          {MONTE.map((m, i) => (
            <span key={i} className="home-pedra" style={{ '--x': m.x, '--y': m.y, '--giro': `${m.giro}deg` } as CSSProperties}>
              <CostasDaPedra largura={40} />
            </span>
          ))}
        </div>
        <div className="home-marca">
          <h1>Dominó</h1>
          <p>Batida ou múltiplo de 5 · 2 a 4 pessoas</p>
        </div>
      </header>

      <main className="home-entrada">
        {codigoDoConvite && (
          <div className="home-chamado">
            <span className="emblema emblema--acento" aria-hidden><IconePessoas /></span>
            <p>
              Você foi chamado para a mesa <strong>{codigoDoConvite}</strong>.
            </p>
          </div>
        )}

        <section className="home-identidade">
          <span className="rotulo">quem é você na mesa</span>
          <div className="home-quem">
            <button
              className="home-avatar"
              onClick={() => setEscolhendo((v) => !v)}
              aria-label="Trocar avatar"
              aria-expanded={escolhendo}
              aria-controls={idSeletor}
            >
              <Avatar avatar={avatar} tamanho={56} />
              <span className="home-avatar-lapis" aria-hidden>
                {escolhendo ? <IconeCheck tamanho={14} traco={2.5} /> : <IconeEditar tamanho={13} traco={2} />}
              </span>
            </button>
            <input
              className="home-apelido"
              value={nickname}
              onChange={(e) => setNickname(e.target.value.slice(0, NICKNAME_MAX))}
              onKeyDown={(e) => { if (e.key === 'Enter' && codigoDoConvite) entrar(codigoDoConvite); }}
              placeholder="Seu apelido"
              aria-label="Seu apelido"
              aria-invalid={apelidoRuim || undefined}
              aria-describedby={idDica}
              autoComplete="nickname"
              enterKeyHint={codigoDoConvite ? 'go' : 'done'}
              maxLength={NICKNAME_MAX}
            />
          </div>
          {/* Uma linha sempre presente: o porquê do botão apagado, o erro ou a
              dica — sem o cartão mudar de altura a cada letra. */}
          <p className="home-dica" id={idDica} data-tom={apelidoRuim ? 'alerta' : undefined} aria-live="polite">
            {apelidoRuim ? (
              <><IconeAlerta tamanho={15} />O apelido precisa ter de {NICKNAME_MIN} a {NICKNAME_MAX} letras.</>
            ) : escolhendo ? (
              'Escolha o bicho e a cor. Toque no avatar de novo para fechar.'
            ) : apelidoOk ? (
              'Toque no avatar para trocar o bicho e a cor.'
            ) : (
              'Escolha um apelido para sentar à mesa.'
            )}
          </p>

          {escolhendo && (
            <div className="home-seletor" id={idSeletor}>
              <div className="home-emojis" role="group" aria-label="Bicho do avatar">
                {AVATAR_EMOJIS.map((e) => (
                  <button
                    key={e}
                    aria-pressed={avatar.emoji === e}
                    onClick={() => setAvatar({ ...avatar, emoji: e })}
                  >
                    {e}
                  </button>
                ))}
              </div>
              <div className="home-cores" role="group" aria-label="Cor do avatar">
                {AVATAR_COLORS.map((c) => (
                  <button
                    key={c}
                    aria-label={`cor ${c}`}
                    aria-pressed={avatar.color === c}
                    onClick={() => setAvatar({ ...avatar, color: c })}
                    style={{ '--cor': `var(--avatar-${c})` } as CSSProperties}
                  >
                    {avatar.color === c && <IconeCheck tamanho={18} traco={2.75} />}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {codigoDoConvite ? (
          <div className="home-acoes">
            <button
              className="botao--grande"
              disabled={!apelidoOk || ocupado}
              aria-busy={girando('entrar') || undefined}
              onClick={() => entrar(codigoDoConvite)}
            >
              Entrar na mesa
            </button>
            <button
              className="fantasma"
              disabled={!apelidoOk || ocupado}
              aria-busy={girando('criar') || undefined}
              onClick={criar}
            >
              Criar outra sala
            </button>
          </div>
        ) : (
          <div className="home-acoes">
            <button
              className="botao--grande"
              disabled={!apelidoOk || ocupado}
              aria-busy={girando('criar') || undefined}
              onClick={criar}
            >
              <IconeMais tamanho={18} traco={2.25} />Criar sala
            </button>
            <span className="divisor">ou entre com o código</span>
            <div className="home-codigo">
              <input
                className="campo--codigo"
                value={codigo}
                onChange={(e) => setCodigo(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, ROOM_CODE_LENGTH))}
                onKeyDown={(e) => { if (e.key === 'Enter') entrar(codigo); }}
                placeholder="ABCDE"
                aria-label="Código da sala"
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                enterKeyHint="go"
              />
              <button
                className={codigoOk ? 'tonal' : 'fantasma'}
                disabled={!apelidoOk || !codigoOk || ocupado}
                aria-busy={girando('entrar') || undefined}
                onClick={() => entrar(codigo)}
              >
                Entrar
              </button>
            </div>
          </div>
        )}

        <footer className="home-pe">
          <button className="sutil" onClick={aoAbrirRegras}>
            <IconeRegras tamanho={18} />Como se joga
          </button>
          <p>Sem conta, sem instalar nada.</p>
        </footer>
      </main>
    </div>
  );
}
