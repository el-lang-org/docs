# Standard library

The compiler supplies prelude modules and embeds the EL sources in `stdlib/`.
Module roots are reserved against package declarations and dependency root
namespaces. Functions use qualified names; the prelude imports no bare functions.

Reference signatures display type parameters and bounds, such as
`Math.abs[T: Number](x: T) -> T`. Calls infer their type arguments:
`Math.abs(-3)`. Signature notation is not expression syntax.

`el doc` prints the same signatures in your terminal, for example
`el doc Math.abs`.

## Collections

- [Array](/std/array), [List](/std/list), [Slice](/std/slice), and [Map](/std/map)
- [Set](/std/set), [Queue](/std/queue), and [Heap](/std/heap)
- [Enum](/std/enum) for generic traversal and callbacks

## Text and binary data

- [String](/std/string), [Rune](/std/rune), and [Buffer](/std/buffer)
- [Bytes](/std/bytes) and [Bits](/std/bits)
- [Format](/std/format) for padding and float precision
- [JSON](/std/json) for reading, building, and writing JSON
- [Record](/std/record) for converting structs to and from rows and JSON
- [Xml](/std/xml) for XML trees, parsing, and formatting

## I/O and networking

- [IO](/std/io) and [File](/std/file)
- [ANSI](/std/ansi) for terminal escape sequences and [Term](/std/term) for raw mode and terminal size
- [Net](/std/net) for TCP listeners and TCP or TLS client streams
- [Http](/std/http) for HTTP/1.1 clients, messages, and concurrent servers
- [Subprocess](/std/subprocess) for starting other programs
- [Native FFI](/std/ffi) for explicitly opted-in C calls and foreign memory

## Concurrency

- [Actor](/std/actor) for typed messages, calls, monitors, links, and names
- [Mailbox](/std/mailbox) for FIFO receive and timed receive
- [Task](/std/task) for asynchronous results, groups of tasks, and bounded parallel work
- [Supervisor](/std/supervisor) for one-for-one child restarts

## Numbers and system services

- [Integer](/std/integer) and [Float](/std/float) for prefix parsing
- [Math](/std/math) and [numeric conversions](/std/numeric)
- [Time](/std/time) and [Random](/std/random)
- [Process](/std/process), [OS](/std/os), and [Path](/std/path)
- [Log](/std/log) for leveled messages on standard error
- [Runtime](/std/runtime) for counters of the running program

## Tests

- [Assert](/std/assert) for assertions
- [Property](/std/property) for rules checked on generated inputs

Core protocols define static operations. See [Protocols](/getting-started/protocols)
and [Operators](/getting-started/operators) for arithmetic and Unicode infix dispatch.

## Packages

[Tui](/packages/tui) is an ordinary path dependency in `packages/tui`, built on
the `Term` and `ANSI` prelude modules. See [Build a terminal UI](/getting-started/terminal-uis).

## Core callable protocols

- [Show](/std/show) converts values to diagnostic text.
- [Reader](/std/reader) and [Writer](/std/writer) provide byte operations.
- [Numeric conversions and wrapping arithmetic](/std/numeric) list every integer wrapping function.
