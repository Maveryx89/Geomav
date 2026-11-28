// Pone el ícono y los datos de versión en el .exe sin necesitar Wine (sirve al compilar desde Linux o Windows).
const path = require('path');
const fs = require('fs');

exports.default = async function (ctx) {
  if (ctx.electronPlatformName !== 'win32') return;
  const ResEdit = await import('resedit');
  const { NtExecutable, NtExecutableResource, Resource, Data } = ResEdit.default || ResEdit;
  const info = ctx.packager.appInfo;
  const exe = path.join(ctx.appOutDir, info.productFilename + '.exe');
  const bin = NtExecutable.from(fs.readFileSync(exe), { ignoreCert: true });
  const res = NtExecutableResource.from(bin);

  const ico = Data.IconFile.from(fs.readFileSync(path.join(__dirname, '..', 'build', 'icon.ico')));
  const grupos = Resource.IconGroupEntry.fromEntries(res.entries);
  const id = grupos.length ? grupos[0].id : 1;
  const lang = grupos.length ? grupos[0].lang : 1033;
  Resource.IconGroupEntry.replaceIconsForResource(res.entries, id, lang, ico.icons.map(i => i.data));

  const vi = Resource.VersionInfo.fromEntries(res.entries)[0] || Resource.VersionInfo.createEmpty();
  const v = info.version.split('.').map(n => parseInt(n, 10) || 0);
  vi.setFileVersion(v[0], v[1], v[2], 0, 1033);
  vi.setProductVersion(v[0], v[1], v[2], 0, 1033);
  vi.setStringValues({ lang: 1033, codepage: 1200 }, {
    FileDescription: 'GEOMAV Tours 360',
    ProductName: 'GEOMAV Tours 360',
    CompanyName: 'GEOMAV SpA',
    LegalCopyright: '© 2026 GEOMAV SpA',
    OriginalFilename: info.productFilename + '.exe',
    InternalName: 'geomav-tours-360'
  });
  vi.outputToResourceEntries(res.entries);

  res.outputResource(bin);
  fs.writeFileSync(exe, Buffer.from(bin.generate()));
  console.log('  • ícono y versión aplicados a', path.basename(exe));
};
