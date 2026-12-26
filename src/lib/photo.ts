/** Pinapaliit ang litrato para magkasya sa Firestore (walang bayad na Storage). */
export async function shrinkPhoto(file: File, wide = false): Promise<string> {
  const img = await createImageBitmap(file);
  const ratio = wide ? 1.5 : 1;
  const w = Math.min(img.width, img.height * ratio), h = w / ratio, scale = Math.min(1, (wide ? 1280 : 480) / w);
  const c = document.createElement('canvas'); c.width = Math.round(w * scale); c.height = Math.round(h * scale);
  c.getContext('2d')!.drawImage(img, (img.width - w) / 2, (img.height - h) / 2, w, h, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.75);
}
