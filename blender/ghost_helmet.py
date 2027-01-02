"""Ghost-helmet hero scene: a 2.5D portrait inside a transparent racing helmet.

Run it headless (builds the scene, saves a .blend, a preview .png and a Draco .glb):

    blender --background --factory-startup --python-exit-code 1 --python blender/ghost_helmet.py

or open it in Blender's Text Editor and press Run. It works in a scene of its own there, so
the file you have open is left alone. Options go after a lone "--":

    --image PATH    portrait; default: ./normal.webp, then art/normal.webp beside this script
    --depth PATH    greyscale depth map, white = near; replaces the procedural relief
    --glb PATH      default: ../public/models/ghost_helmet.glb
    --blend PATH    default: ghost_helmet.blend beside this script
    --render PATH   default: ghost_helmet.png beside this script

World axes: X right, Z up, and the camera looks along +Y, so "towards the viewer" is -Y.
Needs Blender 4.0 or newer; tested on 4.1, 4.5 and 5.2."""
import argparse
import math
import random
import sys
from contextlib import contextmanager
from dataclasses import dataclass
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

HERE = Path(__file__).resolve().parent
if HERE.is_file():  # a text block inside a .blend runs as "scene.blend/ghost_helmet.py"
    HERE = HERE.parent
NAME = 'Ghost_Helmet_Hero'
# 4.2 rewrote EEVEE and its material settings. Ask for the version, not for the property:
# 4.1 already has a few of the new names, without the rest.
EEVEE_NEXT = bpy.app.version >= (4, 2, 0)

# ------------------------------------------------------------------- settings

PLANE_HEIGHT = 2.0  # height of the portrait in world units; its centre is the origin
GRID = 80  # columns of the portrait mesh; rows follow from the aspect ratio
RELIEF = 0.62  # how far the face comes forward, as a fraction of half the head width

HELMET_WIDTH = 1.25  # helmet width / head width, so the shell clears hair and ears
HELMET_ASPECT = 1.19  # lowest allowed height / width; keeps the helmet from looking squat

PAPER = '#F9F9F7'
CONTOUR = '#DCDCD6'
CONTOUR_WIDTH = 0.0007  # fraction of the frame height

LENS = 85.0  # mm; a long lens from far away looks nearly orthographic
SENSOR = 36.0  # mm, along the tall side of the frame
RESOLUTION = (1296, 1728)
HELMET_IN_FRAME = 0.46  # helmet height / frame height
HEADROOM = 0.13  # space above the helmet / frame height

# Shares of the light; together they make 1, so the portrait keeps its true colours.
AMBIENT = 0.45
LIGHTS = (  # name, offset from the face, diameter, share
    ('Key', (-0.9, -3.0, 1.1), 2.2, 0.40),
    ('Fill', (1.6, -2.8, 0.1), 2.6, 0.15),
)

# Fresnel ramp: position (0 = facing the camera, 1 = edge-on), sRGB colour, alpha.
# White reads on skin and hair; the silver at the very edge reads on the off-white paper.
GLASS = (
    (0.00, '#FFFFFF', 0.005),
    (0.45, '#FFFFFF', 0.025),
    (0.72, '#F6F7F8', 0.14),
    (0.90, '#DADCE0', 0.42),
    (1.00, '#B8BCC2', 0.70),
)
EDGE_BOOST = 0.5  # moulded edges and seams catch more light than the thin shell


# ------------------------------------------------------------------- utilities

