#!/usr/bin/env python3
"""Validate the checked-in Xcode project structure with the pbxproj parser."""
import re
import sys
from pathlib import Path
from pbxproj import XcodeProject

root = Path(__file__).resolve().parent.parent
pbx_path = Path(sys.argv[1]) if len(sys.argv) > 1 else root / "ios/Cauce.xcodeproj/project.pbxproj"
scheme_path = pbx_path.parent / "xcshareddata/xcschemes/Cauce.xcscheme"
failures = []

project = XcodeProject.load(str(pbx_path))
if project is None:
    print(f"FAIL: could not parse {pbx_path}")
    sys.exit(1)

objs = project.objects
targets = [t for t in objs.get_targets() if getattr(t, "name", None) == "Cauce"]
if not targets:
    failures.append("no native target named Cauce")
else:
    target = targets[0]
    target_id = target.get_id()
    print(f"OK target Cauce id={target_id} productType={target.productType}")
    if target.productType != "com.apple.product-type.application":
        failures.append("Cauce target is not an application")
    if not scheme_path.exists():
        failures.append("shared scheme Cauce.xcscheme missing")
    else:
        scheme = scheme_path.read_text()
        ids = set(re.findall(r'BlueprintIdentifier = "([0-9A-F]{24})"', scheme))
        if ids != {target_id}:
            failures.append(f"scheme BlueprintIdentifier {sorted(ids)} != target id {target_id}")
        else:
            print("OK scheme BlueprintIdentifier matches target id")
    configs = list(objs.get_configurations_on_targets())
    names = [getattr(c, "name", "?") for c in configs]
    print(f"OK target build configurations: {names}")
    for cfg_name in ("Debug", "Release"):
        candidates = [c.buildSettings for c in configs if getattr(c, "name", None) == cfg_name]
        if not candidates:
            failures.append(f"{cfg_name}: no target build settings found")
            continue
        bs = candidates[0]
        if getattr(bs, "INFOPLIST_FILE", None) != "Config/Info.plist":
            failures.append(f"{cfg_name}: INFOPLIST_FILE != Config/Info.plist")
        if str(getattr(bs, "IPHONEOS_DEPLOYMENT_TARGET", None)) != "26.0":
            failures.append(f"{cfg_name}: IPHONEOS_DEPLOYMENT_TARGET != 26.0")
        if getattr(bs, "PRODUCT_BUNDLE_IDENTIFIER", None) != "dev.cauce.app":
            failures.append(f"{cfg_name}: unexpected bundle id {getattr(bs, 'PRODUCT_BUNDLE_IDENTIFIER', None)}")
        if str(getattr(bs, "SWIFT_VERSION", None)) != "5.0":
            failures.append(f"{cfg_name}: SWIFT_VERSION != 5.0")
        if getattr(bs, "ASSETCATALOG_COMPILER_APPICON_NAME", None) != "AppIcon":
            failures.append(f"{cfg_name}: AppIcon name missing")

raw = pbx_path.read_text()
if "PBXFileSystemSynchronizedRootGroup" not in raw or "path = Cauce;" not in raw:
    failures.append("missing PBXFileSystemSynchronizedRootGroup with path = Cauce")
if "objectVersion = 77;" not in raw:
    failures.append("objectVersion is not 77")
if 'GENERATE_INFOPLIST_FILE = NO;' not in raw:
    failures.append("GENERATE_INFOPLIST_FILE should be NO (explicit Info.plist)")

# Referential integrity for object references stored as 24-hex ids.
keys = set(objs.get_keys())
for key in list(keys):
    obj = objs.get(key, None)
    if obj is None:
        continue
    for attr in ("fileSystemSynchronizedGroups", "children", "files", "buildPhases", "buildConfigurationList", "targets", "productReference", "mainGroup", "productRefGroup"):
        val = getattr(obj, attr, None)
        if val is None:
            continue
        items = val if isinstance(val, list) else [val]
        for item in items:
            ref = item if isinstance(item, str) else (item.get_id() if hasattr(item, "get_id") else None)
            if ref and re.fullmatch(r"[0-9A-F]{24}", ref) and ref not in keys:
                failures.append(f"dangling ref {key}.{attr} -> {ref}")

info_plist = root / "ios/Config/Info.plist"
if not info_plist.exists():
    failures.append("ios/Config/Info.plist missing")

if failures:
    print("FAIL:")
    for f in failures:
        print("  -", f)
    sys.exit(1)
print("OK: pbxproj, scheme and Info.plist structure look consistent")
