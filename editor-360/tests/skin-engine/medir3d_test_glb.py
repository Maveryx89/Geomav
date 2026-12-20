"""Caja .glb de prueba (copiada de medir3d_test.py)."""
import json, struct

def caja_glb(path, sx=10.0, sy=4.0, sz=6.0):
    """Caja sólida de sx × sy × sz metros, base en y=0, centrada en x/z."""
    x0, x1, z0, z1 = -sx / 2, sx / 2, -sz / 2, sz / 2
    caras = [  # 4 vértices por cara, normal hacia afuera
        ((x0, 0, z1), (x1, 0, z1), (x1, sy, z1), (x0, sy, z1), (0, 0, 1)),
        ((x1, 0, z0), (x0, 0, z0), (x0, sy, z0), (x1, sy, z0), (0, 0, -1)),
        ((x1, 0, z1), (x1, 0, z0), (x1, sy, z0), (x1, sy, z1), (1, 0, 0)),
        ((x0, 0, z0), (x0, 0, z1), (x0, sy, z1), (x0, sy, z0), (-1, 0, 0)),
        ((x0, sy, z1), (x1, sy, z1), (x1, sy, z0), (x0, sy, z0), (0, 1, 0)),
        ((x0, 0, z0), (x1, 0, z0), (x1, 0, z1), (x0, 0, z1), (0, -1, 0))]
    pos, nor, idx = [], [], []
    for c in caras:
        b = len(pos)
        for v in c[:4]: pos.append(v); nor.append(c[4])
        idx += [b, b + 1, b + 2, b, b + 2, b + 3]
    pb = b''.join(struct.pack('<3f', *v) for v in pos); nb = b''.join(struct.pack('<3f', *v) for v in nor)
    ib = b''.join(struct.pack('<H', i) for i in idx); ib += b'\0' * ((4 - len(ib) % 4) % 4)
    binb = pb + nb + ib
    gl = {"asset": {"version": "2.0"}, "scene": 0, "scenes": [{"nodes": [0]}], "nodes": [{"mesh": 0}],
          "meshes": [{"primitives": [{"attributes": {"POSITION": 0, "NORMAL": 1}, "indices": 2, "material": 0}]}],
          "materials": [{"pbrMetallicRoughness": {"baseColorFactor": [0.8, 0.6, 0.4, 1], "metallicFactor": 0, "roughnessFactor": 1}}],
          "buffers": [{"byteLength": len(binb)}],
          "bufferViews": [{"buffer": 0, "byteOffset": 0, "byteLength": len(pb), "target": 34962},
                          {"buffer": 0, "byteOffset": len(pb), "byteLength": len(nb), "target": 34962},
                          {"buffer": 0, "byteOffset": len(pb) + len(nb), "byteLength": len(idx) * 2, "target": 34963}],
          "accessors": [{"bufferView": 0, "componentType": 5126, "count": len(pos), "type": "VEC3", "min": [x0, 0, z0], "max": [x1, sy, z1]},
                        {"bufferView": 1, "componentType": 5126, "count": len(nor), "type": "VEC3"},
                        {"bufferView": 2, "componentType": 5123, "count": len(idx), "type": "SCALAR"}]}
    js = json.dumps(gl).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
    out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(binb)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(binb), 0x004E4942) + binb
    open(path, 'wb').write(out)
