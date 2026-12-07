"""Generate the locally hosted glTF laptop mesh (requires trimesh and numpy)."""
from pathlib import Path

import numpy as np
import trimesh


ROOT = Path(__file__).resolve().parent.parent
OUTPUT = ROOT / "models" / "laptop.glb"
scene = trimesh.Scene()


def material(name, color, metallic=0.0, roughness=0.7):
    return trimesh.visual.material.PBRMaterial(
        name=name,
        baseColorFactor=color,
        metallicFactor=metallic,
        roughnessFactor=roughness,
    )


silver = material("brushed aluminum", [174, 192, 210, 255], 0.72, 0.34)
silver_light = material("aluminum edge", [214, 227, 238, 255], 0.65, 0.29)
silver_dark = material("aluminum underside", [80, 102, 126, 255], 0.48, 0.45)
deck = material("keyboard deck", [44, 59, 75, 255], 0.24, 0.6)
key = material("key caps", [22, 33, 47, 255], 0.08, 0.72)
bezel = material("screen bezel", [12, 20, 31, 255], 0.1, 0.49)
display = material("display", [4, 14, 10, 255], 0.0, 1.0)
camera = material("camera", [76, 169, 202, 255], 0.4, 0.3)


def box(name, size, center, finish):
    mesh = trimesh.creation.box(extents=size)
    mesh.visual = trimesh.visual.TextureVisuals(material=finish)
    transform = trimesh.transformations.translation_matrix(center)
    scene.add_geometry(mesh, node_name=name, geom_name=name, transform=transform)


# Solid base, top deck, tapered front lip and trackpad.
box("base-shell", [3.25, 0.13, 2.22], [0, -0.70, 0.66], silver)
box("base-top-edge", [3.27, 0.035, 2.20], [0, -0.624, 0.66], silver_light)
box("front-lip", [3.15, 0.05, 0.10], [0, -0.69, 1.79], silver_dark)
box("keyboard-well", [2.86, 0.008, 1.17], [0, -0.601, 0.34], deck)
box("trackpad", [0.84, 0.008, 0.47], [0, -0.600, 1.34], silver_dark)
box("trackpad-inset", [0.80, 0.009, 0.43], [0, -0.594, 1.34], silver)

# Individual raised key caps are real meshes, including a wider space bar.
for row in range(5):
    z = -0.10 + row * 0.205
    if row == 4:
        specs = [(-1.21, .24), (-.91, .24), (-.52, .48), (.18, .80), (.80, .24), (1.10, .24)]
    else:
        specs = [(-1.29 + column * .198, .16) for column in range(14)]
    for column, (x, width) in enumerate(specs):
        box(f"key-{row}-{column}", [width, 0.028, 0.15], [x, -0.577, z], key)

# Metal display shell, inset bezel, and a separate screen surface for its terminal texture.
box("screen-back", [3.12, 1.96, 0.105], [0, 0.34, -0.445], silver)
box("screen-rim", [3.07, 1.91, 0.025], [0, 0.34, -0.384], silver_light)
box("screen-bezel", [2.97, 1.82, 0.012], [0, 0.34, -0.365], bezel)
box("screen-display", [2.78, 1.59, 0.008], [0, 0.34, -0.354], display)
box("webcam", [0.025, 0.025, 0.012], [0, 1.265, -0.353], camera)
box("hinge", [2.78, 0.10, 0.17], [0, -0.62, -0.43], silver_dark)
box("left-port", [0.015, 0.024, 0.18], [-1.631, -0.689, 0.18], bezel)
box("right-port", [0.015, 0.024, 0.18], [1.631, -0.689, 0.28], bezel)

OUTPUT.parent.mkdir(parents=True, exist_ok=True)
OUTPUT.write_bytes(trimesh.exchange.gltf.export_glb(scene))
print(f"Wrote {OUTPUT} ({OUTPUT.stat().st_size:,} bytes)")
