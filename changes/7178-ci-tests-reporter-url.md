---
section: contributors
---
- `tools/ci-tests.sh` gives the base rerun's reporter to Node as a file URL:
  on Windows a plain path is refused, and a `#` in the checkout's path cut
  it short on every system (#7178).
