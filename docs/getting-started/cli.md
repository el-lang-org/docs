# CLI reference

`el` operates on packages; `elc` compiles one source file.

```text
el --help
el --version
el check [--locked] [--json]
el build [--release] [--locked]
el b [--release] [--locked]
el run [--release] [--locked] [-- <arguments>...]
el r [--release] [--locked] [-- <arguments>...]
el test [--release] [--locked] [--timeout <seconds>] [<filter>]
el fmt [--check] [<file.ell> | -]
el doc [<name>]
el lsp
el emit llvm-ir --module <Module>

elc --help
elc --version
elc [--release] [-o executable] source.ell
```

## Project discovery

Project commands use the nearest `el.toml` in the current directory or an
ancestor. A missing manifest is an error for package checks and builds.
Help, version, `el doc`, and `elc` need no project. `el fmt file.ell`, `el fmt -`, and
standalone-file diagnostics through `el lsp` also work without a manifest.

## el check

Resolves dependencies and checks every source declaration without emitting
machine code. `--locked` requires the existing `el.lock` to remain unchanged.
Packages declaring foreign functions require [native FFI consent](/std/ffi).
Successful checks report these package IDs on standard error.

### JSON output

`el check --json` writes the result as one JSON object on one line of standard
output, for editors, scripts, and coding agents. Standard error stays empty, and
the exit status is the same as without `--json`. Here is one result with line
breaks added:

```json
{"version":1,
 "diagnostics":[
   {"severity":"error","code":"E2113","message":"expected `i32`, found `string`",
    "file":"src/main.ell","span":{"start":164,"end":167,"line":8,"column":11},
    "labels":[],"notes":[],"help":null}],
 "native_packages":[]}
```

| Member | Value |
| --- | --- |
| `version` | `1`, the version of this format. |
| `diagnostics` | The errors or warnings, in the order of the text output. Empty for a clean package. |
| `native_packages` | The packages that the text output names in `native FFI:` lines. Empty when the check fails. |

Each diagnostic has all of these members:

| Member | Value |
| --- | --- |
| `severity` | `"error"` or `"warning"`. |
| `code` | The diagnostic code, or `null` for an error outside EL source, such as one in the lockfile. |
| `message` | The message without its code and position. |
| `file` | The path relative to the package. In a dependency it starts with that package's namespace, as in `Dep/src/lib.ell`; in the standard library it is `stdlib/...`. `null` when there is no file. |
| `span` | `start` and `end`, zero-based byte offsets with `end` exclusive, and the one-based `line` and `column` of `start`. `null` when there is no position. |
| `labels` | Related places, each with `message`, `file`, and `span`. |
| `notes` | A list of notes. |
| `help` | A suggestion, or `null`. |

Ignore members that you don't know: new ones can be added without a new
`version`.

## el build and el b

`el b` is an exact alias for `el build`, with the same options and output.

Checks and builds the manifest's executable target. Library-only packages have
no executable target and use `el check` instead. `--release` enables
optimization with the same language semantics; `--locked` applies lockfile
rules. Each option may occur once in either order.

