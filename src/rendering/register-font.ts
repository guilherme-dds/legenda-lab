/** Font file chosen by the user. */
export type FontFile = { name: string; data: Blob };

/** Makes a font file available to canvases, on the page or inside a worker. */
export async function registerFont({ name, data }: FontFile): Promise<void> {
  const face = new FontFace(name, await data.arrayBuffer());
  await face.load();
  // Workers keep their fonts on the global scope, which the DOM types do not describe.
  const fonts =
    'document' in globalThis
      ? document.fonts
      : (globalThis as unknown as { fonts: FontFaceSet }).fonts;
  fonts.add(face);
}
