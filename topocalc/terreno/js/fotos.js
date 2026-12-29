/* Fotos: se reducen a 1600 px y se guardan como WebP (JPEG si el navegador no genera WebP). */
export async function comprimir(archivo, max = 1600) {
  const bmp = await createImageBitmap(archivo, { imageOrientation: 'from-image' });
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
  return new Promise((ok, mal) => c.toBlob(b => b ? ok(b) : mal(new Error('No se pudo procesar la foto.')), 'image/webp', 0.8));
}
