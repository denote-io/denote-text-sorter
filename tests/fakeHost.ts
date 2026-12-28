import type {
  PluginActivationContext,
  PluginTextSorterEdit,
  PluginTextSorterNote,
  PluginTextSorterProvider,
  PluginTextSorterResult,
} from "@denote/plugin-sdk";
import { isPluginTextSorterRequest, isPluginTextSorterResult } from "@denote/plugin-sdk";
import { activateTextSorter } from "../src/plugin";

/** An in-memory stand-in for the Denote plugin host. */
export async function startSorter(
  settings: Record<string, unknown> = {},
  vault: { notes?: PluginTextSorterNote[]; folders?: string[]; source?: string } = {},
  stored = new Map<string, unknown>(),
) {
  let provider: PluginTextSorterProvider | null = null;
  let source = vault.source ?? "";
  const log = () => {};
  const context: PluginActivationContext = {
    pluginId: "denote.text-sorter",
    logger: { debug: log, info: log, warn: log, error: log },
    storage: {
      get: async <T>(key: string) => (stored.get(key) as T | undefined) ?? null,
      set: async (key, value) => void stored.set(key, structuredClone(value)),
      delete: async (key) => void stored.delete(key),
      clear: async () => stored.clear(),
    },
    settings: { getAll: async () => settings },
    capabilities: {
      textSorter: {
        register: (next) => {
          provider = next;
          return { dispose: () => void (provider = null) };
        },
      },
    },
    subscriptions: { add: () => {} },
  };
  await activateTextSorter(context);
  const registered = provider as PluginTextSorterProvider | null;
  if (!registered) throw new Error("No provider registered");
  return {
    provider: registered,
    stored,
    source: () => source,
    /** Checks both sides of the call as Denote does. */
    sort: async (edit: PluginTextSorterEdit | null = null): Promise<PluginTextSorterResult> => {
      const request = { source, notes: vault.notes ?? [], folders: vault.folders ?? [], edit };
      if (!isPluginTextSorterRequest(request)) throw new Error("Invalid request");
      const result = await registered.sort(request);
      if (!isPluginTextSorterResult(result, request)) throw new Error("Invalid result");
      source = result.source;
      return result;
    },
  };
}
