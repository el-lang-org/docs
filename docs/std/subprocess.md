# Subprocess

`Subprocess` starts other programs, talks to them through pipes, signals them,
and collects their exit status. [Process](/std/process) covers the running
program itself: its arguments and environment.

```el
match Subprocess.run("uname", ["-s"], Subprocess.options()) do
	{:ok, done} ->
		match String.from_bytes(done.stdout) do
			{:ok, text} -> IO.print(text)
			{:error, _, message} -> IO.report(message)
		end
	{:error, _, message} -> IO.report(message)
end
```

There is no shell. The arguments reach the program as they are, so nothing is
quoted, split, or expanded.

A child belongs to the actor that started it, like a file or a socket. Use it
from that actor and release it with `Subprocess.close`. When an actor other than
`main` ends without closing a child, the runtime kills the child and collects it.
When `main` returns, the program ends at once, and children that are still open
keep running. Close them, or wait for them, before `main` returns.

## Types

```el
@type Subprocess.Stdio = :inherit | :null | :pipe
@type Subprocess.Signal = :term | :kill | :int | :hup
@type Subprocess.Status = {:exited, i32} | {:signaled, i32}
@type Subprocess.SpawnErrorReason = :not_found | :permission_denied | :invalid_input | :other
@type Subprocess.ReadErrorReason = :closed | :other
@type Subprocess.WriteErrorReason = :closed | :broken_pipe | :other
@type Subprocess.Stream = Subprocess.Child | Subprocess.Input | Subprocess.Output
```

`Status` is `{:exited, code}` with the exit code from 0 to 255, or
`{:signaled, number}` with the number of the signal that ended the child, such
as 9 for `SIGKILL`.

`Options` and `Completed` belong to `Subprocess`:

```el
struct Options do
	env: [{string, string}]
	remove_env: [string]
	clear_env: bool
	directory: Option[string]
	stdin: Subprocess.Stdio
	stdout: Subprocess.Stdio
	stderr: Subprocess.Stdio
end

struct Completed do
	status: Subprocess.Status
	stdout: bytes
	stderr: bytes
end
```

`env` sets variables on top of the inherited environment, or on an empty one
when `clear_env` is true. `remove_env` names inherited variables that the child
does not get. `directory` is the child's working directory; `:none` keeps this
program's. Each standard stream is shared with this program (`:inherit`),
connected to the null device (`:null`), or connected to a pipe (`:pipe`).

