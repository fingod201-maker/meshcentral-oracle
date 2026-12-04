# Certum Open Source Code Signing — project evidence

Prepared for the Certum verification team. This is the supporting sheet for the
public project URL supplied with the order.

## Subscriber

- Name: **Johnathan Curtis Hobby**
- GitHub: <https://github.com/fingod201-maker>
- Role: author and sole maintainer
- Subscriber type: natural person (individual)

## Project

- Name: `meshcentral-oracle` (DocumentHelper packaging)
- Public URL: <https://github.com/fingod201-maker/meshcentral-oracle>
- Licence: Apache License 2.0 (`LICENSE`)
- Upstream dependency: MeshCentral, Apache-2.0,
  <https://github.com/Ylianst/MeshCentral>
- Mirror/landing page: <https://docs.telcom.stream/>

## What the project is

A public deployment and packaging kit for self-hosting MeshCentral on Oracle
Cloud, plus the free `DocumentHelper` installers for Windows, macOS and Linux.
The installers are thin wrappers around the upstream open-source MeshCentral
agent: the agent binary is unmodified, and this project adds the name, icon,
service registration, package scripts and embedded server configuration.

The repository contains every input needed to reproduce the releases:

- `mh1/w.nsi` — Windows NSIS installer source
- `mac/build.sh`, `mac/distribution.xml`, `mac/scripts/*` — macOS package source
- `mh1/DocumentHelper.run` — Linux installer
- `.github/workflows/mac-pkg.yml` — reproducible macOS build
- `deploy/`, `scripts/`, `config/` — server deployment

## Relationship between subscriber and project

Johnathan Curtis Hobby created the repository on 21 November 2026 and is the author of
all commits. The same GitHub account owns the repository and publishes the
releases. `MAINTAINER.md` records this relationship, and the GitHub profile
shows the maintainer's name.

## Open-source, free distribution

The project is published free of charge under Apache-2.0. There is no paid
edition and no licence fee to download or use the installers. Recipients of a
link download the public build directly; some are later invited to a hosted
MeshCentral instance, but the installed software remains this public
open-source build.

## Signed artifacts

Only the following release files will be signed with the certificate:

| File | Platform | Description |
|---|---|---|
| `DocumentHelper.exe` | Windows x64 | silent NSIS installer |
| `DocumentHelper.exe` payload | Windows x64 | MeshCentral agent inside the installer |

macOS (`DocumentHelper.pkg`) remains ad-hoc signed because Apple Gatekeeper
notarisation needs a separate Apple Developer ID.

## Why an Open Source certificate

A code-signing signature removes the Windows "Unknown publisher" warning, proves
the installer was not altered after release, and lets Microsoft SmartScreen
build reputation for the publisher over time. The certificate will not be used
to sign software sold as a separate commercial product.
