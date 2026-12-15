import {
  findContentImage as findImage,
  resolveContentImage as resolveImage,
} from "virtual:content-images";

import { relativeContentAssetPath } from "./asset-path";

export function findContentImage(path: unknown) {
  const relativePath = relativeContentAssetPath(path);
  return relativePath ? findImage(relativePath) : undefined;
}

export function resolveContentImage(path: string) {
  return resolveImage(path);
}
