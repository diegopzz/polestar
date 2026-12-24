---
section: contributors
---
- With LuaJIT as the only Lua, thirteen tests in eleven files of the
  Node suite no longer read the JIT's work as the addon's allocations
  or instructions, or as a guide still held: each measured script
  turns the JIT off first (#7315).
