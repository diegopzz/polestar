---
section: contributors
---
- Under a LuaJIT built with the Lua 5.2 option, a walking search no longer
  ends "error" when its arena is prefilled past the slice's deadline: the
  prefill takes its checkpoint inside a coroutine only (#7361).
