import { parsePluginManifest, type DenotePlugin } from "@denote/plugin-sdk";
import manifestJson from "../plugin.json";
import { activateTextSorter } from "./plugin";

const plugin: DenotePlugin = {
  manifest: parsePluginManifest(manifestJson),
  activate: (context) => activateTextSorter(context),
};

export default plugin;
