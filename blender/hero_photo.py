"""Model web untuk potret foto di hero: public/models/hero-photo.glb.

    blender --background --factory-startup --python-exit-code 1 --python blender/hero_photo.py

Dua lembar relief (foto tanpa helm dan foto berhelm) ditambah helm kaca. Warnanya tidak ikut
disimpan di sini: src/lib/portrait3d.js memakai hero-normal.webp dan hero-helmet.webp sebagai
tekstur. Kalau kedua gambar itu diganti, jalankan ulang skrip ini; letak kepala dan helmnya
dibaca dari siluet gambar. Bentuk reliefnya sama dengan ghost_helmet.py."""
import json
import math
import struct
import sys
from pathlib import Path

import bpy
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import ghost_helmet as ghost  # noqa: E402

PUBLIC = HERE.parent / 'public'
WIDTH, HEIGHT = 1284, 2046  # ukuran foto di situs; satuan semua angka di bawah
PIVOT = np.array([650.0, 640.0, 50.0])  # sumbu putar badan; sama dengan di portrait3d.js
FAR = 4.0 * WIDTH  # jarak kamera; sama dengan DIST di portrait3d.js
STEP = 24  # jarak titik lembar relief
HELMET_DEPTH = 0.5  # 1 = setebal helm aslinya; lebih pipih supaya gambar di sisinya tidak tertarik


def read_alpha(name):
    """Siluet gambar, diperkecil ke WIDTH x HEIGHT."""
    image = bpy.data.images.load(str(PUBLIC / 'images' / name))
    image.scale(WIDTH, HEIGHT)
    return ghost.read_pixels(image)[..., 3]


def world(points):
    """Foto (x, y ke bawah, z ke penonton) -> ruang model. Dilihat dari depan letaknya tidak berubah."""
    near = (FAR - (points[:, 2] - PIVOT[2])) / FAR
    return np.c_[(points[:, 0] - PIVOT[0]) * near, (PIVOT[1] - points[:, 1]) * near, points[:, 2] - PIVOT[2]]


def normals(points, triangles):
    a, b, c = (points[triangles[:, i]] for i in range(3))
    face = np.cross(b - a, c - a)
    out = np.zeros_like(points)
    for i in range(3):
        np.add.at(out, triangles[:, i], face)
    return out / np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-9)


def triangles_of(faces):
    """Segi empat -> dua segitiga."""
    return np.array([t for f in faces for t in ((f[0], f[1], f[2]), (f[0], f[2], f[3]))[:len(f) - 2]])


