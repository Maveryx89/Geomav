// Pone el ícono y los datos de versión en el .exe sin usar wine (wine falla en este entorno).
// Equivale al paso "rcedit" de electron-builder, que aquí va desactivado con signAndEditExecutable:false.
const fs = require('fs');
const { NtExecutable, NtExecutableResource, Resource, Data } = require('resedit');

const exe = process.argv[2];
const ico = process.argv[3];
const pkg = require('../package.json');
const [ma, mi, pa] = pkg.version.split('.').map(Number);

const bin = fs.readFileSync(exe);
const ne = NtExecutable.from(bin);
const res = NtExecutableResource.from(ne);

// Ícono
const iconFile = Data.IconFile.from(fs.readFileSync(ico));
Resource.IconGroupEntry.replaceIconsForResource(res.entries, 1, 1033,
  iconFile.icons.map(i => i.data));

// Versión y textos
const vis = Resource.VersionInfo.fromEntries(res.entries);
const vi = vis.length ? vis[vis.length - 1] : Resource.VersionInfo.createEmpty();
res.entries = res.entries.filter(e => e.type !== 16);   // quita los datos de versión de Electron
vi.lang = 1033;
vi.setFileVersion(ma, mi, pa, 0, 1033);
vi.setProductVersion(ma, mi, pa, 0, 1033);
vi.setStringValues({ lang: 1033, codepage: 1200 }, {
  FileDescription: pkg.description,
  ProductName: pkg.build.productName,
  CompanyName: 'GEOMAV SpA',
  LegalCopyright: pkg.build.copyright,
  InternalName: pkg.build.productName,
  OriginalFilename: pkg.build.productName + '.exe',
  FileVersion: pkg.version,
  ProductVersion: pkg.version
});
vi.outputToResourceEntries(res.entries);

res.outputResource(ne);
fs.writeFileSync(exe, Buffer.from(ne.generate()));
console.log('exe actualizado:', exe, '→', pkg.version);
