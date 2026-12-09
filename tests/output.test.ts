import { describe, test, expect } from "bun:test";
import { formatOutput, type OutputFormat } from "../src/lib/output";

describe("output formatting", () => {
  describe("formatOutput with json format", () => {
    test("formats simple object as JSON", () => {
      const data = { name: "test", value: 123 };
      const result = formatOutput(data, { format: "json" });
      expect(result).toBe(JSON.stringify(data, null, 2));
    });

    test("formats array as JSON", () => {
      const data = [1, 2, 3];
      const result = formatOutput(data, { format: "json" });
      expect(result).toBe(JSON.stringify(data, null, 2));
    });

    test("formats nested object as JSON", () => {
      const data = { outer: { inner: { deep: "value" } } };
      const result = formatOutput(data, { format: "json" });
      expect(result).toBe(JSON.stringify(data, null, 2));
    });

    test("formats null as JSON", () => {
      const result = formatOutput(null, { format: "json" });
      expect(result).toBe("null");
    });
  });

  describe("formatOutput with pretty format", () => {
    test("formats null value", () => {
      const result = formatOutput(null, { format: "pretty" });
      expect(result).toContain("null");
    });

    test("formats undefined value", () => {
      const result = formatOutput(undefined, { format: "pretty" });
      expect(result).toContain("null");
    });

    test("formats string value with quotes", () => {
      const result = formatOutput("hello", { format: "pretty" });
      expect(result).toContain('"hello"');
    });

    test("formats number value", () => {
      const result = formatOutput(42, { format: "pretty" });
      expect(result).toContain("42");
    });

    test("formats boolean value", () => {
      const result = formatOutput(true, { format: "pretty" });
      expect(result).toContain("true");
    });

    test("formats empty array", () => {
      const result = formatOutput([], { format: "pretty" });
      expect(result).toBe("[]");
    });

    test("formats empty object", () => {
      const result = formatOutput({}, { format: "pretty" });
      expect(result).toBe("{}");
    });

    test("formats object with keys", () => {
      const result = formatOutput({ name: "test" }, { format: "pretty" });
      expect(result).toContain("name");
      expect(result).toContain("test");
    });

    test("formats nested objects with indentation", () => {
      const data = { outer: { inner: "value" } };
      const result = formatOutput(data, { format: "pretty" });
      expect(result).toContain("outer");
      expect(result).toContain("inner");
      expect(result).toContain("value");
    });

    test("formats array with items", () => {
      const data = ["a", "b", "c"];
      const result = formatOutput(data, { format: "pretty" });
      expect(result).toContain('"a"');
      expect(result).toContain('"b"');
      expect(result).toContain('"c"');
    });
  });

  describe("formatOutput with table format", () => {
    test("formats paginated results as table", () => {
      const data = {
        results: [
          { id: "1", name: "Item 1" },
          { id: "2", name: "Item 2" },
        ],
      };
      const result = formatOutput(data, { format: "table" });
      expect(result).toContain("ID");
      expect(result).toContain("NAME");
      expect(result).toContain("1");
      expect(result).toContain("Item 1");
      expect(result).toContain("2");
      expect(result).toContain("Item 2");
    });

    test("formats empty results", () => {
      const data = { results: [] };
      const result = formatOutput(data, { format: "table" });
      expect(result).toBe("No results");
    });

    test("formats plain array as table", () => {
      const data = [
        { id: "a", value: 100 },
        { id: "b", value: 200 },
      ];
      const result = formatOutput(data, { format: "table" });
      expect(result).toContain("ID");
      expect(result).toContain("VALUE");
      expect(result).toContain("a");
      expect(result).toContain("100");
    });

    test("formats single object as key-value pairs", () => {
      const data = { id: "123", name: "Test Item", status: "active" };
      const result = formatOutput(data, { format: "table" });
      expect(result).toContain("id");
      expect(result).toContain("123");
      expect(result).toContain("name");
      expect(result).toContain("Test Item");
    });

    test("flattens nested objects in table", () => {
      const data = {
        results: [{ id: "1", metadata: { category: "test", priority: "high" } }],
      };
      const result = formatOutput(data, { format: "table" });
      expect(result).toContain("METADATA.CATEGORY");
      expect(result).toContain("METADATA.PRIORITY");
      expect(result).toContain("test");
      expect(result).toContain("high");
    });

    test("handles arrays in cells", () => {
      const data = {
        results: [{ id: "1", tags: ["a", "b", "c"] }],
      };
      const result = formatOutput(data, { format: "table" });
      expect(result).toContain("[3 items]");
    });

    test("handles nested objects in cells", () => {
      const data = [{ id: "1", config: { nested: { deep: "value" } } }];
      const result = formatOutput(data, { format: "table" });
      // The nested object should be flattened
      expect(result).toContain("CONFIG.NESTED.DEEP");
    });

    test("truncates long values", () => {
      const longValue = "a".repeat(100);
      const data = { results: [{ id: "1", description: longValue }] };
      const result = formatOutput(data, { format: "table" });
      expect(result).toContain("...");
      expect(result.length).toBeLessThan(longValue.length * 2);
    });

    test("formats primitive value as string", () => {
      const result = formatOutput("just a string", { format: "table" });
      expect(result).toBe("just a string");
    });
  });

  describe("format fallback", () => {
    test("unknown format falls back to JSON", () => {
      const data = { test: true };
      const result = formatOutput(data, { format: "unknown" as OutputFormat });
      expect(result).toBe(JSON.stringify(data, null, 2));
    });
  });

  describe("escape-sequence sanitization", () => {
    const osc52Name = "\x1b]52;c;UFdORUQ=\x07Truck 7";
    const osc0Plate = "\x1b]0;VEH-TITLE\x07ABC123";
    const csiColored = "\x1b[31mFord\x1b[0m";
    const c1Osc = "\u009d52;c;UFdORUQ=\u009cF-150";
    const oscSt = "\x1b]0;ST-TITLE\x1b\\Safe";
    const unterminatedEsc = "\x1b]52;c;UNTERMINATED";

    test("table format strips OSC, CSI, and control characters from cells and keys", () => {
      const data = {
        results: [
          {
            id: "vcl_01LAB",
            name: osc52Name,
            make: csiColored,
            model: c1Osc,
            licensePlate: osc0Plate,
            note: `${oscSt}\r\n\x00\x07`,
            broken: unterminatedEsc,
          },
        ],
      };

      const result = formatOutput(data, { format: "table" });
      expect(result).toContain("Truck 7");
      expect(result).toContain("Ford");
      expect(result).toContain("F-150");
      expect(result).toContain("ABC123");
      expect(result).toContain("Safe");
      expect(result).not.toContain("UFdORUQ=");
      expect(result).not.toContain("VEH-TITLE");
      expect(result).not.toContain("ST-TITLE");
      expect(result).not.toContain("\x1b");
      expect(result).not.toContain("\x07");
      expect(result).not.toContain("\u009d");
      expect(result).not.toContain("\u009c");
    });

    test("table format sanitizes single-object keys, values, and primitives", () => {
      const objResult = formatOutput(
        {
          "\x1b]0;KEY\x07name": osc52Name,
          plate: osc0Plate,
        },
        { format: "table" },
      );
      expect(objResult).toContain("name");
      expect(objResult).toContain("Truck 7");
      expect(objResult).toContain("ABC123");
      expect(objResult).not.toContain("\x1b");
      expect(objResult).not.toContain("\x07");

      const primResult = formatOutput(osc52Name, { format: "table" });
      expect(primResult).toBe("Truck 7");
    });

    test("pretty format strips escape sequences from strings and keys", () => {
      const data = {
        "\x1b[31mname\x1b[0m": osc52Name,
        licensePlate: osc0Plate,
        model: c1Osc,
      };

      const result = formatOutput(data, { format: "pretty" });
      expect(result).toContain('"Truck 7"');
      expect(result).toContain('"ABC123"');
      expect(result).toContain('"F-150"');
      expect(result).not.toContain("UFdORUQ=");
      expect(result).not.toContain("VEH-TITLE");
      expect(result).not.toContain("\x07");
      expect(result).not.toContain("\u009d");
      expect(result).not.toContain("\u009c");
    });

    test("json format escapes C0 and C1 control characters while remaining valid JSON", () => {
      const data = {
        name: osc52Name,
        model: c1Osc,
      };

      const result = formatOutput(data, { format: "json" });
      expect(result).not.toContain("\x1b");
      expect(result).not.toContain("\x07");
      expect(result).not.toContain("\u009d");
      expect(result).not.toContain("\u009c");
      expect(result).toContain("\\u001b");
      expect(result).toContain("\\u009d");
      expect(result).toContain("\\u009c");
      expect(JSON.parse(result)).toEqual(data);
    });
  });
});
