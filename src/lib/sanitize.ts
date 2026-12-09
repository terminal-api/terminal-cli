// Terminal escape sequences and control characters:
// 1. OSC: ESC ] ... (BEL | ESC \ | ST) or 8-bit 0x9d ... (BEL | ESC \ | ST)
// 2. DCS / SOS / PM / APC: (ESC [PX^_] | 0x90 | 0x98 | 0x9e | 0x9f) ... (ESC \ | ST)
// 3. CSI: (ESC [ | 0x9b) [params] [intermediates] final
// 4. Other 2-byte / nF ESC sequences: ESC [intermediates] final
const ESCAPE_SEQUENCE_PATTERN = new RegExp(
  [
    String.raw`(?:\u001b\]|\u009d)[^\u0007\u001b\u009c]*(?:\u0007|\u001b\\|\u009c)`,
    String.raw`(?:\u001b[PX^_]|\u0090|\u0098|\u009e|\u009f)[^\u001b\u009c]*(?:\u001b\\|\u009c)`,
    String.raw`(?:\u001b\[|\u009b)[0-?]*[ -/]*[@-~]`,
    String.raw`\u001b[ -/]*[0-~]`,
  ].join("|"),
  "g",
);

const ALL_CONTROL_CHARS_PATTERN = new RegExp(String.raw`[\u0000-\u001f\u007f-\u009f]`, "g");
const NON_NEWLINE_CONTROL_CHARS_PATTERN = new RegExp(
  String.raw`[\u0000-\u0009\u000b-\u001f\u007f-\u009f]`,
  "g",
);
const C1_CONTROL_CHARS_PATTERN = new RegExp(String.raw`[\u007f-\u009f]`, "g");

export interface SanitizeOptions {
  preserveNewlines?: boolean;
}

/**
 * Strips terminal escape sequences (OSC, CSI, DCS/SOS/PM/APC, 2-byte ESC)
 * and remaining C0/C1 control characters from untrusted text before writing
 * it to a terminal or TUI component.
 */
export function sanitizeTerminalText(input: string, options?: SanitizeOptions): string {
  const withoutEscapes = input.replace(ESCAPE_SEQUENCE_PATTERN, "");

  if (options?.preserveNewlines) {
    return withoutEscapes.replace(/\r\n?/g, "\n").replace(NON_NEWLINE_CONTROL_CHARS_PATTERN, "");
  }

  return withoutEscapes.replace(ALL_CONTROL_CHARS_PATTERN, "");
}

/**
 * JSON.stringify already escapes C0 controls (\x00-\x1f), but leaves DEL and
 * C1 controls (\x7f-\x9f, including 8-bit CSI/OSC) unescaped. Escaping them
 * as \u00xx keeps the output valid, lossless JSON while preventing raw C1
 * control bytes from reaching the terminal.
 */
export function safeJsonStringify(value: unknown, space?: number): string {
  const serialized = JSON.stringify(value, null, space);
  if (serialized === undefined) {
    return "undefined";
  }
  return serialized.replace(
    C1_CONTROL_CHARS_PATTERN,
    (ch) => `\\u${ch.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );
}
