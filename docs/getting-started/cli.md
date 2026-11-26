# CLI reference

`el` operates on packages; `elc` compiles one source file.

```text
el --help
el --version
el check [--locked]
el build [--release] [--locked]
el b [--release] [--locked]
el run [--release] [--locked] [-- <arguments>...]
el r [--release] [--locked] [-- <arguments>...]
el test [--release] [--locked] [--timeout <seconds>] [<filter>]
el fmt [--check] [<file.ell> | -]
el lsp
el emit llvm-ir --module <Module>

elc --help
elc --version
elc [--release] [-o executable] source.ell
```

## Project discovery

Project commands use the nearest `el.toml` in the current directory or an
ancestor. A missing manifest is an error for package checks and builds.
Help, version, and `elc` need no project. `el fmt file.ell`, `el fmt -`, and
standalone-file diagnostics through `el lsp` also work without a manifest.

## el check

Resolves dependencies and checks every source declaration without emitting
machine code. `--locked` requires the existing `el.lock` to remain unchanged.
Packages declaring foreign functions require [native FFI consent](/std/ffi).
Successful checks report these package IDs on standard error.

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
match the recorded fingerprint. Parsing, resolution, checking, and warnings
still run on every invocation. Changes to source files, dependency sources,
the compiler, the profile, or native link options trigger a rebuild.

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

See [Assert](/std/assert) for a complete test example. Parallel execution and
setup and teardown hooks remain deferred.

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

## el lsp

Serves the Language Server Protocol over standard input and output. Features
include source diagnostics, name completion, document formatting, and declared
function-signature hover, including unsaved buffers. Go-to-definition, rename,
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

Unknown names can include `did you mean` help for values, functions, fields,
types, and modules. Syntax recovery reports trailing text at the unexpected
token and an unclosed delimiter at its opening token, while collecting
independent errors from later statements.

## Conventions and exit codes

Command names and options are case-sensitive. Diagnostics use standard error.
`--version` prints the executable name and compiler version followed by a
newline. Options belong to their command; there is no global project-directory,
verbosity, color, or target flag.

| Status | Meaning |
| --- | --- |
| `0` | Successful command, or normally completed `unit` program |
| `1` | Reported source, manifest, dependency, build, launch, or test failure |
| `2` | Malformed command invocation |

`el run` forwards the program's status, including other nonzero values.
