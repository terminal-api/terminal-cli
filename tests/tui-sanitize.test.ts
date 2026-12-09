import { describe, test, expect } from "bun:test";
import { safeJsonStringify, sanitizeTerminalText } from "../src/lib/sanitize.ts";
import { formatDetail } from "../src/tui/detail.ts";
import { formatDate, getDisplayValue, safeToString, sidebarSection } from "../src/tui/format.ts";
import { resultsToOptions } from "../src/tui/results.ts";

describe("terminal sanitization", () => {
  test("strips OSC 52, OSC 0, CSI, DCS/APC, 2-byte ESC, and C0/C1 controls", () => {
    expect(sanitizeTerminalText("\x1b]52;c;UFdORUQ=\x07Truck 7")).toBe("Truck 7");
    expect(sanitizeTerminalText("\x1b]0;VEH-TITLE\x07ABC123")).toBe("ABC123");
    expect(sanitizeTerminalText("\x1b]0;TITLE\x1b\\Plain")).toBe("Plain");
    expect(sanitizeTerminalText("\u009d52;c;UFdORUQ=\u009cFleet")).toBe("Fleet");
    expect(sanitizeTerminalText("\x1b[2J\x1b[H\x1b[31mAlert\x1b[0m")).toBe("Alert");
    expect(sanitizeTerminalText("\u009b31mRed\u009b0m")).toBe("Red");
    expect(sanitizeTerminalText("\x1bP+q544e\x1b\\DCS")).toBe("DCS");
    expect(sanitizeTerminalText("\x1b_apc\x1b\\APC")).toBe("APC");
    expect(sanitizeTerminalText("\x1bcReset")).toBe("Reset");
    expect(sanitizeTerminalText("A\x00\x07\x08\x0b\x0c\r\n\x7f\u0085B")).toBe("AB");
  });

  test("preserves newlines when preserveNewlines is enabled", () => {
    expect(
      sanitizeTerminalText("\x1b]52;c;UFdORUQ=\x07Line 1\r\nLine 2\x07", {
        preserveNewlines: true,
      }),
    ).toBe("Line 1\nLine 2");
  });

  test("safeJsonStringify escapes C1 controls and round-trips", () => {
    const payload = { value: "\x1b]52;c;UFdORUQ=\x07\u009b31m\u007f" };
    const serialized = safeJsonStringify(payload, 2);
    expect(serialized).not.toContain("\x1b");
    expect(serialized).not.toContain("\u009b");
    expect(serialized).not.toContain("\u007f");
    expect(JSON.parse(serialized)).toEqual(payload);
  });
});

describe("TUI output sanitization", () => {
  test("resultsToOptions sanitizes connection list fields", () => {
    const options = resultsToOptions(
      [
        {
          id: "\x1b]0;ID\x07conn_1",
          provider: { name: "\x1b[31mSamsara\x1b[0m" },
          status: "\x1b]52;c;UFdORUQ=\x07connected",
          syncMode: "automatic\x07",
          company: { name: "\x1b]52;c;UFdORUQ=\x07Acme Fleet" },
          externalId: "\x1b]0;EXT\x07ext_1",
          createdAt: "2025-01-01T00:00:00Z",
        },
      ],
      true,
    );

    expect(options).toHaveLength(1);
    expect(options[0]?.name).toBe("Acme Fleet");
    expect(options[0]?.description).toContain("conn_1");
    expect(options[0]?.description).toContain("Samsara");
    expect(options[0]?.description).toContain("connected");
    expect(options[0]?.description).toContain("automatic");
    expect(options[0]?.description).toContain("ext_1");
    expect(options[0]?.description).not.toContain("\x1b");
    expect(options[0]?.description).not.toContain("\x07");
    expect(options[0]?.description).not.toContain("UFdORUQ=");
  });

  test("resultsToOptions sanitizes vehicle and driver fields", () => {
    const options = resultsToOptions(
      [
        {
          id: "vcl_1",
          name: "\x1b]52;c;UFdORUQ=\x07Truck 7",
          make: "\x1b[31mFord\x1b[0m",
          model: "\x1b]0;MODEL\x07F-150",
          vin: "1FTFW\x071234",
        },
        {
          firstName: "\x1b]0;FN\x07Jane",
          lastName: "\x1b[32mDoe\x1b[0m",
          email: "jane\x1b]52;c;UFdORUQ=\x07@example.com",
        },
      ],
      false,
    );

    expect(options[0]?.name).toBe("Truck 7");
    expect(options[0]?.description).toBe("vin: 1FTFW1234 | make: Ford | model: F-150");
    expect(options[1]?.name).toBe("Jane Doe");
    expect(options[1]?.description).toBe(
      "firstName: Jane | lastName: Doe | email: jane@example.com",
    );
  });

  test("TUI format helpers sanitize sidebar and detail outputs", () => {
    expect(safeToString("\x1b]52;c;UFdORUQ=\x07Acme")).toBe("Acme");
    expect(getDisplayValue({ name: "\x1b]0;T\x07Provider" })).toBe("Provider");
    expect(getDisplayValue("\x1b[31mRawProvider\x1b[0m")).toBe("RawProvider");
    expect(formatDate("2025-01-01T00:00:00Z")).not.toContain("\x1b");

    const chunks = sidebarSection("Company", "\x1b]52;c;UFdORUQ=\x07Acme");
    const serializedChunks = JSON.stringify(chunks);
    expect(serializedChunks).toContain("Acme");
    expect(serializedChunks).not.toContain("UFdORUQ=");
    expect(serializedChunks).not.toContain("\\u001b");

    const detail = formatDetail({ name: "\x1b]52;c;UFdORUQ=\x07Truck 7", c1: "\u009d52\u009c" });
    expect(detail).not.toContain("\x1b");
    expect(detail).not.toContain("\u009d");
    expect(detail).not.toContain("\u009c");
  });
});
