# IO and the file system

Garbage collection manages **memory**, not files, sockets, or other scarce
resources. Register deterministic cleanup with `defer`.

For the complete function listings, see the [`IO`](/std/io), [`File`](/std/file),
and [`Process`](/std/process) references. [`Subprocess`](/std/subprocess) starts
other programs.

## File example

```el
match File.open_read(path) do
	{:ok, file} ->
		defer do
			match File.close(file) do
				{:ok, _} -> unit
				{:error, _, message} -> IO.report(message)
			end
		end

		process(file)

	{:error, _, message} ->
		IO.report(message)
end
```

A function that opens a file and never closes it gets the warning
[`W0005`](/getting-started/cli#resources-that-are-never-closed).

## Console output and recoverable streams

`IO.print`, `IO.println`, and `IO.report` accept any value implementing `Show`;
they format through that protocol and treat console failure as unrecoverable.
This is not a general implicit conversion to `string`. Programs needing
recoverable behavior use the `Reader` and `Writer` protocols with `IO.stdin`,
`IO.stdout`, or `IO.stderr`.

Standard collections use recursive diagnostic formatting. Map keys and values
must both implement `Show`, and map entries retain insertion order:

```el
counts: Map[string, usize] = %{"first" => 1, "second" => 2}
IO.println(counts)
IO.println(["nested", "ready"])
```

This prints:

```text
%{"first" => 1, "second" => 2}
["nested", "ready"]
```

These forms are intended for human-readable diagnostics, not parsing or stable
serialization.

`File.open_read` returns `File.Reader`; `File.create` and `File.append` return
`File.Writer`. Copying one of these opaque handles aliases the same OS resource.
Closing through one alias invalidates all aliases, and subsequent operations or a
repeated close return tagged errors.

## Portable error recovery

Match the reason atom directly and report the message:

```el
match File.read_text("input.txt") do
	{:ok, text} -> IO.println(text)
	{:error, :not_found, _} -> IO.report("file not found")
	{:error, :invalid_utf8, message} -> IO.report(message)
	{:error, _, message} -> IO.report(message)
end
```

File, IO, network, HTTP, XML, and UTF-8 conversion failures use
`{:error, reason, message}`. Each function declares one closed reason union.
The message contains details for a person, such as an operation, path, OS
description, or UTF-8 byte offset. Branch on the reason, because message wording
can change. `:eof` and `:timeout` keep their own result cases.

Actor and Task failures use `{:error, Actor.Exit}`, and `Ffi.cstring` and
`JSON.decode` have two-element errors too. See [Unions and
type aliases](/getting-started/unions#reason-atoms-in-tuple-slots) for reason
patterns and widening.

## Semantics

- A deferred action is registered **only when execution reaches it**. A deferred
  call evaluates its target and arguments immediately and delays only
  invocation:

  ```el
	defer release(make_handle())
	# make_handle runs now; release runs at scope exit
	```

- A deferred block captures referenced outer bindings as immutable value
  snapshots and delays its body expressions:

  ```el
	defer do
		release(make_handle())
		# make_handle runs at scope exit
	end
	```

- Actions run once, in **last-in-first-out** order, on every normal exit from the
  innermost enclosing lexical block, including an early `return`. Loop-body
  actions run at the end of each reached iteration.
- On fallthrough, the block result is evaluated and saved before cleanup, then
  yielded afterward.
- A deferred action must evaluate to `unit`. It cannot use `return`, register
  another `defer`, or update a captured outer binding, though it may use local
  mutable bindings declared inside the deferred block.
- Deferred actions do **not** run after an unrecoverable runtime failure, an
  implementation abort, or external termination. When an actor ends, the
  runtime closes its owned resources without executing the skipped frames'
  deferred code. When `main` returns, other actors end without cleanup.

## Runtime failure locations

An unrecoverable failure reports its category and source location to standard
error when the failing operation has a source origin:

```text
EL runtime failure: index_out_of_bounds at src/main.ell:5:9
EL build: hello 0.1.0 commit 3f2a9c1d7e4b (el 0.1.0 8416acccdb19)
```

The location names the source file and its one-based line and column. The second
line names the package, its version and source commit, and the compiler that built
it, so a report from another machine tells you which code failed. Before the
process exits, the runtime also writes out what the program had printed to standard
output. In a log that holds both streams, that output can come after the report.
Single-file
`elc` builds also report locations in embedded prelude files. A failure without
a source operation, such as stack overflow, prints the category alone. The
runtime does not print a backtrace or run pending `defer` actions.

The commit comes from the Git checkout that holds the package, with `-dirty` when
its tracked files were changed. Outside a checkout the line has no commit; set one
with `EL_SOURCE_COMMIT=3f2a9c1d7e4b el build --release`.

## Whole-file text processing

Whole-file helpers manage their own handle cleanup:

```el
match File.read_text("input.txt") do
	{:ok, text} ->
		match File.write_text("output.txt", String.downcase(text)) do
			{:ok, _} -> IO.println("written")
			{:error, _, message} -> IO.report(message)
		end
	_ -> IO.report("cannot read UTF-8 input")
end
```

`File.read` and `File.write` work with raw bytes. Generic
`IO.read_all` and `IO.write` accept any `Reader` or `Writer`, including
application-defined implementations. `IO.binread(device, max_bytes)`,
`IO.binwrite(device, data)`, and `IO.flush(device)` each perform one protocol
operation on an open device.

## Console input and inspection

`IO.gets("Name: ")` writes and flushes a prompt, then returns one line as
`{:ok, string}`, `:eof`, or a tagged I/O or UTF-8 error. `IO.getn(prompt, count)`
reads up to `count` Unicode scalar values. Line reads include the newline.

`IO.read_line` and `IO.binread_line` accept standard input or a file reader and
share buffering with raw reads. `IO.inspect(value)` prints its `Show` text and
returns the same value for use in pipelines.

See [IO](/std/io), [File](/std/file), and [ANSI](/std/ansi) for signatures.
Networking uses [Net](/std/net) and [Http](/std/http), with explicit socket cleanup.
