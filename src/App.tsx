import { useMemo, useRef, useState } from "react";
import { useGame } from "./game/useGame";
import {
  ACHIEVEMENTS,
  BUILDINGS,
  UPGRADES,
  cityNameFor,
  levelXpNeed,
} from "./game/data";
import { fmt, fmtDuration, money as fmtMoney } from "./game/format";
import { sfx } from "./game/audio";
import {
  BuildingIcon,
  IconBolt,
  IconChevron,
  IconClock,
  IconClose,
  IconCoin,
  IconGear,
  IconPeople,
  IconRestart,
  IconSound,
  IconTap,
  IconTrophy,
} from "./components/icons";

type Tab = "predios" | "melhorias" | "cidade";
type BuyMode = 1 | 10 | -1;

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const g = useGame(canvasRef);

  const onCanvasTap = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (g.screen !== "game") return;
    g.tapCity(e.clientX, e.clientY);
  };

  return (
    <div className="fixed inset-0 overflow-hidden bg-night-900 font-body" onContextMenu={(e) => e.preventDefault()}>
      <canvas ref={canvasRef} className="fixed inset-0 touch-none" onPointerDown={onCanvasTap} />
      {g.screen === "title" ? <TitleScreen g={g} /> : <GameUI g={g} />}
    </div>
  );
}

type G = ReturnType<typeof useGame>;

// ── Tela inicial ─────────────────────────────────────────────────────────
function TitleScreen({ g }: { g: G }) {
  const [guide, setGuide] = useState(false);
  const skyline = useMemo(() => {
    const boxes: { x: number; w: number; h: number; c: string }[] = [];
    const colors = ["#1b2f66", "#27408a", "#122048"];
    for (let i = 0; i < 14; i++) {
      const w = 26 + ((i * 37) % 30);
      boxes.push({
        x: i * 30 - 8,
        w,
        h: 46 + ((i * 53) % 88),
        c: colors[i % 3],
      });
    }
    return boxes;
  }, []);

  return (
    <div className="fixed inset-0 z-40 flex flex-col items-center overflow-hidden">
      {/* céu do título */}
      <div
        className="absolute inset-0"
        style={{ background: "linear-gradient(180deg,#070d24 0%,#1b2f66 42%,#7a3b6e 66%,#ff7b4f 82%,#ffc46b 100%)" }}
      />
      <div className="absolute left-[16%] top-[13%] h-16 w-16 rounded-full bg-sun-300 shadow-[0_0_70px_28px_rgba(255,210,63,0.55)]" />
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="absolute rounded-full bg-white/25 animate-float-y"
          style={{
            width: 90 + i * 30,
            height: 22 + i * 4,
            left: `${12 + i * 30}%`,
            top: `${9 + i * 7}%`,
            animationDelay: `${i * 0.7}s`,
            filter: "blur(2px)",
          }}
        />
      ))}
      {/* skyline */}
      <svg viewBox="0 0 400 160" preserveAspectRatio="xMidYMax slice" className="absolute bottom-0 h-[38%] w-full">
        {skyline.map((b, i) => (
          <g key={i}>
            <rect x={b.x} y={160 - b.h} width={b.w} height={b.h} fill={b.c} />
            {Array.from({ length: Math.floor(b.h / 16) }).map((_, r) => (
              <rect
                key={r}
                x={b.x + 5 + ((r * 7) % (b.w - 12))}
                y={160 - b.h + 7 + r * 15}
                width={4}
                height={5}
                fill={r % 2 ? "#ffd23f" : "#ffe08a"}
                opacity={0.85}
              />
            ))}
          </g>
        ))}
        <rect x="0" y="152" width="400" height="8" fill="#0b1533" />
      </svg>

      <div className="relative z-10 flex h-full w-full max-w-md flex-col items-center justify-between px-6 pb-10 safe-top">
        <button
          onClick={() => {
            sfx.unlock();
            g.toggleMute();
          }}
          className="btn-chunky absolute right-4 top-4 rounded-xl border-b-4 border-night-600 bg-night-800 p-2.5 text-sun-300"
          aria-label="Som"
        >
          <IconSound off={g.stRef.current.muted} className="h-6 w-6" />
        </button>

        {/* logo */}
        <div className="mt-[13vh] flex flex-col items-center animate-pop-in">
          <div className="flex items-end gap-2">
            <IconCoin className="h-10 w-10 animate-float-y" />
            <h1
              className="font-display text-[64px] leading-none tracking-wide text-sun-400"
              style={{ textShadow: "0 4px 0 #e04343, 0 8px 0 rgba(7,13,36,0.45)", transform: "rotate(-2deg)" }}
            >
              SOLICITY
            </h1>
            <span className="animate-float-y" style={{ animationDelay: "0.5s" }}>
              <IconCoin className="h-7 w-7" />
            </span>
          </div>
          <p className="mt-3 font-body text-[15px] font-bold tracking-[0.22em] text-white/90 uppercase">
            Construa · Toque · Prospere
          </p>
        </div>

        <div className="flex w-full flex-col items-center gap-3">
          {guide && (
            <div className="w-full rounded-xl border-2 border-night-line bg-night-900/92 p-4 text-left animate-pop-in">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-display text-lg text-sun-300">Como jogar</span>
                <button onClick={() => setGuide(false)} className="text-white/60">
                  <IconClose className="h-5 w-5" />
                </button>
              </div>
              <ul className="space-y-2.5 text-[13.5px] font-semibold text-white/90">
                <li className="flex items-center gap-3">
                  <span className="rounded-lg bg-night-700 p-1.5 text-sun-300"><IconTap className="h-5 w-5" /></span>
                  Toque na cidade para coletar impostos na hora.
                </li>
                <li className="flex items-center gap-3">
                  <span className="rounded-lg bg-night-700 p-1.5 text-grass-400"><IconBolt className="h-5 w-5" /></span>
                  Compre prédios: eles geram dinheiro sozinhos, até offline.
                </li>
                <li className="flex items-center gap-3">
                  <span className="rounded-lg bg-night-700 p-1.5 text-coral-400"><IconTrophy className="h-5 w-5" /></span>
                  Ative melhorias e conquistas para multiplicar a renda.
                </li>
              </ul>
            </div>
          )}
          <button
            onClick={() => {
              sfx.unlock();
              sfx.coin();
              g.start();
            }}
            className="btn-chunky w-full max-w-[320px] rounded-2xl border-b-[6px] border-sun-600 bg-sun-400 px-8 py-4 font-display text-2xl tracking-wider text-night-900 shadow-[0_10px_30px_rgba(255,180,3,0.35)]"
          >
            {g.hasSave ? "CONTINUAR" : "COMEÇAR"}
          </button>
          <button
            onClick={() => {
              sfx.unlock();
              setGuide((v) => !v);
            }}
            className="btn-chunky rounded-xl border-b-4 border-night-600 bg-night-800 px-6 py-2.5 font-display text-base tracking-wide text-sky-pop"
          >
            COMO JOGAR
          </button>
          <p className="mt-1 text-[11px] font-bold tracking-widest text-white/50">SOLICITY · IDLE CITY BUILDER · V1.0</p>
        </div>
      </div>
    </div>
  );
}

