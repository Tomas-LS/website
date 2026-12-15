declare module "virtual:content-images" {
  export function findContentImage(path: string): string | undefined;
  export function resolveContentImage(path: string): string;
}
