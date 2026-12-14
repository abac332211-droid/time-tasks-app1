#!/usr/bin/env python3
"""Align legacy Kotlin JDK 7/8 stdlib modules in the generated Capacitor Android project.

Capacitor's Android template can resolve kotlin-stdlib 1.8.22 alongside old
kotlin-stdlib-jdk7/jdk8 1.6.21 artifacts. Since Kotlin 1.8 these JDK extensions
are merged into kotlin-stdlib; keeping the old JDK artifacts duplicates classes.
This patch changes only those two legacy module requests and only when their
requested version is 1.6.21.
"""
from __future__ import annotations

import argparse
from pathlib import Path

BEGIN_MARKER = "// TIME-TASKS-KOTLIN-JDK-STDLIB-ALIGNMENT:BEGIN"
END_MARKER = "// TIME-TASKS-KOTLIN-JDK-STDLIB-ALIGNMENT:END"
BLOCK = f"""{BEGIN_MARKER}
allprojects {{
    configurations.configureEach {{
        resolutionStrategy.eachDependency {{ details ->
            if (details.requested.group == 'org.jetbrains.kotlin'
                    && (details.requested.name == 'kotlin-stdlib-jdk7'
                        || details.requested.name == 'kotlin-stdlib-jdk8')
                    && details.requested.version == '1.6.21') {{
                details.useVersion '1.8.22'
                details.because 'Align legacy JDK stdlib artifacts with kotlin-stdlib 1.8.22'
            }}
        }}
    }}
}}
{END_MARKER}"""


def configure(root: Path) -> bool:
    gradle_path = root / "android" / "build.gradle"
    if not gradle_path.is_file():
        raise ValueError("Generated Android root build.gradle is missing; run npx cap add android first.")

    original = gradle_path.read_text(encoding="utf-8")
    begin_count = original.count(BEGIN_MARKER)
    end_count = original.count(END_MARKER)
    if begin_count or end_count:
        if begin_count != 1 or end_count != 1 or BLOCK not in original:
            raise ValueError("Kotlin stdlib alignment markers exist but their managed block is incomplete or modified.")
        print("Kotlin JDK stdlib alignment already configured")
        return False

    updated = original.rstrip() + "\n\n" + BLOCK + "\n"
    gradle_path.write_text(updated, encoding="utf-8")
    print("Configured legacy Kotlin JDK stdlib alignment: 1.6.21 -> 1.8.22")
    return True


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", type=Path, default=Path.cwd())
    args = parser.parse_args()
    try:
        configure(args.root.resolve())
    except (OSError, ValueError) as error:
        parser.exit(1, f"configure-android-kotlin-runtime: {error}\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
