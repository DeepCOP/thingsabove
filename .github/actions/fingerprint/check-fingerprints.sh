#!/usr/bin/env bash
# Checks that every platform's local fingerprint matches the latest finished EAS
# build of the given profile. An OTA update can only run on a build with the same
# fingerprint, so a mismatch means native code changed and a new store build is
# needed before this commit can ship over the air. Older builds are not considered:
# an update that only reaches users who haven't updated their app is not eligible.
#
# Usage: check-fingerprints.sh <build-profile>   (preview | production)
set -euo pipefail

profile="$1"
summary="${GITHUB_STEP_SUMMARY:-/dev/stdout}"
mismatch=0

json_field() {
  # Prints a field from JSON on stdin. Skips any log lines before the JSON.
  node -e '
    let s = "";
    process.stdin.on("data", (d) => (s += d)).on("end", () => {
      const start = s.search(/^[[{]/m);
      const value = process.argv[1].split(".").reduce((o, k) => (o == null ? o : o[k]), JSON.parse(s.slice(start)));
      process.stdout.write(value == null ? "" : String(value));
    });
  ' "$1"
}

{
  echo "## OTA fingerprint check: \`$profile\`"
  echo
  echo "| Platform | Fingerprint of this commit | Fingerprint of latest \`$profile\` build | Result |"
  echo "| --- | --- | --- | --- |"
} >> "$summary"

builds_url="https://expo.dev/accounts/things-above/projects/thingsabove/builds"

details=""
for platform in android ios; do
  hash=$(eas fingerprint:generate --platform "$platform" --build-profile "$profile" --json --non-interactive | json_field hash)

  # Validate fingerprint
  if [ -z "$hash" ] || [ "$hash" = "null" ]; then
    echo "::error::Invalid fingerprint for $platform."
    exit 1
  fi

  # Look up the latest finished build
  if ! latest_json=$(eas build:list \
    --platform "$platform" \
    --build-profile "$profile" \
    --status finished --limit 1 \
    --json --non-interactive); then

    echo "::error::EAS build lookup failed for $platform."
    exit 1
  fi
  if ! latest=$(json_field 0.id <<<"$latest_json"); then
    echo "::error::EAS build lookup failed for $platform."
    exit 1
  fi

  latest_hash=""
  latest_info="no finished build found"
  latest_cell="none"
  if [ -n "$latest" ]; then
    # With runtimeVersion.policy fingerprint, the runtime version is the fingerprint hash.
    latest_hash=$(json_field 0.fingerprint.hash <<<"$latest_json")
    [ -n "$latest_hash" ] || latest_hash=$(json_field 0.runtimeVersion <<<"$latest_json")
    if [ -z "$latest_hash" ]; then
      echo "::error::Could not read the fingerprint of the latest '$profile' $platform build ($builds_url/$latest)."
      exit 1
    fi
    version=$(json_field 0.appVersion <<<"$latest_json")
    number=$(json_field 0.appBuildVersion <<<"$latest_json")
    commit=$(json_field 0.gitCommitHash <<<"$latest_json")
    latest_info="$version build $number, commit ${commit:0:7}, $builds_url/$latest"
    latest_cell="\`${latest_hash:0:12}\` ([$version ($number)]($builds_url/$latest))"
  fi

  if [ "$hash" = "$latest_hash" ]; then
    echo "$platform: fingerprint matches the latest '$profile' build."
    result=":white_check_mark: match"
  else
    mismatch=1
    echo "$platform: fingerprint does not match the latest '$profile' build."
    result=":x: mismatch"
  fi
  printf '  %-26s %s\n' "This commit:" "$hash" "Latest '$profile' build:" "${latest_hash:-none} ($latest_info)"
  echo "| $platform | \`${hash:0:12}\` | $latest_cell | $result |" >> "$summary"

  [ "$hash" != "$latest_hash" ] || continue

  if [ -n "$latest" ]; then
    diff=$(eas fingerprint:compare --build-id "$latest" --environment "$profile" --non-interactive 2>/dev/null |
      grep -vE '^(Environment variables|🔧|- Computing|✔ Computed)' || true)
    [ -n "$diff" ] || diff="Could not compare fingerprints; see the job log."
    details+=$'\n'"<details><summary>$platform: what changed since the latest <code>$profile</code> build</summary>"$'\n\n```\n'"$diff"$'\n```\n</details>\n'
  fi
done

if [ "$mismatch" -eq 1 ]; then
  if [ "$profile" = preview ]; then tag="a beta tag"; else tag="a release tag"; fi
  {
    echo
    echo "**Not eligible for OTA.** Native code changed since the last \`$profile\` build."
    echo "Make a new \`$profile\` build first (push $tag), then changes like this can ship over the air again."
    echo "$details"
  } >> "$summary"
  echo "::error::Fingerprint mismatch. This change is not eligible for OTA."
  exit 1
fi

echo >> "$summary"
echo "All platforms match the latest \`$profile\` build." >> "$summary"
