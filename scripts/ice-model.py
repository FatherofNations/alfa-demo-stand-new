"""Rebuild the imperfect spherical ice shell with Blender 5.
blender -b -t 4 --factory-startup --python scripts/ice-model.py
"""
from pathlib import Path
import math
import random
import bmesh
import bpy
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
rng = random.Random(118)
out = Path(__file__).resolve().parents[1] / "public/ice-3d/model.glb"


def clip(mesh, p, normal):
    cut = bmesh.ops.bisect_plane(
        mesh, geom=[*mesh.verts, *mesh.edges, *mesh.faces], plane_co=p,
        plane_no=normal, dist=1e-6, clear_outer=True)
    edges = [e for e in cut['geom_cut'] if isinstance(e, bmesh.types.BMEdge) and e.is_boundary]
    if edges:
        for face in bmesh.ops.holes_fill(mesh, edges=edges)['faces']:
            face.smooth = False


combined = bmesh.new()
surface = combined.loops.layers.uv.new("surface")
split = .84


# Shape every shared vertex by its direction, including the boundary between
# layers. Broad softened patches and smaller ripples of melt stay continuous
# across cells, while the central portrait remains a perfect 0.7 sphere.
def radius(direction):
    x, y, z = direction
    r = 1.128 + .021*(x*x - z*z) - .017*y*z
    r += .034*math.sin(4*x-1.6*y+z)*math.cos(3.2*z+y)
    r += .016*math.sin(8*z+3*y)*math.cos(6*x-4*y)
    r += .007*math.cos(15*y+8*x)*math.sin(13*z-11*x)
    r += .003*math.sin(27*x-7*y)*math.sin(23*z-12*x)
    for dent in [(-.72, .12, .68), (.77, -.6, -.2), (.4, -.46, .78), (-.43, .83, -.34)]:
        r -= .036*math.exp(-24*(direction-Vector(dent)).length_squared)
    return r


def append_cell(mesh, site, cell):
    bmesh.ops.remove_doubles(mesh, verts=list(mesh.verts), dist=.000025)
    bmesh.ops.recalc_face_normals(mesh, faces=list(mesh.faces))
    boundary = {v for v in mesh.verts if abs(v.co.dot(site)-split) < .00001}
    for vertex in mesh.verts:
        d = vertex.co.normalized()
        if vertex in boundary:
            vertex.co = d * (.705 + .57*(radius(d)-.705))
        elif vertex.co.length > .96:
            vertex.co = d * radius(d)
    # One indexed draw for the whole shell. Encode the layer pair in glTF V
    # (flipped on export), and surface type in U. Even IDs are outer layers.
    vertices = {v: combined.verts.new(v.co) for v in mesh.verts}
    for face in mesh.faces:
        target = combined.faces.new([vertices[v] for v in face.verts])
        target.smooth = face.smooth
        cap = all(v in boundary for v in face.verts)
        kind = .25 if cap else int(face.smooth)
        for loop in target.loops:
            loop[surface].uv = (kind, 1-cell)
    mesh.free()


base = bmesh.new()
bmesh.ops.create_icosphere(base, subdivisions=6, radius=1.)
for face in base.faces:
    face.smooth = True
bmesh.ops.triangulate(base, faces=list(base.faces))
base.normal_update()

# Unit sites give radial Voronoi cuts. Adjacent tangents to the spherical
# cavity then meet exactly at the same bisector, with no gaps or overlaps.
sites = []
while len(sites) < 264:
    pt = Vector([rng.uniform(-1, 1) for _ in range(3)]).normalized()
    if all((pt-other).length > .14 for other in sites):
        sites.append(pt)

for i, pt in enumerate(sites):
    piece = base.copy()
    clip(piece, pt*.705, -pt)
    for other in sorted(sites, key=lambda a: (a-pt).length):
        if other != pt:
            clip(piece, Vector(), (other-pt).normalized())
    if len(piece.verts) < 4:
        raise ValueError(i)
    inner = piece.copy()
    clip(piece, pt*split, -pt)
    clip(inner, pt*split, pt)
    append_cell(piece, pt, 2*i)
    append_cell(inner, pt, 2*i+1)
base.free()
combined.normal_update()
data = bpy.data.meshes.new("Shell")
combined.to_mesh(data)
combined.free()
bpy.context.collection.objects.link(bpy.data.objects.new("Shell", data))
bpy.ops.export_scene.gltf(filepath=str(out), export_format="GLB", export_materials="NONE",
                          export_texcoords=True, export_yup=True)