Outputs are written beneath the manifest root at
`build/<target-triple>/<debug-or-release>/<package-name>`.
Development builds include DWARF line tables and function names with low
optimization. Release builds omit debug information. Local-variable and type
debug information are unavailable. See [Debug an EL program](/contributing/building#debug-an-el-program).

With `[native].isolated` libraries, the build also writes
`<package-name>-ffi-helper` beside the executable. Deploy both files together.
See [Isolate a native library](/std/ffi#isolate-a-native-library).

## Reuse an unchanged build

`el build`, `el run`, and `el test` reuse their executable when the build inputs
match the recorded fingerprint. Changes to source files, dependency sources,
manifests, the compiler, the profile, or native link options trigger a rebuild.

When nothing changed, `el build` and `el run` also skip parsing and checking, and
print the recorded warnings again. `el check` does the same in a package that has
a `build/` directory; it keeps its record in `build/.el/check` and never creates
the directory itself. `el test` and `el emit` always check the package.

Build metadata lives beside the executable in `el-build-metadata.toml`.
Tests use a separate `el-test-build-metadata.toml`; filters and timeouts share
the same test executable. Missing metadata, executables, or required isolated
FFI helpers trigger a rebuild.

The fingerprint does not inspect native library files, the linker, or linker
environment variables. If those change, delete the executable or the project's
`build` directory to force a rebuild.

## el run and el r

Builds the executable and launches it. `el r` is an exact alias. Program
arguments follow `--`:

```sh
el run --release -- input.txt --verbose
```

The program inherits the current directory, environment, and standard streams.
`el` preserves the program's exit status and Unix signal termination. A failed
build never launches an older executable.

## el test

Discovers public `test_*` functions with no parameters in the root package.
Each returns `Assert.Result`. Tests run sequentially in separate processes, so
a crashed test does not stop later tests.

```sh
el test
el test --release --locked --timeout 10 test_arithmetic
```

The optional filter is a case-sensitive substring of the fully qualified test
name. A filter selecting no tests is an error. `--timeout` takes a positive
whole number of seconds and kills tests that exceed it; by default there is no
timeout. The report contains one `ok` or `FAIL` line per test and a summary.
Exit status is 0 only when every selected test passes.

See [Assert](/std/assert) for a complete test example, and
[Property](/std/property) for tests on generated inputs. Tests do not run in
parallel, and there are no setup or teardown hooks.

## el fmt

Formats package sources in place, one file, or standard input:

```sh
el fmt
el fmt --check
el fmt src/main.ell
el fmt - < src/main.ell
```

`--check` reports layout differences without rewriting files and exits 1 when
formatting differs. Formatting normalizes indentation and spacing, preserves
comments and AST meaning, and does not wrap lines or reorder declarations.

## el doc

Prints the reference of the standard library from the compiler itself, so it
always matches your version. `el doc` lists the modules, `el doc Map` prints one
module, and a qualified name prints one function or type:

```sh
el doc Map.put
```

```text
fn Map.put[K: Eq + Hash, V](map: Map[K, V], key: K, value: V) -> Map[K, V]

Returns `map` with `key` set to `value`. A new key goes last; an existing one
keeps its position. `map` itself does not change.
```

An unknown name is an error, with a `did you mean` suggestion when a similar name
exists. `el doc` does not cover built-in protocols such as `Eq`, or your own
packages.

## el lsp

Serves the Language Server Protocol over standard input and output. Features
include source diagnostics, name completion, document formatting, and hover with
the signature of functions, including unsaved buffers. Go-to-definition, rename,
and inferred-expression hover are not implemented.

Files in a loadable project receive project diagnostics. A loose `.ell` file,
or a file whose project fails to load, receives standalone parser, resolver,
and type diagnostics for its own buffer. Project-loading errors also appear in
the client's LSP log. Completion and hover require a loadable project.
Formatting works without one. Closing a document clears its diagnostics.

Diagnostics retain notes and help. Clients that support related locations can
show secondary labels in project and dependency files. Other labels appear as
text with a path, line, and column. Embedded standard-library labels always use
text locations such as `stdlib/string.ell:line:column`.

The [Neovim setup guide](/getting-started/neovim) covers installation,
indentation, highlighting, and diagnostics. The bundled plugin supports Neovim
0.11+, with one server per manifest project and directory roots for loose files.

## el emit llvm-ir

`el emit llvm-ir --module Main` writes one package-relative module's LLVM IR to
standard output after resolution and checking. LLVM text and symbol names are
diagnostic output with no stable compatibility contract.

## elc

Compiles exactly one `.ell` module without manifest discovery, dependencies,
lockfiles, or project build metadata. It requires a public, nongeneric
`Main.main()` returning `unit` or `i32`. Normal completion of `unit` exits 0;
an `i32` result supplies the process status.

By default the executable uses the source stem in the current directory.
`-o` or `--output` selects a path; `--release` enables optimization.
`elc` has no manifest opt-in for package FFI.

## Warnings and diagnostics

After a successful check, `el check`, `el build`, `el run`, and `el test` print
warnings to standard error. Warnings never change the exit status. A compilation
with errors reports only errors. `el lsp` publishes warnings with LSP severity 2.

| Code | Condition |
| --- | --- |
| `W0001` | A local binding or parameter is never read. |
| `W0002` | A private function is never referenced by another function. |
| `W0003` | A statement follows `return`, `break`, or `continue` in the same block. |
| `W0004` | A module alias (`@alias`) is never used. |
| `W0005` | A function opens a file, a socket, a child process, or foreign memory and never closes it. |

A leading `_` exempts a binding or function from `W0001` or `W0002`. A capture
counts as a read, and an assignment to a mutable local counts as a use.
`W0003` reports the first unreachable statement. There is no option to disable
warnings or treat them as errors.

Save this in a project's `src/main.ell`:

```el
module Main

# Returns exit status 0; the unused binding demonstrates W0001.
fn main() -> i32 do
	unused = 5
	_kept = 6
	0
end
```

`el check` exits 0 and includes this warning:

```text
warning[W0001]: unused variable `unused`
```

### Resources that are never closed

`W0005` finds a resource that leaks:

```el
fn first_line_size(path: string) -> usize do
	match File.open_read(path) do
		{:ok, file} ->
			match IO.binread_line(file) do
				{:ok, line} -> Bytes.byte_size(line)
				_ -> 0
			end
		{:error, _, _} -> 0
	end
end
```

```text
warning[W0005]: `file` holds a `File.Reader` that is never closed
  = help: close it with `defer do _closed = File.close(file) end`; if it stays open on purpose, prefix the name with an underscore: `_file`
```

Put the `defer` from the help text at the start of the arm. The warning covers
`File.Reader`, `File.Writer`, `Net.Stream`, `Net.Listener`, `Subprocess.Child`, and
`Ffi.Memory`.

The compiler warns only when it can see every use of the resource. Returning it,
storing it, or passing it to your own function hands the duty to close it on, so no
warning follows. A child process counts only when the function always waits for
it, because closing a child ends it. There is also no warning in `main`, in a
test, or in the body of an actor, because files, sockets, and memory are released
when those end. A child process that `main` leaves open keeps running. One closing
call anywhere silences the warning, so a path that misses it is not found.

### Suggestions and recovery

Unknown names can include `did you mean` help for values, functions, fields,
types, and modules. Syntax recovery reports trailing text at the unexpected
token and an unclosed delimiter at its opening token, while collecting
independent errors from later statements.

## Conventions and exit codes

Command names and options are case-sensitive. Diagnostics use standard error,
except those of `el check --json`. `--version` prints the executable name, the
compiler version, and the source commit it was built from, such as
`el 0.1.0 8416acccdb19`. Options belong to their command; there is no global project-directory,
verbosity, color, or target flag.

| Status | Meaning |
| --- | --- |
| `0` | Successful command, or normally completed `unit` program |
| `1` | Reported source, manifest, dependency, build, launch, or test failure |
| `2` | Malformed command invocation |

`el run` forwards the program's status, including other nonzero values.