def rgba(code, alpha=1.0):
    """'#RRGGBB' -> linear RGBA, the space shader sockets expect."""
    srgb = [int(code[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return (*(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb), alpha)


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def new_object(name, data, scene):
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    return obj


def new_mesh(name, points, faces, smooth=True):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(np.asarray(points, float).tolist(), [], faces)
    # Mesh.use_auto_smooth is gone since 4.1; per-face smoothing works everywhere.
    mesh.polygons.foreach_set('use_smooth', [smooth] * len(mesh.polygons))
    mesh.update()
    return mesh


def new_material(name):
    """Material with an empty node tree."""
    material = bpy.data.materials.new(name)
    if bpy.app.version < (5, 0, 0):  # always on, and deprecated, from 5.0
        material.use_nodes = True
    material.node_tree.nodes.clear()
    return material, material.node_tree.nodes, material.node_tree.links


def principled(nodes, **inputs):
    """Principled BSDF. Sockets a Blender version does not have are skipped."""
    node = nodes.new('ShaderNodeBsdfPrincipled')
    for name, value in inputs.items():
        socket = node.inputs.get(name.replace('_', ' '))
        if socket is not None:
            socket.default_value = value
    return node


def set_blending(material, mode):
    """'CLIP' / 'HASHED' write depth; 'BLEND' is real glass-like layering."""
    if EEVEE_NEXT:
        material.surface_render_method = 'BLENDED' if mode == 'BLEND' else 'DITHERED'
        material.use_transparency_overlap = True
    else:
        material.blend_method = mode
        material.shadow_method = 'NONE' if mode == 'BLEND' else 'HASHED'
        material.show_transparent_back = True


# ------------------------------------------------------------------- scene

def fresh_scene():
    """An empty scene. Never touches other scenes of a file that is open in the UI."""
    if bpy.app.background and not bpy.data.filepath:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        scene = bpy.context.scene
    else:
        previous = bpy.data.scenes.get(NAME)
        scene = bpy.data.scenes.new(NAME)
        bpy.context.window.scene = scene
        if previous:
            for obj in list(previous.collection.all_objects):
                bpy.data.objects.remove(obj)
            bpy.data.scenes.remove(previous)
    scene.name = NAME
    return scene


def setup_render(scene):
    engines = bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items.keys()
    for engine in ('BLENDER_EEVEE_NEXT', 'BLENDER_EEVEE'):  # the first name is 4.2 to 4.5 only
        try:
            scene.render.engine = engine
            break
        except TypeError:
            continue
    else:
        raise RuntimeError(f'EEVEE not found, engines: {list(engines)}')
    scene.eevee.taa_render_samples = 64
    scene.render.resolution_x, scene.render.resolution_y = RESOLUTION
    scene.render.image_settings.file_format = 'PNG'
    # Standard, not AgX/Filmic: the portrait and the paper colour must come out unchanged.
    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.look = 'None'


# ------------------------------------------------------------------- 1. portrait image

def read_pixels(image):
    """Image -> float array (rows, columns, RGBA), first row at the top."""
    width, height = image.size
    pixels = np.empty(width * height * 4, np.float32)
    image.pixels.foreach_get(pixels)
    return pixels.reshape(height, width, 4)[::-1]


def flood(seeds, allowed):
    """Grow `seeds` through `allowed`, four-connected."""
    region = seeds & allowed
    while True:
        grown = region.copy()
        grown[1:] |= region[:-1]
        grown[:-1] |= region[1:]
        grown[:, 1:] |= region[:, :-1]
        grown[:, :-1] |= region[:, 1:]
        grown &= allowed
        if (grown == region).all():
            return region
        region = grown


def key_background(pixels, tolerance=0.045, size=420):
    """Alpha for a picture without one: remove the plain backdrop that touches its border.

    Good enough for a clean studio backdrop. White clothes or loose hair deserve a proper
    cut-out from an image editor."""
    step = max(1, min(pixels.shape[:2]) // size)
    rows, cols = pixels.shape[0] // step, pixels.shape[1] // step
    small = pixels[:rows * step, :cols * step, :3].reshape(rows, step, cols, step, 3).mean((1, 3))
    backdrop = np.median(np.concatenate([small[0], small[:rows // 4, 0], small[:rows // 4, -1]]), 0)
    plain = np.abs(small - backdrop).max(-1) < tolerance
    border = np.zeros_like(plain)
    border[0] = border[:, 0] = border[:, -1] = True
    subject = ~flood(border, plain)

    # Thin lines and loose shapes in the backdrop: shave, keep what stands on the bottom edge.
    def shrink(mask, times):
        for _ in range(times):
            edge = np.pad(mask, 1, mode='edge')
            mask = mask & edge[:-2, 1:-1] & edge[2:, 1:-1] & edge[1:-1, :-2] & edge[1:-1, 2:]
        return mask
    ground = np.zeros_like(plain)
    ground[-1, cols // 3:-cols // 3] = True
    core = flood(ground, shrink(subject, 2))
    subject = subject & ~shrink(~core, 3)

    # Back to full size, with a soft edge.
    y = np.clip((np.arange(pixels.shape[0]) + 0.5) / step - 0.5, 0, rows - 1)
    x = np.clip((np.arange(pixels.shape[1]) + 0.5) / step - 0.5, 0, cols - 1)
    y0, x0 = np.minimum(y.astype(int), rows - 2), np.minimum(x.astype(int), cols - 2)
    fy, fx, mask = (y - y0)[:, None], x - x0, subject.astype(np.float32)
    top = mask[y0][:, x0] * (1 - fx) + mask[y0][:, x0 + 1] * fx
    low = mask[y0 + 1][:, x0] * (1 - fx) + mask[y0 + 1][:, x0 + 1] * fx
    return smoothstep(0.4, 0.8, top * (1 - fy) + low * fy)


def load_portrait(path):
    """-> (image with transparency, its alpha as an array)."""
    image = bpy.data.images.load(str(path))
    pixels = read_pixels(image)
    if pixels[..., 3].min() < 0.5:
        image.pack()
        return image, pixels[..., 3]

    print(f'{path.name} has no transparency; removing its plain backdrop')
    pixels = pixels.copy()
    pixels[..., 3] = key_background(pixels)
    cut = bpy.data.images.new(f'{path.stem}_cut', image.size[0], image.size[1], alpha=True)
    cut.pixels.foreach_set(np.ascontiguousarray(pixels[::-1], np.float32).ravel())
    cut.pack()
    bpy.data.images.remove(image)
    return cut, pixels[..., 3]


@dataclass
class Head:
    """The head in world units, measured on the portrait plane."""
    x: float
    top: float
    chin: float
    half: float  # half the width, ears and hair included

    @property
    def middle(self):
        return (self.top + self.chin) / 2

    @property
    def height(self):
        return self.top - self.chin


def find_head(alpha):
    """Read the head off the silhouette: top of the hair, widest row, and the neck below it."""
    rows, cols = alpha.shape
    solid = alpha > 0.5
    width = solid.sum(1).astype(float)
    top = int(np.argmax(width > 0.02 * cols))
    # The neck is the clearest waist of the silhouette: narrow, with something wider on both sides.
    above = np.maximum.accumulate(width)
    below = np.maximum.accumulate(width[::-1])[::-1]
    waist = np.minimum(above, below) / np.maximum(width, 1)
    waist[:top + rows // 16] = 0
    neck = int(np.argmax(waist))
    if waist[neck] < 1.15:
        raise ValueError('No neck found; use a front-facing portrait with head and shoulders on a clear background.')
    broadest = top + int(np.argmax(width[top:neck]))
    span = np.flatnonzero(solid[broadest])
    # The jaw hides the top of the neck, so the chin sits a little below the narrowest row.
    chin = neck + 0.12 * width[broadest]

    unit = PLANE_HEIGHT / rows
    head = Head(x=((span[0] + span[-1]) / 2 - cols / 2) * unit, top=(rows / 2 - top) * unit,
                chin=(rows / 2 - chin) * unit, half=width[broadest] / 2 * unit)
    print(f'head: {head}')
    return head


# ------------------------------------------------------------------- 2. relief

def relief_weights(x, z, head):
    """Procedural depth, 0..1: a domed head with a nose, on a flatter, rounded chest."""
    across, up = (x - head.x) / (head.half * 1.04), (z - head.middle) / (head.height * 0.54)
    face = 0.86 * np.clip(1 - across ** 2 - up ** 2, 0, 1) ** 0.7
    nose = 0.14 * np.exp(-(across / 0.17) ** 2 - ((up + 0.16) / 0.2) ** 2)
    shoulder = 2.4 * head.half
    chest = 0.42 * np.sqrt(np.clip(1 - ((x - head.x) / shoulder) ** 2, 0, 1))
    chest *= smoothstep(head.chin + 0.25 * head.height, head.chin - 0.35 * head.height, z)
    # Smooth maximum, so the jaw flows into the neck without a crease.
    k = 14.0
    return np.clip(np.log(np.exp(k * (face + nose)) + np.exp(k * chest) - 1) / k, 0, 1)


def add_portrait(scene, image, head, depth_path=None):
    """Image as a plane: XZ grid facing the camera, unlit-looking, with alpha and relief."""
    width = PLANE_HEIGHT * image.size[0] / image.size[1]
    rows = round(GRID * PLANE_HEIGHT / width)
    u, v = np.meshgrid(np.linspace(0, 1, GRID + 1), np.linspace(0, 1, rows + 1))
    x, z = ((u - 0.5) * width).ravel(), ((v - 0.5) * PLANE_HEIGHT).ravel()
    faces = grid_faces(rows + 1, GRID + 1)
    mesh = new_mesh('Portrait', np.stack([x, np.zeros_like(x), z], -1), faces)
    corner = np.empty(len(mesh.loops), int)
    mesh.loops.foreach_get('vertex_index', corner)
    mesh.uv_layers.new(name='UVMap').data.foreach_set('uv', np.stack([u.ravel(), v.ravel()], -1)[corner].ravel())
    portrait = new_object('Portrait', mesh, scene)

    # The group is always there to paint on; a depth map brings its own shape and skips it.
    group = portrait.vertex_groups.new(name='Face_Relief')
    for index, weight in enumerate(relief_weights(x, z, head)):
        if weight > 1e-3:
            group.add([index], float(weight), 'REPLACE')
    relief = portrait.modifiers.new('Relief', 'DISPLACE')
    relief.direction, relief.mid_level = 'NORMAL', 0.0  # normals face the camera
    relief.strength = RELIEF * head.half
    if depth_path:
        texture = bpy.data.textures.new('Depth', 'IMAGE')
        texture.image = bpy.data.images.load(str(depth_path))
        texture.image.colorspace_settings.name = 'Non-Color'
        texture.image.pack()
        texture.extension = 'EXTEND'
        relief.texture, relief.texture_coords, relief.uv_layer = texture, 'UV', 'UVMap'
    else:
        relief.vertex_group = group.name

    material, nodes, links = new_material('Portrait')
    picture = nodes.new('ShaderNodeTexImage')
    picture.image, picture.extension = image, 'EXTEND'
    shader = principled(nodes, Roughness=0.85, Specular_IOR_Level=0.1)
    links.new(picture.outputs['Color'], shader.inputs['Base Color'])
    links.new(picture.outputs['Alpha'], shader.inputs['Alpha'])
    links.new(shader.outputs[0], nodes.new('ShaderNodeOutputMaterial').inputs['Surface'])
    set_blending(material, 'HASHED')
    mesh.materials.append(material)
    return portrait


# ------------------------------------------------------------------- 3. helmet
#
# The shell is described by two numbers: theta, the angle around the head (0 = straight
# ahead, + = image right), and v, the way down from the crown (0) to the chin rim (1).
# Every part, from the visor to the hinges, is placed with those two, so changing the
# profile below keeps them all attached. Half the helmet width is 1 here.

def grid_faces(rows, cols, wrap=False):
    """Quads of a (rows x cols) point grid; `wrap` joins the last column to the first."""
    return [(r * cols + c, r * cols + (c + 1) % cols, (r + 1) * cols + (c + 1) % cols, (r + 1) * cols + c)
            for r in range(rows - 1) for c in range(cols if wrap else cols - 1)]


class Shell:
    SQUARE = 2 / 2.3  # < 1 = a little boxier than an ellipse, seen from above

    def __init__(self, aspect):
        self.tall = 2 * aspect

    @staticmethod
    def profile(v, peak, size, low):
        """Radius at v: a dome down to `peak`, then tapering to `low` at the rim."""
        dome = np.sqrt(1 - np.clip((peak - v) / peak, 0, 1) ** 2.1)
        return size * dome - (size - low) * np.clip((v - peak) / (1 - peak), 0, 1) ** 2

    def skin(self, theta, v):
        sin, cos = np.sin(theta), np.cos(theta)
        side = self.profile(v, 0.48, 1.0, 0.70)
        reach = np.where(cos > 0, self.profile(v, 0.60, 1.17, 1.00), self.profile(v, 0.46, 1.31, 0.99))
        return np.stack([side * np.sign(sin) * np.abs(sin) ** self.SQUARE,
                         -reach * np.sign(cos) * np.abs(cos) ** self.SQUARE,
                         (0.5 - v) * self.tall], -1)

    def normal(self, theta, v, e=2e-3):
        across = self.skin(theta + e, v) - self.skin(theta - e, v)
        down = self.skin(theta, v + e) - self.skin(theta, v - e)
        n = np.cross(down, across)
        return n / np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-9)

    def at(self, theta, v, lift=0.0):
        """Points on the shell, raised outwards by `lift`."""
        theta, v, lift = np.broadcast_arrays(np.asarray(theta, float), np.asarray(v, float), np.asarray(lift, float))
        return self.skin(theta, v) + self.normal(theta, v) * lift[..., None]

    @staticmethod
    def rim(theta):
        """v of the lower rim: lowest at the chin, higher below the ears."""
        return 1 - 0.15 * smoothstep(0.0, 1.45, np.abs(theta))

    # Each part returns (points, faces, edge), edge = 1 for moulded details.

    def body(self, rows=44, cols=112):
        theta = np.linspace(-math.pi, math.pi, cols, endpoint=False)
        t = np.linspace(0, 1, rows + 1)[1:, None] ** 1.35  # denser at the crown
        points = self.at(theta, t * self.rim(theta)).reshape(-1, 3)
        faces = [tuple(reversed(f)) for f in grid_faces(rows, cols, wrap=True)]
        crown = len(points)
        faces += [(crown, c, (c + 1) % cols) for c in range(cols)]
        return np.vstack([points, [[0, 0, self.tall / 2]]]), faces, 0.0

    def visor(self, rows=34, cols=72, side=math.radians(82), lift=0.04, bend=0.03):
        """A raised sheet with rounded borders: the bent borders are what draws its outline.
        It stands off at the front and sinks into the shell at the hinges."""
        def spread(n):  # parameter with extra rows near both ends, where the sheet bends
            s = np.linspace(-1, 1, n)
            return np.sign(s) * (1 - (1 - np.abs(s)) ** 1.9)
        theta, down = np.meshgrid(spread(cols) * side, (spread(rows) + 1) / 2)
        turn = np.abs(theta / side)
        top = 0.355 + 0.035 * turn ** 4
        low = 0.675 - 0.10 * turn ** 2.5
        v = top + (low - top) * down
        inset = np.minimum(np.minimum(v - top, low - v) * self.tall, side - np.abs(theta))
        rise = np.sqrt(1 - (1 - np.clip(inset / bend, 0, 1)) ** 2)
        faces = [tuple(reversed(f)) for f in grid_faces(rows, cols)]
        lift = lift * (1 - 0.85 * smoothstep(0.55, 1.0, turn))
        return self.at(theta, v, 0.004 + lift * rise).reshape(-1, 3), faces, 0.0

    def seam(self, theta, v, radius, closed, lift=0.0, sides=6):
        """A thin moulded bead that follows a line on the shell."""
        centre, out = self.at(theta, v, lift), self.normal(theta, v)
        along = np.roll(centre, -1, 0) - np.roll(centre, 1, 0) if closed else np.gradient(centre, axis=0)
        side = np.cross(along, out)
        side /= np.maximum(np.linalg.norm(side, axis=1, keepdims=True), 1e-9)
        turn = np.linspace(0, 2 * math.pi, sides, endpoint=False)[:, None, None]
        ends = np.ones(len(centre)) if closed else np.sqrt(np.sin(np.linspace(0.02, math.pi - 0.02, len(centre))))
        ring = centre + radius * ends[:, None] * (np.cos(turn) * out + np.sin(turn) * side)
        points = ring.transpose(1, 0, 2).reshape(-1, 3)
        count = len(centre)
        faces = [(a * sides + s, a * sides + (s + 1) % sides, b * sides + (s + 1) % sides, b * sides + s)
                 for a, b in ((i, (i + 1) % count) for i in range(count if closed else count - 1)) for s in range(sides)]
        return points, faces, 1.0

    def parts(self):
        yield self.body()
        yield self.visor()

        around = np.linspace(-math.pi, math.pi, 140, endpoint=False)
        yield self.seam(around, self.rim(around), 0.013, True)
        yield self.seam(around, self.rim(around) - 0.030, 0.005, True)

        # Eye opening behind the visor: a rounded rectangle.
        turn = np.linspace(0, 2 * math.pi, 140, endpoint=False)
        box = lambda a: np.sign(a) * np.abs(a) ** 0.42
        yield self.seam(1.16 * box(np.cos(turn)), 0.520 - 0.03 * np.cos(turn) ** 2 + 0.105 * box(np.sin(turn)), 0.005, True)

        for side in (-1, 1):
            # Cheek line: from below the ear down to the corner of the chin bar.
            t = np.linspace(0, 1, 40)
            yield self.seam(side * (1.42 - 0.86 * t), 0.655 + 0.20 * t ** 1.5, 0.006, False)
            # Visor hinge: a stack of rings that makes a screw head.
            circle = np.linspace(0, 2 * math.pi, 28, endpoint=False)
            for radius, lift in ((0.080, 0.014), (0.056, 0.030), (0.028, 0.036)):
                yield self.seam(side * 1.47 + radius * np.cos(circle), 0.465 + radius / self.tall * np.sin(circle), 0.009, True, lift)
            # Crown vent: a slim oval.
            yield self.seam(side * 0.85 + 0.20 * np.cos(circle), 0.120 + 0.030 * np.sin(circle), 0.005, True, 0.004)


def add_helmet(scene, head, camera_at):
    """`Helmet_Reveal`: one mesh, one material, origin in the middle of the helmet."""
    half = head.half * HELMET_WIDTH
    tall = max(head.height * 1.10, 2 * half * HELMET_ASPECT)
    bottom = head.chin - 0.06 * head.height
    shell = Shell(tall / (2 * half))

    points, faces, edge = [], [], []
    for part, quads, moulded in shell.parts():
        start = sum(map(len, points))
        points.append(part)
        edge.append(np.full(len(part), moulded))
        faces += [tuple(start + i for i in quad) for quad in quads]
    mesh = new_mesh('Helmet_Reveal', np.vstack(points) * half, faces)
    mesh.attributes.new('glass_edge', 'FLOAT', 'POINT').data.foreach_set('value', np.concatenate(edge).astype(np.float32))

    helmet = new_object('Helmet_Reveal', mesh, scene)
    helmet.location = (head.x, 0, bottom + tall / 2)
    helmet.visible_shadow = False
    # One slider for the whole reveal. It is read by the shader and exported as userData.reveal.
    helmet['reveal'] = 1.0
    helmet.id_properties_ui('reveal').update(min=0.0, max=1.0, description='Helmet opacity')

    material, ramp = glass_material()
    mesh.materials.append(material)
    bake_fresnel(helmet, ramp, camera_at)
    return helmet


# ------------------------------------------------------------------- 4. glass

def glass_material():
    """Layer Weight -> ColorRamp -> Principled: clear in the middle, silver at the edges."""
    material, nodes, links = new_material('Ghost_Glass')
    # Facing, not the Fresnel output: that one turns solid on back faces (total internal
    # reflection), and through a transparent shell the back faces are always visible.
    facing = nodes.new('ShaderNodeLayerWeight')
    facing.inputs['Blend'].default_value = 0.5  # = 1 - |N.V|, which bake_fresnel repeats
    edge = nodes.new('ShaderNodeAttribute')
    edge.attribute_name = 'glass_edge'
    boost = nodes.new('ShaderNodeMath')
    boost.operation, boost.use_clamp = 'MULTIPLY_ADD', True
    boost.inputs[1].default_value = EDGE_BOOST
    links.new(edge.outputs['Fac'], boost.inputs[0])
    links.new(facing.outputs['Facing'], boost.inputs[2])

    ramp = nodes.new('ShaderNodeValToRGB')
    stops = ramp.color_ramp.elements
    while len(stops) < len(GLASS):
        stops.new(0.5)
    for stop, (position, color, alpha) in zip(stops, GLASS):
        stop.position, stop.color = position, rgba(color, alpha)
    links.new(boost.outputs[0], ramp.inputs['Fac'])

    reveal = nodes.new('ShaderNodeAttribute')
    reveal.attribute_type, reveal.attribute_name = 'OBJECT', 'reveal'
    opacity = nodes.new('ShaderNodeMath')
    opacity.operation = 'MULTIPLY'
    links.new(ramp.outputs['Alpha'], opacity.inputs[0])
    links.new(reveal.outputs['Fac'], opacity.inputs[1])

    shader = principled(nodes, Roughness=0.08, IOR=1.45)
    links.new(ramp.outputs['Color'], shader.inputs['Base Color'])
    links.new(opacity.outputs[0], shader.inputs['Alpha'])
    links.new(shader.outputs[0], nodes.new('ShaderNodeOutputMaterial').inputs['Surface'])
    set_blending(material, 'BLEND')
    return material, ramp.color_ramp


def bake_fresnel(helmet, ramp, camera_at):
    """Store the same glass, seen from the hero camera in the studio light, as vertex
    colours for the web. It holds for small turns; the rim is painted on, not recomputed."""
    mesh = helmet.data
    count = len(mesh.vertices)
    points, normals, edge = np.empty(count * 3), np.empty(count * 3), np.empty(count)
    mesh.vertices.foreach_get('co', points)
    mesh.vertices.foreach_get('normal', normals)
    mesh.attributes['glass_edge'].data.foreach_get('value', edge)
    view = np.asarray(camera_at) - np.asarray(helmet.location) - points.reshape(-1, 3)
    view /= np.linalg.norm(view, axis=1, keepdims=True)
    normals = normals.reshape(-1, 3)
    cosine = (view * normals).sum(1)
    facing = 1 - np.abs(cosine)
    normals *= np.where(cosine < 0, -1, 1)[:, None]  # the side you see of a back face
    light = np.full(count, AMBIENT)
    for _, offset, _, share in LIGHTS:
        light += share * np.clip(normals @ (np.array(offset) / math.hypot(*offset)), 0, 1)
    colors = np.array([ramp.evaluate(f) for f in np.clip(facing + EDGE_BOOST * edge, 0, 1)], np.float32)
    colors[:, :3] *= light[:, None]
    layer = mesh.color_attributes.new('Fresnel', 'FLOAT_COLOR', 'POINT')
    layer.data.foreach_set('color', colors.ravel())
    mesh.color_attributes.active_color = layer
    mesh.color_attributes.render_color_index = list(mesh.color_attributes).index(layer)


# ------------------------------------------------------------------- 5. background

def emission_material(name, color):
    material, nodes, links = new_material(name)
    glow = nodes.new('ShaderNodeEmission')
    glow.inputs['Color'].default_value = rgba(color)
    links.new(glow.outputs[0], nodes.new('ShaderNodeOutputMaterial').inputs['Surface'])
    return material


def add_background(scene, camera_at, frame_height):
    """Off-white paper with nested contour lines, like a height map."""
    world = bpy.data.worlds.new('Studio')
    scene.world = world
    if bpy.app.version < (5, 0, 0):
        world.use_nodes = True
    sky = next((n for n in world.node_tree.nodes if n.type == 'BACKGROUND'), None)
    if sky is None:
        sky = world.node_tree.nodes.new('ShaderNodeBackground')
        world.node_tree.links.new(sky.outputs[0], world.node_tree.nodes.new('ShaderNodeOutputWorld').inputs['Surface'])
    sky.inputs['Color'].default_value = (1, 1, 1, 1)
    sky.inputs['Strength'].default_value = AMBIENT

    depth = 1.0  # behind the portrait
    reach = (depth - camera_at[1]) / -camera_at[1]  # the frame grows with distance
    high = frame_height * reach / 2
    wide = high * RESOLUTION[0] / RESOLUTION[1]
    size = 3 * high
    paper = new_mesh('Backdrop', [(-size, 0, -size), (size, 0, -size), (size, 0, size), (-size, 0, size)], [(0, 1, 2, 3)], False)
    paper.materials.append(emission_material('Paper', PAPER))
    new_object('Backdrop', paper, scene).location = (camera_at[0], depth + 0.02, camera_at[2])

    curve = bpy.data.curves.new('Contours', 'CURVE')
    curve.dimensions, curve.resolution_u = '3D', 24
    curve.bevel_depth, curve.bevel_resolution = CONTOUR_WIDTH * frame_height, 1
    curve.materials.append(emission_material('Contour', CONTOUR))
    rng = random.Random(7)
    # Hills, in frame units (-1..1): centre, first radius, number of rings.
    for hill_x, hill_z, radius, rings in ((-1.0, 0.78, 0.24, 4), (1.0, 0.22, 0.24, 4), (-1.1, -0.42, 0.24, 3)):
        waves = [(k, rng.uniform(0.10, 0.20) / k ** 0.6, rng.uniform(0, math.tau)) for k in (2, 3, 5)]
        for ring in range(rings):
            spline = curve.splines.new('BEZIER')
            spline.use_cyclic_u = True
            spline.bezier_points.add(15)
            for i, point in enumerate(spline.bezier_points):
                a = math.tau * i / 16
                # The same waves on every ring, drifting a little: lines stay nested.
                r = radius * (1 + 0.55 * ring) * (1 + sum(w * math.sin(k * a + p + 0.16 * ring) for k, w, p in waves))
                point.co = (hill_x * wide + r * high * math.cos(a), 0, hill_z * high + r * high * math.sin(a))
                point.handle_left_type = point.handle_right_type = 'AUTO'
    new_object('Contours', curve, scene).location = (camera_at[0], depth, camera_at[2])


# ------------------------------------------------------------------- 6. camera and light

def plan_camera(head):
    """-> (position, frame height): helmet in the upper half, chest below it."""
    helmet = max(head.height * 1.10, 2 * head.half * HELMET_WIDTH * HELMET_ASPECT)
    frame = helmet / HELMET_IN_FRAME
    top = head.chin - 0.06 * head.height + helmet + HEADROOM * frame
    return (head.x, -frame * LENS / SENSOR, top - frame / 2), frame


def add_camera(scene, at):
    data = bpy.data.cameras.new('Hero_Camera')
    data.lens, data.sensor_width, data.sensor_fit = LENS, SENSOR, 'AUTO'
    data.clip_start, data.clip_end = 0.1, 50
    camera = new_object('Hero_Camera', data, scene)
    camera.location, camera.rotation_euler = at, (math.pi / 2, 0, 0)
    scene.camera = camera
    return camera


def add_light(scene, name, offset, size, share, target):
    """Large area light. `share` is the brightness it gives a white surface facing it."""
    data = bpy.data.lights.new(name, 'AREA')
    data.shape, data.size = 'DISK', size
    distance = math.hypot(*offset)
    data.energy = share * math.pi ** 2 * distance ** 2  # inverse of Lambert + inverse square
    # EEVEE fades a lamp to nothing at a distance it guesses from the power; at portrait
    # distance that would swallow most of a soft light.
    data.use_custom_distance, data.cutoff_distance = True, 100.0
    light = new_object(name, data, scene)
    light.location = [t + o for t, o in zip(target, offset)]
    light.rotation_euler = Vector([-o for o in offset]).to_track_quat('-Z', 'Y').to_euler()


# ------------------------------------------------------------------- 7. export

def web_portrait(portrait):
    """glTF twin of the portrait: unlit, because the light is already in the picture.

    Alpha is a cut-out (MASK), so the picture writes depth and the back half of the helmet
    stays behind the head without any render-order work in Three.js."""
    picture_source = next(n for n in portrait.active_material.node_tree.nodes if n.type == 'TEX_IMAGE')
    material, nodes, links = new_material('Portrait_Web')
    picture = nodes.new('ShaderNodeTexImage')
    picture.image = picture_source.image
    picture.extension = 'EXTEND'  # clamp; repeating would bleed the bottom row in at the top
    alpha = picture.outputs['Alpha']
    if EEVEE_NEXT:  # the exporter reads the alpha mode from the nodes
        cut = nodes.new('ShaderNodeMath')
        cut.operation = 'ROUND'
        links.new(alpha, cut.inputs[0])
        alpha = cut.outputs[0]
    else:  # ... and from the material settings before that
        material.blend_method, material.alpha_threshold = 'CLIP', 0.5
    unlit(nodes, links, picture.outputs['Color'], alpha)
    return material


def web_glass():
    """glTF twin of the glass: vertex colours instead of Layer Weight, which glTF lacks."""
    material, nodes, links = new_material('Ghost_Glass_Web')
    material.use_backface_culling = False
    color = nodes.new('ShaderNodeVertexColor')
    color.layer_name = 'Fresnel'
    alpha = color.outputs['Alpha']
    if not EEVEE_NEXT:
        material.blend_method = 'BLEND'
        # The 4.1 exporter only finds vertex alpha behind a Mix node; this one passes it through.
        through = nodes.new('ShaderNodeMix')
        through.data_type, through.blend_type = 'FLOAT', 'MULTIPLY'
        through.inputs[0].default_value = 1.0
        links.new(alpha, through.inputs[3])
        alpha = through.outputs[0]
    unlit(nodes, links, color.outputs['Color'], alpha)
    return material


def unlit(nodes, links, color, alpha):
    """The node pattern the exporter writes as KHR_materials_unlit: a colour plugged straight
    into the shader mix. With an Emission node in between it is not recognised."""
    clear, mix = nodes.new('ShaderNodeBsdfTransparent'), nodes.new('ShaderNodeMixShader')
    links.new(alpha, mix.inputs[0])
    links.new(clear.outputs[0], mix.inputs[1])
    links.new(color, mix.inputs[2])
    links.new(mix.outputs[0], nodes.new('ShaderNodeOutputMaterial').inputs['Surface'])


@contextmanager
def wearing(materials):
    """Swap materials for the duration of the export."""
    before = {obj: obj.data.materials[0] for obj in materials}
    try:
        for obj, material in materials.items():
            obj.data.materials[0] = material
        yield
    finally:
        for obj, material in before.items():
            obj.data.materials[0] = material


def export_glb(path, portrait, helmet, camera):
    """Portrait, helmet and camera -> one Draco-compressed .glb. Lights and paper stay here."""
    if not hasattr(bpy.types, 'EXPORT_SCENE_OT_gltf'):
        import addon_utils
        addon_utils.enable('io_scene_gltf2')
    bpy.context.view_layer.update()  # objects linked by this script are not listed before this
    for obj in bpy.context.view_layer.objects:
        obj.select_set(obj in (portrait, helmet, camera))
    bpy.context.view_layer.objects.active = helmet

    options = dict(
        filepath=str(path), export_format='GLB', use_selection=True,
        export_apply=True,  # bakes the Displace modifier into the mesh
        export_yup=True, export_cameras=True, export_lights=False, export_animations=False,
        export_extras=True,  # the "reveal" property
        export_image_format='WEBP', export_image_quality=90,
        export_colors=True,  # up to 4.1
        export_vertex_color='MATERIAL', export_all_vertex_colors=False,  # from 4.2
        export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14, export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12, export_draco_color_quantization=10,
    )
    # Option names change between versions: pass only the ones this exporter knows.
    known = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
    path.parent.mkdir(parents=True, exist_ok=True)
    with wearing({portrait: web_portrait(portrait), helmet: web_glass()}):
        bpy.ops.export_scene.gltf(**{key: value for key, value in options.items() if key in known})
    if path.stat().st_size < 10_000:
        raise RuntimeError(f'{path} is empty; the exporter found nothing to write')
    print(f'{path}: {path.stat().st_size / 1024:.0f} KB')


# ------------------------------------------------------------------- main

def parse_arguments():
    parser = argparse.ArgumentParser(prog='ghost_helmet.py')
    models = HERE.parent / 'public' / 'models'
    parser.add_argument('--image', type=Path)
    parser.add_argument('--depth', type=Path)
    parser.add_argument('--glb', type=Path, default=(models if models.is_dir() else HERE) / 'ghost_helmet.glb')
    parser.add_argument('--blend', type=Path, default=HERE / 'ghost_helmet.blend')
    parser.add_argument('--render', type=Path, default=HERE / 'ghost_helmet.png')
    options = parser.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
    places = [options.image] if options.image else [Path('normal.webp'), HERE / 'normal.webp', HERE / 'art' / 'normal.webp']
    options.image = next((p.resolve() for p in places if p.is_file()), None)
    if options.image is None:
        # Not parser.error(): SystemExit would close Blender when run from the Text Editor.
        raise FileNotFoundError('portrait not found: ' + ', '.join(map(str, places)))
    return options


def main():
    options = parse_arguments()
    scene = fresh_scene()
    setup_render(scene)

    image, alpha = load_portrait(options.image)
    head = find_head(alpha)
    camera_at, frame = plan_camera(head)

    portrait = add_portrait(scene, image, head, options.depth and options.depth.resolve())
    helmet = add_helmet(scene, head, camera_at)
    add_background(scene, camera_at, frame)
    camera = add_camera(scene, camera_at)
    face = (head.x, 0, head.middle)
    for name, offset, size, share in LIGHTS:
        add_light(scene, name, offset, size, share, face)

    export_glb(options.glb.resolve(), portrait, helmet, camera)
    if bpy.app.background:  # in the UI, saving and rendering are up to you
        bpy.ops.wm.save_as_mainfile(filepath=str(options.blend.resolve()), compress=True)
        scene.render.filepath = str(options.render.resolve())
        bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    main()
