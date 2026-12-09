import type { SelectOption } from "@opentui/core";
import { safeJsonStringify, sanitizeTerminalText } from "../lib/sanitize.ts";
import type { TuiContext } from "./types.ts";
import { formatDate, getDisplayValue, safeToString } from "./format.ts";
import { isConnectionsView } from "./constants.ts";

function safeString(val: unknown): string {
  return safeToString(val, "N/A");
}

export function resultsToOptions(results: unknown[], showConnections: boolean): SelectOption[] {
  return results.map((item, index) => {
    const record = item as Record<string, unknown>;

    if (showConnections) {
      const id = record["id"] ? safeString(record["id"]) : `Item ${index + 1}`;
      const provider = getDisplayValue(record["provider"]) || "N/A";
      const status = safeString(record["status"]);
      const syncMode = safeString(record["syncMode"]);
      const createdAt = formatDate(record["createdAt"]);

      const company = record["company"] as Record<string, unknown> | undefined;
      const companyName = safeString(company?.["name"]);

      const externalId = safeString(record["externalId"]);

      return {
        name: companyName,
        description: `${id} | ${provider} | ${status} | sync: ${syncMode} | extId: ${externalId} | created: ${createdAt}`,
        value: index,
      };
    }

    const firstName = record["firstName"];
    const lastName = record["lastName"];
    const rawName =
      (record["name"] as string) ||
      (record["id"] as string) ||
      (typeof firstName === "string" && typeof lastName === "string"
        ? `${firstName} ${lastName}`
        : null) ||
      `Item ${index + 1}`;
    const name = sanitizeTerminalText(String(rawName)) || `Item ${index + 1}`;

    const descParts: string[] = [];
    if (record["status"]) descParts.push(`status: ${safeString(record["status"])}`);
    if (record["provider"]) {
      const providerName = getDisplayValue(record["provider"]);
      if (providerName) descParts.push(`provider: ${providerName}`);
    }
    // Priority fields to always show if present
    if (record["vin"]) descParts.push(`vin: ${safeString(record["vin"])}`);
    if (record["make"]) descParts.push(`make: ${safeString(record["make"])}`);
    if (record["model"]) descParts.push(`model: ${safeString(record["model"])}`);
    if (record["year"]) descParts.push(`year: ${safeString(record["year"])}`);
    if (record["firstName"]) descParts.push(`firstName: ${safeString(record["firstName"])}`);
    if (record["lastName"]) descParts.push(`lastName: ${safeString(record["lastName"])}`);
    if (record["email"]) descParts.push(`email: ${safeString(record["email"])}`);

    return {
      name,
      description:
        descParts.join(" | ") || sanitizeTerminalText(safeJsonStringify(item)).slice(0, 80),
      value: index,
    };
  });
}

export function filterResults(context: TuiContext): void {
  const { state, components } = context;
  const { resultsSelect, titleDisplay } = components;

  if (!state.results) {
    state.filteredResults = null;
    return;
  }

  let searchText = state.filterText;
  if (searchText.startsWith("/")) {
    searchText = searchText.slice(1);
  }

  if (!searchText) {
    state.filteredResults = state.results;
  } else {
    const searchTerm = searchText.toLowerCase();
    state.filteredResults = state.results.filter((item) => {
      const str = JSON.stringify(item).toLowerCase();
      return str.includes(searchTerm);
    });
  }

  if (state.filteredResults && resultsSelect) {
    const options = resultsToOptions(state.filteredResults, isConnectionsView(state));
    resultsSelect.options = options;

    const maxIndex = state.filteredResults.length - 1;
    const nextIndex = maxIndex >= 0 ? Math.min(state.selectedResultIndex, maxIndex) : 0;
    state.selectedResultIndex = nextIndex;
    if (state.filteredResults.length > 0) {
      resultsSelect.setSelectedIndex(nextIndex);
    }
  }

  if (state.currentView === "results" && state.selectedCommand) {
    const cmdName = state.selectedCommand.name;
    const connectionsHint = isConnectionsView(state) ? " | Enter: set as active connection" : "";
    titleDisplay.content = `${cmdName} (${state.filteredResults?.length ?? 0} items)${connectionsHint}`;
  }
}

export function navigateDetailItem(context: TuiContext, delta: -1 | 1): boolean {
  const { state, components } = context;
  const results = state.filteredResults;

  if (!results || results.length === 0) {
    return false;
  }

  const nextIndex = state.selectedResultIndex + delta;
  if (nextIndex < 0 || nextIndex >= results.length) {
    return false;
  }

  state.selectedResultIndex = nextIndex;
  state.selectedItem = results[nextIndex] as Record<string, unknown>;
  components.resultsSelect.setSelectedIndex(nextIndex);

  return true;
}
