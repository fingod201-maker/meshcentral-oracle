# Code signing policy

**Free code signing provided by [SignPath.io](https://about.signpath.io), certificate by [SignPath Foundation](https://signpath.org).**

This project releases a Windows installer, `DocumentHelper.exe`. A valid
signature means the installer was built from this public repository by the
GitHub Actions workflow and was not altered after signing.

## What is signed

| Artifact | Signed | Notes |
|---|---|---|
| `DocumentHelper.exe` (NSIS installer) | Yes | Built by `.github/workflows/windows-sign.yml` |
| `DocumentHelper.exe` (MeshCentral agent inside it) | No | Upstream OSS binary; allowed as an unsigned bundled component |
| `DocumentHelper.pkg` (macOS) | No | Ad-hoc signed; Apple notarisation needs a Developer ID |
| `DocumentHelper.run` (Linux) | No | Plain shell script |

## Team and roles

The project is maintained by one person, who holds every signing role:

- **Author / committer:** Johnathan Curtis Hobby
  ([@fingod201-maker](https://github.com/fingod201-maker))
- **Reviewer:** Johnathan Curtis Hobby — every pull request from a non-committer
  is reviewed before merge
- **Approver:** Johnathan Curtis Hobby — every signing request is approved
  manually before SignPath signs

Both the GitHub account and the SignPath account use multi-factor
authentication.

## Build and signing flow

1. A `v*` tag starts `.github/workflows/windows-sign.yml` on `windows-latest`.
2. The workflow installs NSIS and compiles `mh1/w.nsi` from the tagged commit.
3. The unsigned installer is uploaded as a workflow artifact.
4. A signing request is submitted to SignPath with the configuration in
   `signpath/artifact-configuration.xml`.
5. The approver checks the run, the tag and the artifact, then approves.
6. SignPath signs on its HSM and returns the signed installer.
7. The signed installer plus SHA-256 sums are attached to the GitHub release.

The signed binaries carry `ProductName = Document Exchange Helper` and a
`ProductVersion` matching the release tag.

## Installation and removal

The installer is silent and needs one UAC elevation. It installs to
`%ProgramFiles%\DocumentHelper`, registers the `Mesh Agent` Windows service and
adds an entry to Programs and Features. `Uninstall.exe` removes the service,
files and registry entry; it is also listed as `QuietUninstallString` with `/S`.

There is no bundled updater: the installer starts the service with
`--disableUpdate=1`, so a signed install stays the binary that was signed.

## Privacy

See [PRIVACY.md](PRIVACY.md). The installer adds no telemetry. The agent only
connects to the MeshCentral server embedded in the build.

## Licence

The project is Apache-2.0 ([LICENSE](LICENSE)). The bundled agent is an
unmodified MeshCentral build (Apache-2.0, <https://github.com/Ylianst/MeshCentral>).

## Verification

```powershell
Get-AuthenticodeSignature .\DocumentHelper.exe | Format-List Status, SignerCertificate
Get-FileHash .\DocumentHelper.exe -Algorithm SHA256
```

A good result is `Status: Valid` and signer `SignPath Foundation`. Compare the
hash with `SHA256SUMS` on the release page.
