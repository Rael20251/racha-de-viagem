// Desenho da imagem de prévia do link (gerada pelo servidor com next/og)

const AVATAR = [
  ["#E4F1EC", "#0B6B58"],
  ["#FBEADF", "#8E3A10"],
  ["#E5ECF8", "#264B8C"],
  ["#F3E6F5", "#7A2E86"],
  ["#FFF3CC", "#6B5000"],
];

export function OgCard({ title, subtitle, people = [] }: { title: string; subtitle: string; people?: string[] }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: "#F6F7F4",
        padding: 64,
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <div
          style={{
            width: 56,
            height: 56,
            borderRadius: 16,
            background: "#0B6B58",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div style={{ width: 28, height: 28, borderRadius: 14, border: "6px solid #E4F1EC" }} />
        </div>
        <div style={{ fontSize: 30, fontWeight: 700, color: "#0B6B58", letterSpacing: 1 }}>RACHA DA VIAGEM</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div style={{ fontSize: 76, fontWeight: 700, color: "#16201B", lineHeight: 1.05 }}>{title}</div>
        <div style={{ fontSize: 36, color: "#5A665F" }}>{subtitle}</div>
      </div>
      <div style={{ display: "flex", gap: 12 }}>
        {people.slice(0, 8).map((name, i) => (
          <div
            key={i}
            style={{
              width: 72,
              height: 72,
              borderRadius: 36,
              background: AVATAR[i % AVATAR.length][0],
              color: AVATAR[i % AVATAR.length][1],
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 34,
              fontWeight: 700,
              border: "4px solid #FFFFFF",
            }}
          >
            {name.charAt(0).toUpperCase()}
          </div>
        ))}
      </div>
    </div>
  );
}
