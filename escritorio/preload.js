// Puente mínimo entre la app de escritorio y el editor web.
const { ipcRenderer } = require('electron');

// Abre un tour .zip simulando que se arrastró sobre el editor (el editor ya sabe importar ZIP arrastrados).
ipcRenderer.on('abrir-zip', (ev, msg) => {
  const archivo = new File([msg.datos], msg.nombre, { type: 'application/zip' });
  const dt = new DataTransfer();
  dt.items.add(archivo);
  document.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
});
