#!/usr/bin/env python3
"""Replace Gradle placeholder identities with source-derived CycloneDX identities."""
import argparse
import json
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path
from urllib.parse import quote

NS = "http://cyclonedx.org/schema/bom/1.6"
q = lambda name: "{" + NS + "}" + name
MODULES = {
    "capacitor-android": "@capacitor/android",
    "capacitor-app": "@capacitor/app",
    "capacitor-local-notifications": "@capacitor/local-notifications",
}
GENERATED = "capacitor-cordova-android-plugins"

def stop(message):
    raise SystemExit(message)

def identities(package_json_path, package_lock_path, provenance_path):
    package = json.loads(Path(package_json_path).read_text(encoding="utf-8"))
    lock = json.loads(Path(package_lock_path).read_text(encoding="utf-8"))
    root = lock.get("packages", {}).get("")
    if not isinstance(root, dict) or root.get("name") != package.get("name") or root.get("version") != package.get("version"):
        stop("package.json and package-lock root identities differ")
    provenance = Path(provenance_path).read_text(encoding="utf-8")
    match = re.search(r"(?m)^source_sha=([0-9a-f]{40})$", provenance)
    if not match:
        stop("invalid or missing source_sha in Android build provenance")
    sha = match.group(1)
    result = {}
    for gradle_name, npm_name in MODULES.items():
        lock_path = "node_modules/" + npm_name
        entry = lock.get("packages", {}).get(lock_path, {})
        version = entry.get("version")
        if not version or package.get("dependencies", {}).get(npm_name) != version:
            stop("npm package version does not match package.json/lock: " + npm_name)
        scope, name = npm_name.split("/", 1)
        purl = "pkg:npm/" + quote(scope, safe="") + "/" + quote(name, safe="") + "@" + version
        result[gradle_name] = {
            "group": scope, "name": name, "version": version, "purl": purl,
            "properties": [
                ("timeTasks:gradleProjectPath", ":" + gradle_name),
                ("timeTasks:identitySource", "package-lock.json#packages/" + lock_path),
            ],
        }
    app_name, app_version = package["name"], package["version"]
    purl = (
        "pkg:generic/" + quote(app_name, safe="") + "/" + quote(GENERATED, safe="")
        + "@" + quote(app_version, safe="")
        + "?generated=true&source_sha=" + sha
    )
    result[GENERATED] = {
        "group": app_name, "name": GENERATED, "version": app_version, "purl": purl,
        "properties": [
            ("timeTasks:gradleProjectPath", ":" + GENERATED),
            ("timeTasks:generated", "true"),
            ("timeTasks:identitySource", "npx cap sync; app " + app_name + "@" + app_version + "; source SHA " + sha),
        ],
    }
    return result

def normalize_json(path, mapping):
    path = Path(path)
    bom = json.loads(path.read_text(encoding="utf-8"))
    components = bom.get("components")
    if not isinstance(components, list):
        stop(str(path) + ": missing components array")
    by_name = {}
    for item in components:
        by_name.setdefault(item.get("name"), []).append(item)
    refs = {}
    for old_name, identity in mapping.items():
        matches = by_name.get(old_name, [])
        if len(matches) != 1:
            stop(str(path) + ": expected one component " + old_name + ", found " + str(len(matches)))
        item = matches[0]
        old_ref = item.get("bom-ref")
        if not old_ref:
            stop(str(path) + ": component lacks bom-ref: " + old_name)
        refs[old_ref] = identity["purl"]
        for key in ("group", "name", "version", "purl", "bom-ref"):
            target = "bom-ref" if key == "bom-ref" else key
            item[target] = identity["purl"] if key in ("purl", "bom-ref") else identity[key]
        props = [p for p in item.get("properties", []) if p.get("name") != "cdx:maven:package:test"]
        for key, value in identity["properties"]:
            props = [p for p in props if p.get("name") != key]
            props.append({"name": key, "value": value})
        item["properties"] = props
    for dep in bom.get("dependencies", []):
        if dep.get("ref") in refs:
            dep["ref"] = refs[dep["ref"]]
        dep["dependsOn"] = [refs.get(value, value) for value in dep.get("dependsOn", [])]
    invalid = [c.get("name") for c in components if not c.get("version") or str(c["version"]).strip().lower() == "unspecified"]
    if invalid:
        stop(str(path) + ": components without concrete versions: " + ", ".join(invalid))
    path.write_text(json.dumps(bom, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

def normalize_xml(path, mapping):
    path = Path(path)
    tree = ET.parse(path)
    root = tree.getroot()
    top = root.find(q("components"))
    if top is None:
        stop(str(path) + ": missing top-level components")
    by_name = {}
    for item in top.findall(q("component")):
        name = item.findtext(q("name"))
        if name:
            by_name.setdefault(name, []).append(item)
    refs = {}
    for old_name, identity in mapping.items():
        matches = by_name.get(old_name, [])
        if len(matches) != 1:
            stop(str(path) + ": expected one component " + old_name)
        item = matches[0]
        old_ref = item.get("bom-ref")
        if not old_ref:
            stop(str(path) + ": component has no bom-ref: " + old_name)
        refs[old_ref] = identity["purl"]
        item.set("bom-ref", identity["purl"])
        for key in ("group", "name", "version", "purl"):
            child = item.find(q(key))
            if child is None:
                child = ET.SubElement(item, q(key))
            child.text = identity[key]
        props = item.find(q("properties"))
        if props is None:
            props = ET.SubElement(item, q("properties"))
        replace_names = {"cdx:maven:package:test"} | {n for n, _ in identity["properties"]}
        for child in list(props):
            if child.get("name") in replace_names:
                props.remove(child)
        for name, value in identity["properties"]:
            child = ET.SubElement(props, q("property"), {"name": name})
            child.text = value
    for element in root.iter():
        for attr in ("bom-ref", "ref"):
            value = element.get(attr)
            if value in refs:
                element.set(attr, refs[value])
    invalid = []
    for item in root.findall(".//" + q("components") + "/" + q("component")):
        version = item.findtext(q("version"))
        if not version or version.strip().lower() == "unspecified":
            invalid.append(item.findtext(q("name")) or "unnamed")
    if invalid:
        stop(str(path) + ": components without concrete versions: " + ", ".join(invalid))
    ET.indent(tree, space="  ")
    tree.write(path, encoding="utf-8", xml_declaration=True)

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--report-dir", required=True)
    parser.add_argument("--package-json", required=True)
    parser.add_argument("--package-lock", required=True)
    parser.add_argument("--provenance", required=True)
    args = parser.parse_args()
    mapping = identities(args.package_json, args.package_lock, args.provenance)
    report = Path(args.report_dir)
    normalize_json(report / "all-configurations.cdx.json", mapping)
    normalize_json(report / "runtime.cdx.json", mapping)
    normalize_xml(report / "all-configurations-bom.xml", mapping)
    normalize_xml(report / "runtime-bom.xml", mapping)
    print("Capacitor SBOM component identity normalization: PASS")
    for name, item in mapping.items():
        print(name + ": " + item["version"] + " " + item["purl"])

if __name__ == "__main__":
    main()
