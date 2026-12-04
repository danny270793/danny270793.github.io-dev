import { useMemo, useState } from "preact/hooks";
import { translations } from "../i18n/translations";
import { useLang } from "./use-lang";

type Mode = "encode" | "decode";

/** Text to Base64, as UTF-8 bytes, so accents and emoji survive. */
export function encodeBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

/** Base64 back to text. Returns null when the input is not valid Base64 UTF-8. */
export function decodeBase64(encoded: string): string | null {
  const compact = encoded.replace(/\s+/g, "");
  if (compact === "") return "";
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(compact) || compact.length % 4 === 1) return null;
  try {
    const binary = atob(compact);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

async function copyText(text: string) {
  await navigator.clipboard.writeText(text);
}

export default function Base64Tool() {
  const lang = useLang();
  const t = translations[lang].base64;
  const [mode, setMode] = useState<Mode>("encode");
  const [input, setInput] = useState("");
  const [copied, setCopied] = useState(false);

  const output = useMemo(() => {
    if (input === "") return { text: "", error: false };
    if (mode === "encode") return { text: encodeBase64(input), error: false };
    const decoded = decodeBase64(input);
    return decoded === null ? { text: "", error: true } : { text: decoded, error: false };
  }, [input, mode]);

  const swap = () => {
    if (output.error || output.text === "") return;
    setInput(output.text);
    setMode(mode === "encode" ? "decode" : "encode");
  };

  const copy = async () => {
    if (output.text === "") return;
    await copyText(output.text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div class="b64">
      <div class="b64-modes" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "encode"}
          class={`b64-mode${mode === "encode" ? " is-active" : ""}`}
          onClick={() => setMode("encode")}
        >
          {t.encode}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "decode"}
          class={`b64-mode${mode === "decode" ? " is-active" : ""}`}
          onClick={() => setMode("decode")}
        >
          {t.decode}
        </button>
      </div>

      <label class="b64-label" for="b64-input">
        {t.input}
      </label>
      <textarea
        id="b64-input"
        class="b64-area"
        rows={7}
        spellcheck={false}
        value={input}
        placeholder={mode === "encode" ? t.placeholderEncode : t.placeholderDecode}
        onInput={(e) => setInput((e.target as HTMLTextAreaElement).value)}
      />

      <div class="b64-bar">
        <button type="button" class="b64-btn" onClick={swap} title={t.swap} aria-label={t.swap}>
          <i class="fas fa-right-left"></i>
        </button>
        <button type="button" class="b64-btn" onClick={() => setInput("")}>
          {t.clear}
        </button>
      </div>

      <div class="b64-label-row">
        <label class="b64-label" for="b64-output">
          {t.output}
        </label>
        <button type="button" class="b64-btn" onClick={copy} disabled={output.text === ""}>
          {copied ? t.copied : t.copy}
        </button>
      </div>
      <textarea
        id="b64-output"
        class={`b64-area${output.error ? " is-error" : ""}`}
        rows={7}
        readOnly
        value={output.error ? t.invalid : output.text}
      />
    </div>
  );
}