`Child`, `Input`, and `Output` are opaque handles, and copies share one
resource. `Input` implements [Writer](/std/writer) and `Output` implements
[Reader](/std/reader), so the [IO](/std/io#generic-readers-and-writers) functions
work on them.

## Start a program

### Subprocess.options

```el
Subprocess.options() -> Subprocess.Options
```

Returns the default settings: the child inherits the environment, the working
directory, and all three standard streams. Change fields with a struct update.

```el
quiet = %{Subprocess.options() | stdout: :pipe, stderr: :null}
```

### Subprocess.run

```el
Subprocess.run(program: string, arguments: [string], options: Subprocess.Options) -> {:ok, Subprocess.Completed} | {:error, Subprocess.SpawnErrorReason, string}
```

Runs `program` with `arguments` to the end and collects what it writes. Standard
output and error are always piped and read together, so a child that fills one
pipe cannot stall. Standard input follows `options.stdin`, with `:pipe` read as
`:null` because nothing could write it.

Returns `{:ok, completed}` with the status and both outputs, or `{:error,
reason, message}` when the program does not start or reading its output fails
(`:other`). A nonzero exit is not an error: check `completed.status`.

```el
match Subprocess.run("false", [], Subprocess.options()) do
	{:ok, done} ->
		match done.status do
			{:exited, code} -> IO.println("exit #{code}")
			{:signaled, number} -> IO.println("signal #{number}")
		end
	{:error, _, message} -> IO.report(message)
end
# Prints exit 1.
```

### Subprocess.spawn

```el
Subprocess.spawn(program: string, arguments: [string], options: Subprocess.Options) -> {:ok, Subprocess.Child} | {:error, Subprocess.SpawnErrorReason, string}
```

Starts `program` and returns while it runs. `arguments` does not include the
program name. A `program` without a `/` is searched for in this program's
`PATH`. One with a `/` is a path, relative to `options.directory` when that is
set.

Returns `{:ok, child}` or `{:error, reason, message}`. `reason` is `:not_found`
when the program or the working directory does not exist, `:permission_denied`
when it may not be run, `:invalid_input` when a program, argument, variable, or
directory contains a NUL character or is empty where it must not be, or when a
variable name contains `=`, and `:other` for anything else. The message names the program, for example `"spawn
nosuch: no such file or directory"`. Release the child with `Subprocess.close`.

```el
match Subprocess.spawn("sleep", ["10"], Subprocess.options()) do
	{:ok, child} ->
		defer do _closed = Subprocess.close(child) end
		IO.println("started")
	{:error, :not_found, message} -> IO.report(message)
	{:error, _, message} -> IO.report(message)
end
```

### Subprocess.os_pid

```el
Subprocess.os_pid(child: Subprocess.Child) -> i64
```

Returns the operating system's process ID of the child, for logs and for tools
outside EL. The ID can name another process once the child has been collected.

```el
match Subprocess.spawn("sleep", ["1"], Subprocess.options()) do
	{:ok, child} ->
		defer do _closed = Subprocess.close(child) end
		IO.println(Subprocess.os_pid(child) > 0)
	{:error, _, message} -> IO.report(message)
end
```

## Talk to a child

This example writes to `sort`, sends end of file by closing its input, and reads
the first sorted line:

```el
piped = %{Subprocess.options() | stdin: :pipe, stdout: :pipe}
match Subprocess.spawn("sort", [], piped) do
	{:ok, child} ->
		defer do _closed = Subprocess.close(child) end
		match {Subprocess.stdin(child), Subprocess.stdout(child)} do
			{{:some, input}, {:some, output}} ->
				_written = IO.write(input, "pear\napple\n")
				_sent = Subprocess.close(input)
				match Subprocess.read_line(output) do
					{:ok, line} -> IO.print(line)
					:eof -> IO.println("no output")
					{:error, _, message} -> IO.report(message)
				end
			_ -> IO.report("not piped")
		end
	{:error, _, message} -> IO.report(message)
end
# Prints apple.
```

### Subprocess.stdin

```el
Subprocess.stdin(child: Subprocess.Child) -> Option[Subprocess.Input]
```

Returns the child's standard input as `{:some, input}` when `options.stdin` was
`:pipe`, otherwise `:none`. Write to it with `IO.write` or `IO.binwrite`, and
close it with `Subprocess.close` to send end of file. A write fails with
`:broken_pipe` when the child closed its input or ended.

```el
fn send_text(child: Subprocess.Child, text: string) -> unit do
	match Subprocess.stdin(child) do
		{:some, input} ->
			match IO.write(input, text) do
				{:ok, _} -> unit
				{:error, _, message} -> IO.report(message)
			end
		:none -> IO.report("stdin is not piped")
	end
end
```

### Subprocess.stdout

```el
Subprocess.stdout(child: Subprocess.Child) -> Option[Subprocess.Output]
```

Returns the child's standard output as `{:some, output}` when `options.stdout`
was `:pipe`, otherwise `:none`. Reading waits for only the calling actor.

```el
fn output_size(child: Subprocess.Child) -> usize do
	match Subprocess.stdout(child) do
		{:some, output} ->
			match IO.read_all(output) do
				{:ok, data} -> Bytes.byte_size(data)
				{:error, _, _} -> 0
			end
		:none -> 0
	end
end
```

### Subprocess.stderr

```el
Subprocess.stderr(child: Subprocess.Child) -> Option[Subprocess.Output]
```

Returns the child's standard error as `{:some, output}` when `options.stderr`
was `:pipe`, otherwise `:none`. When you pipe both outputs, read both: a child
that fills a pipe nobody reads waits. `Subprocess.run` does this for you.

```el
fn first_error(child: Subprocess.Child) -> Option[string] do
	match Subprocess.stderr(child) do
		{:some, output} ->
			match Subprocess.read_line(output) do
				{:ok, line} -> {:some, line}
				_ -> :none
			end
		:none -> :none
	end
end
```

### Subprocess.read_line

```el
Subprocess.read_line(output: Subprocess.Output) -> {:ok, string} | :eof | {:error, Subprocess.ReadErrorReason | :invalid_utf8, string}
```

Reads one line from `output` as UTF-8, including the trailing `\n` when present.
A last line without one is returned as is. Returns `:eof` once the child closed
the stream and no data remains. Text that is not UTF-8 gives `:invalid_utf8`,
and the line is still consumed.

```el
fn print_lines(output: Subprocess.Output) -> unit do
	while true do
		match Subprocess.read_line(output) do
			{:ok, line} -> IO.print(line)
			:eof -> return unit
			{:error, _, message} ->
				IO.report(message)
				return unit
		end
	end
end
```

### Subprocess.binread_line

```el
Subprocess.binread_line(output: Subprocess.Output) -> {:ok, bytes} | :eof | {:error, Subprocess.ReadErrorReason, string}
```

As `read_line`, but returns the line's raw bytes. Line reads and `Reader.read`
on the same output share one buffer, so you can mix them.

```el
fn line_size(output: Subprocess.Output) -> usize do
	match Subprocess.binread_line(output) do
		{:ok, line} -> Bytes.byte_size(line)
		_ -> 0
	end
end
```

## Wait, signal, and close

### Subprocess.wait

```el
Subprocess.wait(child: Subprocess.Child) -> {:ok, Subprocess.Status} | {:error, :closed | :other, string}
```

Waits until the child ends and returns `{:ok, status}`. Only the calling actor
waits; other actors keep running. Waiting again returns the same status. Fails
with `:closed` after `close`, and with `:other` when something outside EL
collected the process.

```el
fn finished_well(child: Subprocess.Child) -> bool do
	match Subprocess.wait(child) do
		{:ok, {:exited, 0}} -> true
		_ -> false
	end
end
```

### Subprocess.wait_within

```el
Subprocess.wait_within(child: Subprocess.Child, millis: i64) -> {:ok, Subprocess.Status} | :timeout | {:error, :closed | :other, string}
```

As `wait`, but returns `:timeout` when the child is still running after `millis`
milliseconds. Zero or less looks once without waiting. The child keeps running
after a timeout.

```el
fn stop_after(child: Subprocess.Child, millis: i64) -> unit do
	match Subprocess.wait_within(child, millis) do
		:timeout ->
			_sent = Subprocess.signal(child, :kill)
		_ -> unit
	end
end
```

### Subprocess.signal

```el
Subprocess.signal(child: Subprocess.Child, signal: Subprocess.Signal) -> {:ok, unit} | {:error, :exited | :closed | :unsupported, string}
```

Sends `SIGTERM`, `SIGKILL`, `SIGINT`, or `SIGHUP` to the child. Returns
`:exited` once `wait`, `wait_within`, or `close` has collected the child, and
`:closed` after `close`. A child that has ended but was not collected yet takes
the signal without effect. `:unsupported` is for a target without that signal,
which no Unix target is.

```el
match Subprocess.spawn("sleep", ["30"], Subprocess.options()) do
	{:ok, child} ->
		defer do _closed = Subprocess.close(child) end
		_sent = Subprocess.signal(child, :term)
		match Subprocess.wait(child) do
			{:ok, status} -> IO.println(status)
			{:error, _, message} -> IO.report(message)
		end
	{:error, _, message} -> IO.report(message)
end
# Prints {:signaled, 15}.
```

### Subprocess.close

```el
Subprocess.close(stream: Subprocess.Stream) -> {:ok, unit} | {:error, :other, string}
```

Releases a child, an input, or an output. Closing an input sends end of file to
the child. Closing an output stops reading it. Closing a child kills it with
`SIGKILL` if it has not been collected yet, collects it, and closes its pipes
that are still open. So call `wait` first when the child should finish its work.

Returns `{:ok, unit}`, or `{:error, :other, message}` when the stream was
already closed or the host call fails. Every copy of the handle becomes invalid.

```el
match Subprocess.spawn("sleep", ["30"], Subprocess.options()) do
	{:ok, child} ->
		match Subprocess.close(child) do
			{:ok, _} -> IO.println("closed")
			{:error, _, message} -> IO.report(message)
		end
	{:error, _, message} -> IO.report(message)
end
```
