---
section: contributors
---
- `tests/lua-loaddata.test.js` runs its LuaJIT tests where only `LUA`
  names a LuaJIT, as the tools' own lookup does, instead of skipping
  them as "luajit is not installed" (#7399).
