import { useState, useEffect, useRef } from "react";

const GRADE_COLORS = {
  "PSA 10": "#FFD700",
  "PSA 9": "#C0C0C0",
  "PSA 8": "#CD7F32",
  "PSA 7": "#8B9DC3",
  "Raw (NM)": "#69B578",
};

const SELL_PLATFORMS = [
  { name: "Cardmarket", region: "🇪🇺 Europa", icon: "🃏" },
  { name: "eBay", region: "🌍 Weltweit", icon: "🛒" },
  { name: "TCGPlayer", region: "🇺🇸 USA", icon: "🎴" },
  { name: "PSA Grading", region: "📦 Bewertung lohnt?", icon: "⭐" },
];

function LoadingDots() {
  return (
    <div style={{ display: "flex", gap: 6, alignItems: "center", justifyContent: "center", padding: "12px 0" }}>
      {[0, 1, 2].map(i => (
        <div key={i} style={{
          width: 8, height: 8, borderRadius: "50%", background: "#FFD700",
          animation: `bounce 1.2s ease-in-out ${i * 0.2}s infinite`,
        }} />
      ))}
      <style>{`@keyframes bounce { 0%,80%,100%{transform:translateY(0)} 40%{transform:translateY(-10px)} }`}</style>
    </div>
  );
}

