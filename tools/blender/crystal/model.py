"""convoy/crystal.glb: the pillars of salt, the crust on Basin Nine, tufts for the pans, and the stove, the handrail and the awning that go with it.
    node tools/blender/crystal/decode.mjs <robots.json> drudge skitter bulwark wasp lancer stoker thumper mender pointsman coupler lineman bailiff usher registrar shotfirer hewer rigger adjuster legger diver packer sealer jumper condenser verger mason brasshand keeper
    tools/blender/run.sh tools/blender/crystal/model.py <robots.json> [<out.glb>]
Run it again when a robot's outline has changed."""
import json
from ckit import *
import crust, figures
hp.reset(); figures.make(json.load(open(sys.argv[1]))); crust.make(); finish(); hp.export(sys.argv[2] if len(sys.argv) > 2 else 'convoy/crystal.glb')
