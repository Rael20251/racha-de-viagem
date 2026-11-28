// Confete leve, sem biblioteca: pedacinhos coloridos caindo por ~1,5 s.
const COLORS = ["#F3B23F", "#C4402A", "#0F5B4C", "#7FD6C2", "#FF8FB8", "#FFD27A"];

export function confetti(pieces = 70) {
  if (typeof window === "undefined") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const box = document.createElement("div");
  box.setAttribute("aria-hidden", "true");
  box.style.cssText = "position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:60";
  for (let i = 0; i < pieces; i++) {
    const p = document.createElement("span");
    const size = 6 + Math.random() * 7;
    const left = Math.random() * 100;
    const drift = (Math.random() - 0.5) * 220;
    const turn = (Math.random() - 0.5) * 900;
    const dur = 1100 + Math.random() * 900;
    p.style.cssText = `position:absolute;top:-16px;left:${left}%;width:${size}px;height:${size * (Math.random() > 0.5 ? 0.45 : 1)}px;background:${COLORS[i % COLORS.length]};border-radius:${Math.random() > 0.6 ? "50%" : "2px"}`;
    p.animate(
      [
        { transform: "translate(0,0) rotate(0deg)", opacity: 1 },
        { transform: `translate(${drift}px, ${window.innerHeight + 40}px) rotate(${turn}deg)`, opacity: 0.9 },
      ],
      { duration: dur, delay: Math.random() * 250, easing: "cubic-bezier(.2,.6,.4,1)", fill: "forwards" },
    );
    box.appendChild(p);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 2600);
}
