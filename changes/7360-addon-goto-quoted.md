---
section: contributors
---
- The addon loads under a LuaJIT built with the Lua 5.2 option (Ubuntu
  26.04's package), which reserves `goto`: the 20 places that wrote it
  as a name write it quoted. Lua 5.1 and the official LuaJIT compile the
  19 files to the same bytecode (#7360).
