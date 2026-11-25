# Network calls M3 Code makes

M3 Code sends no product analytics, crash reports, traces, Clerk auth beacons, Expo OTA pings, or
background upstream catalog/price fetches anywhere. Nothing leaves your machine except the traffic
you or your tools explicitly initiate:

- **Provider traffic**: your prompts, replies, and file context go to the model providers you
  configure (Anthropic, OpenAI, local servers, and so on), under their own privacy policies.
- **Provider CLI maintenance**: an explicit provider install/update action in Settings may query your configured npm registry. The fork performs no background version checks or downloads.
- **No app updates**: desktop, server, CLI, and mobile remote update checks are removed in this fork. Packaged builds carry no update feed and never contact an update server.

Diagnostics such as process CPU and memory history, server logs, and local crash logs stay on your
devices until you copy or share them yourself.