// ── Interface do jogo ────────────────────────────────────────────────────
function GameUI({ g }: { g: G }) {
  const [tab, setTab] = useState<Tab>("predios");
  const [expanded, setExpanded] = useState(true);
  const [buyMode, setBuyMode] = useState<BuyMode>(1);
  const [resetArm, setResetArm] = useState(false);

  const st = g.stRef.current;
  const ips = g.incomePerSec();
  const pop = g.population();
  const need = levelXpNeed(st.level);
  const xpPct = Math.min(100, (st.xp / need) * 100);
  const sheetH = expanded ? "min(46vh, 430px)" : "86px";

  return (
    <>
      {/* HUD superior */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-30 safe-top">
        <div className="mx-auto flex max-w-md flex-col gap-1.5 px-3">
          <div className="flex items-stretch gap-2">
            <div
              key={st.toques}
              className="bump flex flex-1 items-center gap-2.5 rounded-xl border-2 border-night-line border-b-4 border-b-[#0a122c] bg-night-900/92 px-3 py-1.5"
            >
              <IconCoin className="h-9 w-9 shrink-0" />
              <div className="min-w-0">
                <div className="truncate font-display text-[26px] leading-7 text-sun-300">{fmtMoney(st.money)}</div>
                <div className="flex items-center gap-1 text-[11.5px] font-extrabold text-grass-400">
                  <IconBolt className="h-3 w-3" /> +{fmtMoney(ips)}/s
                </div>
              </div>
            </div>
            <button
              onClick={() => g.setSettings(true)}
              className="btn-chunky pointer-events-auto rounded-xl border-2 border-night-line border-b-4 border-b-[#0a122c] bg-night-900/92 px-3 text-white/85"
              aria-label="Configurações"
            >
              <IconGear className="h-7 w-7" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-lg border border-night-line bg-night-900/92 px-2.5 py-1">
              <span className="font-display text-[15px] leading-5 text-coral-400">Nv {st.level}</span>
              <span className="max-w-[92px] truncate text-[10.5px] font-extrabold tracking-wide text-white/60 uppercase">
                {cityNameFor(st.level)}
              </span>
            </div>
            <div className="h-[13px] flex-1 overflow-hidden rounded-full border border-night-line bg-night-900/92">
              <div
                className="h-full rounded-full bg-gradient-to-r from-coral-500 to-sun-400 transition-[width] duration-300"
                style={{ width: `${xpPct}%` }}
              />
            </div>
            <div className="flex items-center gap-1 rounded-lg border border-night-line bg-night-900/92 px-2.5 py-1 text-sky-pop">
              <IconPeople className="h-4 w-4" />
              <span className="text-[12px] font-extrabold">{fmt(pop)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* flash de nível */}
      {st.level > 1 && (
        <div
          key={st.level}
          className="pointer-events-none fixed inset-0 z-20 animate-flash"
          style={{ background: "radial-gradient(circle at 50% 45%, rgba(255,210,63,0.5), rgba(255,210,63,0) 65%)" }}
        />
      )}

      {/* indicador de combo */}
      {st.combo > 0 && (
        <div
          className="pointer-events-none fixed inset-x-0 z-30 flex justify-center transition-all duration-300 animate-pop-in"
          style={{ bottom: `calc(${sheetH} + 12px)` }}
        >
          <div className="flex items-center gap-2 rounded-full border-2 border-sun-500 bg-night-900/95 px-4 py-1.5">
            <IconTap className="h-4 w-4 text-sun-400" />
            <span className="font-display text-[15px] text-sun-300">COMBO ×{g.comboMult().toFixed(2)}</span>
            <div className="h-1.5 w-16 overflow-hidden rounded-full bg-night-700">
              <div className="h-full rounded-full bg-sun-400" style={{ width: `${(st.combo / 20) * 100}%` }} />
            </div>
          </div>
        </div>
      )}

      {/* dica inicial */}
      {st.toques < 5 && (
        <div
          className="pointer-events-none fixed inset-x-0 z-20 flex justify-center transition-all duration-300"
          style={{ bottom: `calc(${sheetH} + 52px)` }}
        >
          <div className="animate-pulse-soft rounded-full bg-night-900/85 px-4 py-1.5 text-[12.5px] font-extrabold text-white/90">
            Toque no céu da cidade para coletar impostos
          </div>
        </div>
      )}

      {/* toasts */}
      <div className="pointer-events-none fixed inset-x-0 top-[104px] z-40 flex flex-col items-center gap-1.5 px-4">
        {g.toasts.map((t) => (
          <div
            key={t.id}
            className={`animate-toast-in flex items-center gap-2.5 rounded-xl border-2 px-4 py-2 shadow-lg ${
              t.kind === "level"
                ? "border-sun-500 bg-night-800 text-sun-300"
                : t.kind === "achieve"
                  ? "border-grass-500 bg-night-800 text-grass-400"
                  : t.kind === "buy"
                    ? "border-sky-pop bg-night-800 text-sky-pop"
                    : "border-night-line bg-night-800 text-white"
            }`}
          >
            {t.kind === "achieve" ? (
              <IconTrophy className="h-5 w-5" />
            ) : t.kind === "level" ? (
              <IconBolt className="h-5 w-5" />
            ) : (
              <IconCoin className="h-5 w-5" />
            )}
            <div>
              <div className="font-display text-[14.5px] leading-4">{t.title}</div>
              <div className="text-[11px] font-bold text-white/70">{t.sub}</div>
            </div>
          </div>
        ))}
      </div>

      {/* painel inferior */}
      <div
        className="fixed inset-x-0 bottom-0 z-30 mx-auto flex max-w-md flex-col rounded-t-2xl border-t-2 border-night-line bg-night-900/96 shadow-[0_-10px_40px_rgba(0,0,0,0.45)] backdrop-blur-sm animate-sheet-up transition-[height] duration-300 ease-out"
        style={{ height: sheetH }}
      >
        <button
          onClick={() => setExpanded((v) => !v)}
          className="flex w-full flex-col items-center pt-2 pb-0.5"
          aria-label="Expandir painel"
        >
          <span className="mb-1 h-1.5 w-12 rounded-full bg-night-600" />
          <IconChevron up={!expanded} className="h-4 w-4 text-white/50" />
        </button>

        {/* abas */}
        <div className="flex gap-1.5 px-3 pb-2">
          {(
            [
              ["predios", "Prédios"],
              ["melhorias", "Melhorias"],
              ["cidade", "Cidade"],
            ] as [Tab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => {
                setTab(id);
                setExpanded(true);
              }}
              className={`flex-1 rounded-lg py-2 font-display text-[15px] tracking-wide transition-colors ${
                tab === id ? "bg-night-700 text-sun-300 shadow-inner" : "text-white/55"
              }`}
            >
              {label}
              {id === "melhorias" && UPGRADES.some((u) => !st.upgrades.includes(u.id) && st.money >= u.custo) && (
                <span className="ml-1.5 inline-block h-2 w-2 rounded-full bg-grass-400 align-middle" />
              )}
            </button>
          ))}
        </div>

        {expanded && (
          <div className="no-scrollbar flex-1 overflow-y-auto px-3 safe-bottom">
            {tab === "predios" && (
              <>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[11px] font-extrabold tracking-widest text-white/45 uppercase">Comprar</span>
                  <div className="flex gap-1">
                    {([1, 10, -1] as BuyMode[]).map((m) => (
                      <button
                        key={m}
                        onClick={() => setBuyMode(m)}
                        className={`rounded-md px-2.5 py-1 font-display text-[12.5px] ${
                          buyMode === m ? "bg-sun-400 text-night-900" : "bg-night-700 text-white/60"
                        }`}
                      >
                        {m === -1 ? "MÁX" : `×${m}`}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-2 pb-4">
                  {BUILDINGS.map((def, i) => (
                    <BuildingRow key={def.id} idx={i} g={g} buyMode={buyMode} />
                  ))}
                </div>
              </>
            )}

            {tab === "melhorias" && (
              <div className="space-y-2 pb-4">
                <p className="mb-1 text-[11px] font-extrabold tracking-widest text-white/45 uppercase">
                  Bônus permanentes da cidade
                </p>
                {UPGRADES.map((u) => {
                  const owned = st.upgrades.includes(u.id);
                  const afford = st.money >= u.custo;
                  return (
                    <div
                      key={u.id}
                      className={`flex items-center gap-3 rounded-xl border-2 p-2.5 ${
                        owned ? "border-grass-600 bg-night-800/60" : "border-night-line bg-night-800"
                      }`}
                    >
                      <span
                        className={`rounded-lg p-2 ${owned ? "bg-grass-600/25 text-grass-400" : "bg-night-700 text-sun-300"}`}
                      >
                        {u.tipo === "renda" ? <IconBolt className="h-5 w-5" /> : <IconTap className="h-5 w-5" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-display text-[14.5px] text-white">{u.nome}</div>
                        <div className="text-[11.5px] font-bold text-white/60">{u.desc}</div>
                      </div>
                      {owned ? (
                        <span className="font-display text-[13px] text-grass-400">ATIVO</span>
                      ) : (
                        <button
                          onClick={() => g.buyUpgrade(u.id)}
                          className={`btn-chunky shrink-0 rounded-lg border-b-4 px-3 py-1.5 font-display text-[13.5px] ${
                            afford
                              ? "border-sun-600 bg-sun-400 text-night-900"
                              : "border-[#0a122c] bg-night-700 text-white/40"
                          }`}
                        >
                          {fmtMoney(u.custo)}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {tab === "cidade" && (
              <div className="space-y-3 pb-4">
                <div className="grid grid-cols-2 gap-2">
                  {[
                    ["Ganho total", fmtMoney(st.totalEarned)],
                    ["Renda", fmtMoney(ips) + "/s"],
                    ["Por toque", fmtMoney(g.tapValue())],
                    ["Habitantes", fmt(pop)],
                    ["Prédios", fmt(st.counts.reduce((a, b) => a + b, 0))],
                    ["Toques", fmt(st.toques)],
                    [
                      "Tempo de cidade",
                      fmtDuration((Date.now() - st.startTime) / 1000),
                    ],
                    ["Conquistas", `${st.achievements.length}/${ACHIEVEMENTS.length}`],
                  ].map(([k, v]) => (
                    <div key={k} className="rounded-xl border border-night-line bg-night-800 px-3 py-2">
                      <div className="text-[10.5px] font-extrabold tracking-wider text-white/45 uppercase">{k}</div>
                      <div className="font-display text-[16px] text-sun-300">{v}</div>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between rounded-xl border border-night-line bg-night-800 px-3 py-2.5">
                  <span className="flex items-center gap-2 text-[13px] font-extrabold text-white/85">
                    <IconSound off={st.muted} className="h-5 w-5 text-sun-300" /> Som
                  </span>
                  <button
                    onClick={g.toggleMute}
                    className={`rounded-full px-4 py-1 font-display text-[13px] ${
                      st.muted ? "bg-night-700 text-white/50" : "bg-grass-500 text-night-900"
                    }`}
                  >
                    {st.muted ? "NÃO" : "SIM"}
                  </button>
                </div>

                <p className="text-[11px] font-extrabold tracking-widest text-white/45 uppercase">
                  Conquistas (+2% de renda cada)
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {ACHIEVEMENTS.map((a) => {
                    const ok = st.achievements.includes(a.id);
                    return (
                      <div
                        key={a.id}
                        className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 ${
                          ok ? "border-sun-500 bg-night-800" : "border-night-line bg-night-800/50 opacity-55"
                        }`}
                      >
                        <IconTrophy className={`h-4.5 w-4.5 shrink-0 ${ok ? "text-sun-400" : "text-white/40"}`} />
                        <div className="min-w-0">
                          <div className="truncate font-display text-[12.5px] leading-4 text-white">{a.nome}</div>
                          <div className="truncate text-[10px] font-bold text-white/50">{a.desc}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <button
                  onClick={() => {
                    if (!resetArm) {
                      setResetArm(true);
                      window.setTimeout(() => setResetArm(false), 2600);
                    } else {
                      setResetArm(false);
                      g.resetGame();
                    }
                  }}
                  className={`btn-chunky flex w-full items-center justify-center gap-2 rounded-xl border-b-4 py-2.5 font-display text-[15px] ${
                    resetArm
                      ? "border-[#7a1616] bg-coral-600 text-white"
                      : "border-[#0a122c] bg-night-800 text-coral-400"
                  }`}
                >
                  <IconRestart className="h-5 w-5" />
                  {resetArm ? "Toque de novo para confirmar" : "Reiniciar cidade"}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* modal offline */}
      {g.offline && (
        <Overlay>
          <div className="w-full max-w-[320px] rounded-2xl border-2 border-night-line bg-night-800 p-5 text-center animate-pop-in">
            <IconClock className="mx-auto mb-2 h-10 w-10 text-sky-pop" />
            <div className="font-display text-2xl text-white">Bem-vindo de volta!</div>
            <p className="mt-1 text-[13px] font-bold text-white/65">
              Sua cidade trabalhou por <span className="text-sky-pop">{fmtDuration(g.offline.secs)}</span> enquanto você
              esteve fora.
            </p>
            <div className="mx-auto mt-3 flex w-fit items-center gap-2 rounded-xl border-2 border-sun-500 bg-night-900 px-4 py-2">
              <IconCoin className="h-7 w-7" />
              <span className="font-display text-[24px] text-sun-300">{fmtMoney(g.offline.amount)}</span>
            </div>
            <button
              onClick={g.collectOffline}
              className="btn-chunky mt-4 w-full rounded-xl border-b-[5px] border-grass-600 bg-grass-500 py-3 font-display text-xl tracking-wide text-night-900"
            >
              COLETAR
            </button>
          </div>
        </Overlay>
      )}

      {/* configurações / pausa */}
      {g.settings && (
        <Overlay>
          <div className="w-full max-w-[330px] rounded-2xl border-2 border-night-line bg-night-800 p-5 animate-pop-in">
            <div className="mb-3 flex items-center justify-between">
              <span className="font-display text-[26px] text-sun-300">PAUSA</span>
              <button onClick={() => g.setSettings(false)} className="btn-chunky rounded-lg bg-night-700 p-1.5 text-white/70">
                <IconClose className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-2 text-[13.5px] font-bold text-white/85">
              <div className="flex items-center justify-between rounded-xl border border-night-line bg-night-900 px-3.5 py-2.5">
                <span className="flex items-center gap-2">
                  <IconSound off={st.muted} className="h-5 w-5 text-sun-300" /> Efeitos sonoros
                </span>
                <button
                  onClick={g.toggleMute}
                  className={`rounded-full px-4 py-1 font-display text-[13px] ${
                    st.muted ? "bg-night-700 text-white/50" : "bg-grass-500 text-night-900"
                  }`}
                >
                  {st.muted ? "NÃO" : "SIM"}
                </button>
              </div>
              <div className="flex items-center gap-2.5 rounded-xl border border-night-line bg-night-900 px-3.5 py-2.5 text-white/60">
                <IconTap className="h-5 w-5 shrink-0 text-sun-300" />
                Toque na cidade, compre prédios e volte depois — a renda continua contando.
              </div>
              <p className="px-1 text-center text-[11px] font-bold text-white/40">
                Progresso salvo automaticamente neste aparelho.
              </p>
              <button
                onClick={() => {
                  g.setSettings(false);
                  sfx.coin();
                }}
                className="btn-chunky w-full rounded-xl border-b-[5px] border-sun-600 bg-sun-400 py-3 font-display text-xl tracking-wide text-night-900"
              >
                VOLTAR À CIDADE
              </button>
            </div>
          </div>
        </Overlay>
      )}
    </>
  );
}

function Overlay({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-night-950/75 px-6 backdrop-blur-[2px]">
      {children}
    </div>
  );
}

// ── linha de prédio ──────────────────────────────────────────────────────
function BuildingRow({ idx, g, buyMode }: { idx: number; g: G; buyMode: BuyMode }) {
  const st = g.stRef.current;
  const def = BUILDINGS[idx];
  const owned = st.counts[idx];
  const n = buyMode === -1 ? Math.max(1, g.maxAffordable(idx)) : buyMode;
  const cost = g.costOf(idx, n);
  const afford = st.money >= cost;
  const locked = owned === 0 && def.custoBase > st.totalEarned * 3 + 40;

  return (
    <div
      className={`flex items-center gap-2.5 rounded-xl border-2 p-2 ${
        locked ? "border-night-line bg-night-800/45 opacity-60" : "border-night-line bg-night-800"
      }`}
    >
      <span className="relative grid h-12 w-12 shrink-0 place-items-center rounded-lg" style={{ background: `${def.cor}22` }}>
        <BuildingIcon shape={def.shape} cor={def.cor} cor2={def.cor2} className="h-9 w-9" />
        {owned > 0 && (
          <span className="absolute -top-1.5 -right-1.5 rounded-md border border-night-line bg-night-900 px-1.5 py-px font-display text-[11px] text-sun-300">
            {owned}
          </span>
        )}
      </span>
      <div className="min-w-0 flex-1">
        <div className="truncate font-display text-[14.5px] leading-4 text-white">{def.nome}</div>
        <div className="truncate text-[10.5px] font-bold text-white/50">{def.desc}</div>
        <div className="mt-0.5 flex items-center gap-2 text-[11px] font-extrabold">
          <span className="text-grass-400">+{fmtMoney(def.renda)}/s</span>
          <span className="text-sky-pop">+{fmt(def.pop)} hab.</span>
        </div>
      </div>
      <button
        onClick={() => g.buyBuilding(idx, buyMode)}
        disabled={!afford}
        className={`btn-chunky shrink-0 rounded-lg border-b-4 px-2.5 py-2 text-center ${
          afford ? "border-sun-600 bg-sun-400" : "border-[#0a122c] bg-night-700"
        }`}
        style={{ minWidth: 76 }}
      >
        <span className={`block font-display text-[13.5px] leading-4 ${afford ? "text-night-900" : "text-white/35"}`}>
          {fmtMoney(cost)}
        </span>
        <span className={`block text-[10px] font-extrabold ${afford ? "text-night-900/70" : "text-white/25"}`}>
          {buyMode === -1 ? `+${n}` : `+${buyMode}`}
        </span>
      </button>
    </div>
  );
}
