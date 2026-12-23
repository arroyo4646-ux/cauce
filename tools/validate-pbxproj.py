#!/usr/bin/env python3
"""Validate the checked-in Xcode project structure with the pbxproj parser."""
import sys
from pbxproj import XcodeProject

path = sys.argv[1] if len(sys.argv) > 1 else "ios/Cauce.xcodeproj/project.pbxproj"
project = XcodeProject.load(path)
if project is None:
    print(f"FAIL: could not parse {path}")
    sys.exit(1)
objs = project.objects
targets = [o for o in objs.get_targets() if getattr(o, "name", None) == "Cauce"]
if not targets:
    print("FAIL: no native target named Cauce")
    sys.exit(1)
target = targets[0]
products = [o for o in objs.get_objects_of_class("PBXNativeTarget")]
print(f"OK: parsed {path}; targets: {[getattr(t, 'name', '?') for t in products]}")
print(f"OK: Cauce productType={target.productType}")
ids = {getattr(o, "_id", None) or getattr(o, "get_id", lambda: None)() for o in []}
# basic referential integrity over the raw dict
raw = objs
missing = []
for key, obj in raw.items():
    for attr in ("fileSystemSynchronizedGroups", "children", "files", "buildPhases", "buildConfigurationList", "targets", "productReference", "mainGroup", "productRefGroup"):
        val = getattr(obj, attr, None)
        if val is None:
            continue
        items = val if isinstance(val, list) else [val]
        for it in items:
            ref = getattr(it, "get_id", lambda: None)() if not isinstance(it, str) else it
            if isinstance(it, str) and it not in raw:
                missing.append(f"{key}.{attr} -> {it}")
if missing:
    print("FAIL: dangling references:", missing[:10])
    sys.exit(1)
# print build settings highlights
for cfg in objs.get_configurations_on_targets() if hasattr(objs, "get_configurations_on_targets") else []:
    pass
print("OK: no dangling direct references in checked attributes")