function GradeBar({ grade, price, color, delay }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => { setTimeout(() => setVisible(true), delay); }, [delay]);

  return (
    <div style={{
      background: "rgba(255,255,255,0.05)",
      borderRadius: 12,
      padding: "14px 18px",
      border: `1px solid ${color}33`,
      transition: "transform 0.2s",
      opacity: visible ? 1 : 0,
      transform: visible ? "translateY(0)" : "translateY(20px)",
      cursor: "default",
    }}
      onMouseEnter={e => e.currentTarget.style.transform = "translateY(-2px)"}
      onMouseLeave={e => e.currentTarget.style.transform = "translateY(0)"}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <span style={{
            background: color, color: "#000", fontWeight: 800,
            padding: "3px 10px", borderRadius: 6, fontSize: 13, fontFamily: "'Space Mono', monospace"
          }}>{grade}</span>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: 22, fontWeight: 700, color: "#fff", fontFamily: "'Space Mono', monospace" }}>
            {price}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PokemonScanner() {
  const [image, setImage] = useState(null);
  const [imageBase64, setImageBase64] = useState(null);
  const [extraInfo, setExtraInfo] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef();

  const handleFile = (file) => {
    if (!file || !file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      setImage(e.target.result);
      setImageBase64(e.target.result.split(",")[1]);
      setResult(null);
      setError(null);
    };
    reader.readAsDataURL(file);
  };

  const analyze = async () => {
    if (!imageBase64) return;
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const prompt = `Du bist ein Pokémon-Karten-Experte. Analysiere dieses Bild einer Pokémon-Karte und gib AUSSCHLIESSLICH ein JSON-Objekt zurück (kein Markdown, kein Text davor oder danach).

${extraInfo ? `Zusatzinfo vom Nutzer: "${extraInfo}"` : ""}

JSON-Format:
{
  "name": "Kartenname auf Deutsch",
  "set": "Set-Name",
  "setNumber": "Kartennummer z.B. 4/102",
  "year": "Erscheinungsjahr",
  "type": "Karten-Typ (z.B. Holo Rare, Ultra Rare, etc.)",
  "edition": "Edition (1st Edition, Shadowless, Unlimited, etc.)",
  "language": "Sprache der Karte",
  "condition": "Geschätzter Zustand basierend auf sichtbaren Details",
  "prices": {
    "PSA 10": "Geschätzter Preis in EUR (z.B. '250-400€')",
    "PSA 9": "Geschätzter Preis in EUR",
    "PSA 8": "Geschätzter Preis in EUR",
    "PSA 7": "Geschätzter Preis in EUR",
    "Raw (NM)": "Geschätzter Preis in EUR für ungegradete Near Mint Karte"
  },
  "gradingWorthIt": "Lohnt sich PSA Grading? Kurze Begründung",
  "sellRecommendation": {
    "Cardmarket": "Empfehlung und Tipps für Cardmarket",
    "eBay": "Empfehlung und Tipps für eBay",
    "TCGPlayer": "Empfehlung und Tipps für TCGPlayer",
    "PSA Grading": "Ob und warum Grading lohnt"
  },
  "rarityNote": "Besondere Hinweise zur Seltenheit oder Wert-Faktoren",
  "confidence": "hoch/mittel/niedrig – wie sicher bist du bei der Erkennung"
}

WICHTIG: Gib realistische Marktpreise basierend auf deinem Wissen über Pokémon-Karten-Preise. Wenn die Karte sehr selten ist, erkläre das. Antworte NUR mit dem JSON.`;

      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          tools: [{ type: "web_search_20250305", name: "web_search" }],
          messages: [{
            role: "user",
            content: [
              {
                type: "image",
                source: { type: "base64", media_type: "image/jpeg", data: imageBase64 }
              },
              { type: "text", text: prompt }
            ]
          }]
        })
      });

      const data = await response.json();
      const text = data.content
        .filter(b => b.type === "text")
        .map(b => b.text)
        .join("");

      const clean = text.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(clean);
      setResult(parsed);
    } catch (err) {
      setError("Analyse fehlgeschlagen. Bitte versuche es erneut oder lade ein klareres Foto hoch.");
    } finally {
      setLoading(false);
    }
  };

  const confidenceColor = (c) => c === "hoch" ? "#69B578" : c === "mittel" ? "#FFD700" : "#FF6B6B";

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(135deg, #0a0a0f 0%, #0f0f1a 50%, #0a0f0a 100%)",
      fontFamily: "'Syne', sans-serif",
      color: "#fff",
      padding: "24px 16px 60px",
    }}>
      <link href="https://fonts.googleapis.com/css2?family=Syne:wght@400;700;800&family=Space+Mono:wght@400;700&display=swap" rel="stylesheet" />

      {/* Header */}
      <div style={{ textAlign: "center", marginBottom: 36 }}>
        <div style={{ fontSize: 48, marginBottom: 8 }}>⚡</div>
        <h1 style={{
          fontSize: "clamp(28px, 6vw, 42px)", fontWeight: 800, margin: 0,
          background: "linear-gradient(135deg, #FFD700, #FF6B35, #FFD700)",
          WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
          letterSpacing: "-1px"
        }}>PokéPrice Scanner</h1>
        <p style={{ color: "#888", marginTop: 8, fontSize: 15 }}>
          Foto hochladen → KI erkennt die Karte → Aktuelle Preise
        </p>
      </div>

      <div style={{ maxWidth: 520, margin: "0 auto" }}>

        {/* Upload Area */}
        <div
          onClick={() => !image && fileRef.current.click()}
          onDragOver={e => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={e => { e.preventDefault(); setDragOver(false); handleFile(e.dataTransfer.files[0]); }}
          style={{
            border: `2px dashed ${dragOver ? "#FFD700" : image ? "#FFD70055" : "#333"}`,
            borderRadius: 20,
            padding: image ? 0 : "48px 24px",
            textAlign: "center",
            cursor: image ? "default" : "pointer",
            transition: "all 0.3s",
            background: dragOver ? "#FFD70011" : "rgba(255,255,255,0.02)",
            overflow: "hidden",
            position: "relative",
          }}
        >
          {image ? (
            <div style={{ position: "relative" }}>
              <img src={image} alt="Karte" style={{
                width: "100%", maxHeight: 340, objectFit: "contain",
                borderRadius: 18, display: "block"
              }} />
              <button
                onClick={() => { setImage(null); setImageBase64(null); setResult(null); }}
                style={{
                  position: "absolute", top: 12, right: 12,
                  background: "rgba(0,0,0,0.7)", border: "1px solid #444",
                  color: "#fff", borderRadius: 8, padding: "6px 12px",
                  cursor: "pointer", fontSize: 13, backdropFilter: "blur(4px)"
                }}
              >✕ Neu</button>
            </div>
          ) : (
            <>
              <div style={{ fontSize: 44, marginBottom: 12 }}>🎴</div>
              <p style={{ color: "#aaa", margin: 0, fontSize: 15 }}>Foto hier reinziehen oder klicken</p>
              <p style={{ color: "#555", margin: "6px 0 0", fontSize: 13 }}>JPG, PNG, WEBP</p>
            </>
          )}
        </div>
        <input ref={fileRef} type="file" accept="image/*" style={{ display: "none" }}
          onChange={e => handleFile(e.target.files[0])} />

        {/* Extra Info */}
        <div style={{ marginTop: 16 }}>
          <input
            value={extraInfo}
            onChange={e => setExtraInfo(e.target.value)}
            placeholder="Zusatzinfos: z.B. '1st Edition', 'Deutsch', 'shadowless' ..."
            style={{
              width: "100%", background: "rgba(255,255,255,0.05)",
              border: "1px solid #333", borderRadius: 12, padding: "14px 18px",
              color: "#fff", fontSize: 15, outline: "none", boxSizing: "border-box",
              fontFamily: "'Syne', sans-serif",
              transition: "border-color 0.2s",
            }}
            onFocus={e => e.target.style.borderColor = "#FFD700"}
            onBlur={e => e.target.style.borderColor = "#333"}
          />
        </div>

        {/* Analyze Button */}
        <button
          onClick={analyze}
          disabled={!image || loading}
          style={{
            width: "100%", marginTop: 14,
            background: image && !loading
              ? "linear-gradient(135deg, #FFD700, #FF6B35)"
              : "#222",
            border: "none", borderRadius: 14, padding: "18px",
            color: image && !loading ? "#000" : "#555",
            fontSize: 17, fontWeight: 800, cursor: image && !loading ? "pointer" : "not-allowed",
            fontFamily: "'Syne', sans-serif",
            transition: "all 0.3s",
            transform: image && !loading ? "scale(1)" : "scale(0.98)",
          }}
          onMouseEnter={e => { if (image && !loading) e.target.style.transform = "scale(1.02)"; }}
          onMouseLeave={e => { e.target.style.transform = "scale(1)"; }}
        >
          {loading ? "⚡ KI analysiert..." : "⚡ Karte analysieren"}
        </button>

        {loading && <LoadingDots />}
        {error && (
          <div style={{
            marginTop: 16, padding: 16, borderRadius: 12,
            background: "#FF6B6B22", border: "1px solid #FF6B6B44",
            color: "#FF6B6B", fontSize: 14
          }}>{error}</div>
        )}

        {/* Results */}
        {result && (
          <div style={{ marginTop: 28 }}>

            {/* Card Info */}
            <div style={{
              background: "rgba(255,215,0,0.06)", border: "1px solid #FFD70033",
              borderRadius: 18, padding: 22, marginBottom: 20
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: 26, fontWeight: 800, color: "#FFD700" }}>{result.name}</h2>
                  <p style={{ margin: "4px 0 0", color: "#aaa", fontSize: 14 }}>{result.set} · {result.setNumber}</p>
                </div>
                <span style={{
                  background: confidenceColor(result.confidence) + "33",
                  color: confidenceColor(result.confidence),
                  border: `1px solid ${confidenceColor(result.confidence)}55`,
                  padding: "4px 10px", borderRadius: 8, fontSize: 12, fontWeight: 700
                }}>
                  {result.confidence === "hoch" ? "✓ Sicher" : result.confidence === "mittel" ? "~ Mittel" : "? Unsicher"}
                </span>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                {[
                  ["📅 Jahr", result.year],
                  ["🌟 Typ", result.type],
                  ["🔖 Edition", result.edition],
                  ["🌍 Sprache", result.language],
                ].map(([label, val]) => (
                  <div key={label} style={{
                    background: "rgba(255,255,255,0.05)", borderRadius: 10, padding: "10px 14px"
                  }}>
                    <div style={{ color: "#666", fontSize: 12 }}>{label}</div>
                    <div style={{ color: "#fff", fontSize: 14, fontWeight: 700, marginTop: 2 }}>{val || "–"}</div>
                  </div>
                ))}
              </div>

              {result.rarityNote && (
                <div style={{
                  marginTop: 14, padding: "12px 16px", borderRadius: 10,
                  background: "rgba(255,107,53,0.1)", border: "1px solid #FF6B3533",
                  color: "#FF6B35", fontSize: 13
                }}>
                  💡 {result.rarityNote}
                </div>
              )}
            </div>

            {/* Prices */}
            <h3 style={{ color: "#888", fontSize: 13, fontWeight: 700, letterSpacing: 2, marginBottom: 12, textTransform: "uppercase" }}>
              💰 Marktpreise nach Zustand
            </h3>
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 24 }}>
              {Object.entries(result.prices || {}).map(([grade, price], i) => (
                <GradeBar key={grade} grade={grade} price={price} color={GRADE_COLORS[grade] || "#fff"} delay={i * 80} />
              ))}
            </div>

            {/* Sell Recommendations */}
            <h3 style={{ color: "#888", fontSize: 13, fontWeight: 700, letterSpacing: 2, marginBottom: 12, textTransform: "uppercase" }}>
              🏪 Wo verkaufen?
            </h3>
            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 24 }}>
              {SELL_PLATFORMS.map(({ name, region, icon }) => (
                <div key={name} style={{
                  background: "rgba(255,255,255,0.03)", border: "1px solid #222",
                  borderRadius: 14, padding: "14px 18px",
                  transition: "border-color 0.2s",
                }}
                  onMouseEnter={e => e.currentTarget.style.borderColor = "#FFD70033"}
                  onMouseLeave={e => e.currentTarget.style.borderColor = "#222"}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                    <span style={{ fontWeight: 700, fontSize: 15 }}>{icon} {name}</span>
                    <span style={{ color: "#666", fontSize: 12 }}>{region}</span>
                  </div>
                  <p style={{ margin: 0, color: "#aaa", fontSize: 13, lineHeight: 1.5 }}>
                    {result.sellRecommendation?.[name] || "–"}
                  </p>
                </div>
              ))}
            </div>

            {/* New scan button */}
            <button
              onClick={() => { setImage(null); setImageBase64(null); setResult(null); setExtraInfo(""); }}
              style={{
                width: "100%", background: "transparent",
                border: "1px solid #333", borderRadius: 12, padding: "14px",
                color: "#666", fontSize: 15, cursor: "pointer",
                fontFamily: "'Syne', sans-serif", transition: "all 0.2s"
              }}
              onMouseEnter={e => { e.target.style.borderColor = "#666"; e.target.style.color = "#fff"; }}
              onMouseLeave={e => { e.target.style.borderColor = "#333"; e.target.style.color = "#666"; }}
            >
              🔄 Neue Karte scannen
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
