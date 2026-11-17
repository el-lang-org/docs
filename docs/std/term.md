# Term

`Term` detects terminals, reads their size, and manages raw input mode. It is a
prelude module. [ANSI](/std/ansi) returns escape sequences; the
[Tui package](/packages/tui) combines both modules into an event loop.

`Term.Raw` is an opaque session handle. Only one raw session may be active in
a process. Terminal operations are Unix-only. On Windows, `is_tty` returns
`false`, `size` fails, and `enable_raw` returns `{:error, :not_a_tty}`.

## Term.is_tty

```el
Term.is_tty(fd: i32) -> bool
```

Returns whether file descriptor `fd` refers to a terminal. Descriptors `0`, `1`,
and `2` are standard input, output, and error. Invalid or closed descriptors
return `false`. The call does not change terminal state.

```el
if Term.is_tty(1) do
	IO.println("#{ANSI.green()}ready#{ANSI.reset()}")
else
	IO.println("ready")
end
```

## Term.size

```el
Term.size() -> {:ok, {u16, u16}} | {:error, :not_a_tty}
```

Returns the terminal's `{rows, columns}`. It tries standard output, then input,
then error. If none is a terminal or the reported size is zero, it returns
`{:error, :not_a_tty}`. The call does not change terminal state.

```el
match Term.size() do
	{:ok, {rows, columns}} -> IO.println("#{rows} rows, #{columns} columns")
	{:error, :not_a_tty} -> IO.report("terminal size unavailable")
end
```

## Term.enable_raw

```el
Term.enable_raw() -> {:ok, Term.Raw} | {:error, :not_a_tty} | {:error, :other, string}
```

Switches standard input to raw mode without line editing, echo, or signal keys.
Returns a handle for `Term.restore`. A nonterminal input returns
`{:error, :not_a_tty}`. An existing session or an OS failure returns
`{:error, :other, message}`. Raw input reports Ctrl+C as bytes rather than
sending SIGINT. Write `"\r\n"` for line endings in raw mode.

```el
match Term.enable_raw() do
	{:ok, raw} ->
		IO.binread(IO.stdin(), 1)
		Term.restore(raw)
	{:error, :not_a_tty} -> IO.report("run in a terminal")
	{:error, :other, message} -> IO.report(message)
end
```

Enabling raw mode arms a runtime restore hook. The runtime restores saved
terminal settings on normal process exit, a runtime failure that ends the
process, SIGINT, SIGTERM, and SIGHUP. A failure that ends only a child actor
leaves the session active. `defer` alone cannot provide this guarantee because a runtime
failure skips deferred code. SIGKILL, SIGQUIT, SIGABRT, and native-code crashes are outside the guarantee.

The hook restores terminal settings. It does not leave the alternate screen
or show a hidden cursor. See [Terminal cleanup](/getting-started/terminal-uis#terminal-cleanup).

## Term.restore

```el
Term.restore(raw: Term.Raw) -> unit
```

Restores the settings saved by `enable_raw` and disarms its restore hook.
Call it from the actor that enabled raw mode, before final output. It is safe
to call more than once or from a `defer`; subsequent calls do nothing.

```el
match Term.enable_raw() do
	{:ok, raw} ->
		defer do Term.restore(raw) end
		IO.binread(IO.stdin(), 1)
		unit
	{:error, :not_a_tty} -> IO.report("run in a terminal")
	{:error, :other, message} -> IO.report(message)
end
```
