---
section: contributors
---
- Nav3D scratch arena prefill only arms `Path.Checkpoint` inside a worker
  coroutine, not when `coroutine.running()` reports the main thread (LuaJIT
  built with the Lua 5.2 option). Avoids yields across the C boundary in
  routing tests (#7361).