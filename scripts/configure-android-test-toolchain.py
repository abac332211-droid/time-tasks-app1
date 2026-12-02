#!/usr/bin/env python3
"""Align vulnerable Android build/test toolchain libraries without changing app runtime dependencies."""
from __future__ import annotations

import argparse
from pathlib import Path

START_MARKER = "// BEGIN TIMETASKS BUILD/TEST TOOLCHAIN SECURITY ALIGNMENT"
END_MARKER = "// END TIMETASKS BUILD/TEST TOOLCHAIN SECURITY ALIGNMENT"
BLOCK = '\n'.join([
    START_MARKER,
    'def timeTasksIsTestOrUtpConfiguration = { String configurationName ->',
    '    String normalized = configurationName.toLowerCase(java.util.Locale.ROOT)',
    '    normalized.contains("test") || normalized.contains("utp")',
    '}',
    '',
    'subprojects {',
    '    configurations.configureEach { candidateConfiguration ->',
    '        if (!timeTasksIsTestOrUtpConfiguration(candidateConfiguration.name)) {',
    '            return',
    '        }',
    '        candidateConfiguration.resolutionStrategy.eachDependency { details ->',
    '            String group = details.requested.group ?: ""',
    '            String module = details.requested.name ?: ""',
    '            if (group == "io.netty" && module.startsWith("netty-") && !module.startsWith("netty-tcnative")) {',
    '                details.useVersion("4.1.141.Final")',
    '                details.because("Align the Android UTP/gRPC test-tool Netty family above all fixed OSV ranges")',
    '            } else if (group == "com.google.guava" && module == "guava") {',
    '                details.useVersion("33.8.0-jre")',
    '                details.because("Use a Guava release newer than the 33.7.2 patched threshold in Android test tooling")',
    '            } else if (group == "com.google.protobuf" && module in ["protobuf-java", "protobuf-kotlin", "protobuf-javalite", "protobuf-kotlin-lite"]) {',
    '                details.useVersion("3.25.5")',
    '                details.because("Use the patched 3.25.x Protobuf line in Android test tooling")',
    '            }',
    '        }',
    '    }',
    '}',
    END_MARKER
]).join('\n')


def configure(root: Path) -> bool:
    root_gradle = root / 'android' / 'build.gradle'
    app_gradle = root / 'android' / 'app' / 'build.gradle'
    if not root_gradle.is_file() or not app_gradle.is_file():
        raise ValueError('Generated Android root/app Gradle files are missing; run npx cap add android first.')

    source = root_gradle.read_text(encoding='utf-8')
    start_count = source.count(START_MARKER)
    end_count = source.count(END_MARKER)
    if start_count or end_count:
        if start_count != 1 or end_count != 1:
            raise ValueError('Android toolchain alignment markers are duplicated or incomplete.')
        start = source.index(START_MARKER)
        end = source.index(END_MARKER) + len(END_MARKER)
        if source[start:end] != BLOCK:
            raise ValueError('Existing Android toolchain alignment block differs from the reviewed version; refusing to overwrite it.')
        return False

    updated = source.rstrip() + '\n\n' + BLOCK + '\n'
    root_gradle.write_text(updated, encoding='utf-8')
    return True


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument('--root', type=Path, default=Path.cwd())
    args = parser.parse_args()
    try:
        changed = configure(args.root.resolve())
    except (OSError, ValueError) as exc:
        parser.error(str(exc))
    print('Configured patched Android UTP test-tool dependencies' if changed else 'Android test-tool dependency alignment already configured')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