def sheet(depth, bottom):
    """Lembar foto dengan kedalaman `depth(x, y)`."""
    x, y = np.meshgrid(np.linspace(0, WIDTH, WIDTH // STEP + 1), np.linspace(0, bottom, round(bottom / STEP) + 1))
    x, y = x.ravel(), y.ravel()
    points = world(np.c_[x, y, depth(x, y)])
    triangles = triangles_of(ghost.grid_faces(round(bottom / STEP) + 1, WIDTH // STEP + 1))[:, ::-1]
    return points, normals(points, triangles), np.c_[x / WIDTH, y / HEIGHT], triangles


class Shell(ghost.Shell):
    def seam(self, *line, sides=4, **options):
        return super().seam(*line, sides=sides, **options)


class Helmet:
    """Helm kaca yang pas dengan siluet helm di foto."""

    def __init__(self, alpha, head):
        solid = alpha > 0.5
        self.top = int(np.argmax(solid.any(1)))
        # Helm = bagian paling lebar di atas leher.
        rows = slice(self.top, int(head['chin']))
        span = np.array([np.flatnonzero(row)[[0, -1]] for row in solid[rows]])
        wide = np.ptp(span, axis=1)
        middle = span[np.argmax(wide)]
        self.x, self.half = middle.mean(), wide.max() / 2
        self.low = head['chin'] + 0.035 * (head['chin'] - head['top'])  # bibir bawah, di bawah dagu
        self.shell = Shell((self.low - self.top) / (2 * self.half))
        print(f'helm: x {self.x:.0f}, lebar {2 * self.half:.0f}, y {self.top} - {self.low:.0f}')

    def depth(self, x, y):
        v = np.clip((y - self.top) / (self.low - self.top), 0, 1)
        side, reach = self.shell.profile(v, 0.48, 1.0, 0.70), self.shell.profile(v, 0.60, 1.17, 1.00)
        across = np.abs(x - self.x) / (self.half * np.maximum(side, 1e-3))
        inside = (y > self.top) & (y < self.low + 20)
        return np.where(inside, HELMET_DEPTH * self.half * reach * np.clip(1 - across ** 2.3, 0, 1) ** 0.75, 0)

    def place(self, points):
        """Ruang Shell (x kanan, y menjauh, z ke atas; setengah lebar = 1) -> ruang model."""
        p = np.asarray(points) * self.half
        return world(np.c_[self.x + p[:, 0], (self.top + self.low) / 2 - p[:, 2], -p[:, 1]])

    def glass(self, rows=34, cols=73):
        """Satu permukaan mulus. uv = (sudut, ketinggian), dipakai garis pindai di shader."""
        theta = np.linspace(-math.pi, math.pi, cols)
        v = np.linspace(0.0005, 1, rows)[:, None] ** 1.35 * self.shell.rim(theta)
        points = self.place(self.shell.at(theta, v).reshape(-1, 3))
        triangles = triangles_of(ghost.grid_faces(rows, cols))[:, ::-1]
        uv = np.c_[np.tile(theta / (2 * math.pi) + 0.5, rows), v.ravel()]
        return points, normals(points, triangles), uv, triangles

    def lines(self):
        """Garis cetakan: bukaan visor, bibir, engsel, ventilasi."""
        points, faces, start = [], [], 0
        for part, quads, moulded in self.shell.parts():
            if not moulded:
                continue
            points.append(part)
            faces += [tuple(start + i for i in quad) for quad in quads]
            start += len(part)
        points, triangles = self.place(np.vstack(points)), triangles_of(faces)
        out = normals(points, triangles)
        uv = np.c_[np.full(len(points), 0.5), np.clip((PIVOT[1] - points[:, 1] - self.top) / (self.low - self.top), 0, 1)]
        return points, out, uv, triangles


def write_glb(path, meshes):
    """GLB terkuantisasi (KHR_mesh_quantization): 16 byte per titik, dibaca readModel() di portrait3d.js."""
    scale = max(np.abs(mesh[0]).max() for mesh in meshes.values())
    gltf = {'asset': {'version': '2.0', 'generator': 'blender/hero_photo.py'},
            'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'],
            'scene': 0, 'scenes': [{'nodes': list(range(len(meshes)))}],
            'nodes': [], 'meshes': [], 'accessors': [], 'bufferViews': []}
    blob = b''
    for name, (position, normal, uv, triangles) in meshes.items():
        assert len(position) < 65536, name
        vertex = np.zeros(len(position), np.dtype([('p', '<i2', 4), ('n', 'i1', 4), ('t', '<u2', 2)]))
        vertex['p'][:, :3] = np.round(position / scale * 32767)
        vertex['n'][:, :3] = np.round(normal * 127)
        vertex['t'] = np.round(np.clip(uv, 0, 1) * 65535)
        view, first = len(gltf['bufferViews']), len(gltf['accessors'])
        for content, target in ((vertex.tobytes(), 34962), (triangles.astype('<u2').tobytes(), 34963)):
            entry = {'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(content), 'target': target}
            gltf['bufferViews'].append({**entry, 'byteStride': 16} if target == 34962 else entry)
            blob += content + b'\0' * (-len(content) % 4)
        shared = {'bufferView': view, 'count': len(vertex), 'normalized': True}
        gltf['accessors'] += [
            {**shared, 'byteOffset': 0, 'componentType': 5122, 'type': 'VEC3',
             'min': vertex['p'][:, :3].min(0).tolist(), 'max': vertex['p'][:, :3].max(0).tolist()},
            {**shared, 'byteOffset': 8, 'componentType': 5120, 'type': 'VEC3'},
            {**shared, 'byteOffset': 12, 'componentType': 5123, 'type': 'VEC2'},
            {'bufferView': view + 1, 'count': triangles.size, 'componentType': 5123, 'type': 'SCALAR'}]
        attributes = {key: first + i for i, key in enumerate(('POSITION', 'NORMAL', 'TEXCOORD_0'))}
        gltf['nodes'].append({'name': name, 'mesh': len(gltf['meshes']), 'scale': [float(scale / WIDTH)] * 3})
        gltf['meshes'].append({'name': name, 'primitives': [{'attributes': attributes, 'indices': first + 3}]})
        print(f'{name}: {len(vertex)} titik, {len(triangles)} segitiga')
    gltf['buffers'] = [{'byteLength': len(blob)}]
    text = json.dumps(gltf, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    path.write_bytes(struct.pack('<4sII', b'glTF', 2, 28 + len(text) + len(blob)) + struct.pack('<I4s', len(text), b'JSON') + text
                     + struct.pack('<I4s', len(blob), b'BIN\0') + blob)
    print(f'{path.name}: {path.stat().st_size / 1024:.0f} KB')


def main():
    face = read_alpha('hero-normal.webp')
    found = ghost.find_head(face)  # satuannya PLANE_HEIGHT, titik nol di tengah foto
    unit = ghost.PLANE_HEIGHT / HEIGHT
    head = {'top': HEIGHT / 2 - found.top / unit, 'chin': HEIGHT / 2 - found.chin / unit}
    helmet = Helmet(read_alpha('hero-helmet.webp'), head)
    bottom = int(np.flatnonzero((face > 0.5).any(1))[-1]) + 1

    def relief(x, y):
        weight = ghost.relief_weights((x - WIDTH / 2) * unit, (HEIGHT / 2 - y) * unit, found)
        return weight * ghost.RELIEF * found.half / unit

    def chest(x, y):  # tanpa wajah: di foto berhelm, wajahnya ada di dalam helm
        return relief(x, np.maximum(y, head['chin'] + 0.06 * HEIGHT))

    write_glb(PUBLIC / 'models' / 'hero-photo.glb', {
        'Photo': sheet(relief, bottom),
        'Worn': sheet(lambda x, y: np.maximum(chest(x, y), helmet.depth(x, y)), bottom),
        'Ghost': helmet.glass(),
        'Lines': helmet.lines(),
    })


if __name__ == '__main__':
    main()
