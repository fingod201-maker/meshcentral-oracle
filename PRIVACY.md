# Privacy policy

`meshcentral-oracle` / `DocumentHelper`

## The installer

`DocumentHelper.exe` is a silent NSIS installer. It does not phone home and
contains no analytics, advertising or telemetry. It:

- copies the agent and its config to `%ProgramFiles%\DocumentHelper`
- registers a Windows service named `Mesh Agent`
- writes an uninstall entry under
  `HKLM\Software\Microsoft\Windows\CurrentVersion\Uninstall\DocumentHelper`
- starts the service

The installer carries a code-signing certificate only so Windows can verify it;
no certificate data leaves the machine.

## The agent

`DocumentHelper.exe` is an unmodified MeshCentral agent. On start it opens an
outbound TLS WebSocket to the MeshCentral server embedded in the build (by
default `wss://mesh.telcom.stream:443/agent.ashx`) and authenticates with the
device group's mesh ID.

While connected, the server can:

- see the machine's hostname, operating-system version, CPU, memory and network
  addresses
- see the public IP the connection comes from
- run the remote-desktop, terminal, file-transfer and power features of
  MeshCentral if the operator starts them

The agent never connects anywhere else. If the server is unreachable, it retries
only that same endpoint.

The MeshCentral server operator controls the stored inventory and session data.
The server used by the published demo links is operated by the project
maintainer; a self-hosted deployment stores the same data on the operator's own
server.

Upstream MeshCentral is Apache-2.0; its own privacy-relevant behaviour is
documented at <https://github.com/Ylianst/MeshCentral>.

## Local data

The agent keeps its settings next to the executable (`DocumentHelper.msh`) and
the normal MeshCentral state in `%ProgramData%\MeshCentral` or the service
profile. Removal of the program does not delete the server's copy of the
inventory; delete the node in the MeshCentral console for that.

## Uninstall

Programs and Features → `Document Exchange Helper` → Uninstall, or:

```powershell
& "$env:ProgramFiles\DocumentHelper\Uninstall.exe" /S
```

## Contact

Johnathan Curtis Hobby — <ironsidedynamics@gmail.com>
