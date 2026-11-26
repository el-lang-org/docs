# Building from source

The source lives in the
[`el` repository](https://github.com/el-lang-org/el). The authoritative build
and validation instructions live in
[`BUILDING.md`](https://github.com/el-lang-org/el/blob/main/docs/BUILDING.md). This
page summarizes the commands for contributors.

```sh
git clone https://github.com/el-lang-org/el.git
cd el
```

## Linux build prerequisites

Darwin arm64 remains the only claimed native target. The accepted Linux target
is `aarch64-unknown-linux-gnu`, pending the remaining work and release gate.
Native builds, the thread-per-actor runtime, and aarch64 green threads have
landed. The epoll poller, OpenSSL TLS client, and isolated FFI helper remain
pending. Linux TLS and isolated FFI are not available yet. x86_64 Linux,
musl, Alpine, and cross-compilation remain unsupported.

A Linux build host needs glibc 2.35 or newer, Rust 1.100.0, LLVM 23.1.3 with a
shared `libLLVM`, GNU `make`, `ar`, `tar`, and a C11 compiler. Both GCC and
Clang must build the runtime. `libssl-dev` and runtime `libssl.so.3` are planned
prerequisites for the TLS phase.

The Makefile discovers LLVM through `llvm-config` on `PATH`, or uses an explicit
`LLVM_SYS_231_PREFIX`. It checks the version and shared-library mode and adds
the LLVM library directory to `LD_LIBRARY_PATH`. For direct Cargo commands:

```sh
export LLVM_SYS_231_PREFIX=/path/to/llvm
export LD_LIBRARY_PATH="$LLVM_SYS_231_PREFIX/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
cargo build --release -p el-cli --features managed-runtime --bins
```

`[native].frameworks` receives a manifest diagnostic on Linux. Use
`[native].libraries` for native library names.

Each green stack and its guard page consume kernel mappings. With
`vm.max_map_count=65530`, about 32,000 actors fit. `Actor.spawn` reports its
address-space failure when the limit is reached. Hosts needing more than
about 30,000 actors can raise the limit:

```sh
sudo sysctl vm.max_map_count=262144
```

## Rust workspace

Rust 1.100.0 is pinned by `rust-toolchain.toml`, including `rustfmt` and Clippy.
With the toolchain installed:

```sh
cargo build --workspace
cargo fmt --all -- --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
```

After Cargo has fetched the locked dependencies, the workspace also builds
offline:

```sh
cargo build --workspace --locked --offline
```

## Build and install native binaries

On Darwin arm64 with LLVM 23.1.3 installed:

```sh
make build-install INSTALL_DIR="$HOME/.local/bin"
```

`make build` compiles release `el` and `elc` with the native backend and managed
runtime. `make install` copies existing binaries. The default installation
folder is `$HOME/.local/bin`. `CARGO_TARGET_DIR` changes the Cargo output folder
for both targets. Override LLVM with `LLVM_SYS_231_PREFIX="/path/to/llvm"`.

The equivalent native Cargo build is:

```sh
LLVM_SYS_231_PREFIX=/opt/homebrew/opt/llvm \
  cargo build --release -p el-cli --features managed-runtime
```

A default `cargo build --workspace` supports frontend development without LLVM.
It does not enable native executable compilation.

## LLVM prerequisite

EL is pinned to LLVM 23.1.3 and Inkwell 0.11.0. Set `LLVM_SYS_231_PREFIX` to the
prefix containing `bin/llvm-config`. `llvm-sys` uses the prefix directly;
keep `PATH` unchanged so a system LLVM does not hide the Rust toolchain
selected by rustup. On Darwin arm64, the usual prefix is
`/opt/homebrew/opt/llvm`. Verify:

```sh
"${LLVM_SYS_231_PREFIX}/bin/llvm-config" --version   # must print 23.1.3
"${LLVM_SYS_231_PREFIX}/bin/llvm-config" --shared-mode
```

Enable the backend with `el-codegen`'s `llvm` feature; managed executable
builds also select `managed-runtime`:

```sh
cargo test -p el-codegen --features llvm,managed-runtime
```

A host without LLVM can type-check the private Inkwell API boundary without
linking or executing it:

```sh
cargo check -p el-codegen --features llvm-api-check --tests
```

## Boehm GC and runtime

The pinned Boehm GC 8.2.12 archive is vendored under
`runtime/vendor/boehm-gc/`. Milestone 5 encapsulates the native build behind
`el-runtime`:

```sh
cargo test -p el-runtime --features boehm
cargo test -p el-runtime --features gc-stress-test
cargo test --release -p el-runtime --features gc-stress-test
LLVM_SYS_231_PREFIX=/opt/homebrew/opt/llvm \
  cargo test -p el-driver --features gc-stress-test --test native
LLVM_SYS_231_PREFIX=/opt/homebrew/opt/llvm \
  cargo test -p el-driver --features allocation-failure-test --test native
```

`gc-stress-test`, `allocation-failure-test`, and `kill-stress-test` are separate
conformance build modes, not EL source options. Do not combine them.

## Actor runtime validation

Darwin arm64 and aarch64 Linux builds use green actors by default.
Set `EL_WORKERS=<n>` to change the worker count, or `EL_SCHEDULER=threads` to select one OS thread per actor.
Sanitizer builds always use OS threads.

Kill stress ends every actor except `main` at pseudo-random safepoints. Run only
the dedicated test, because other native tests expect their actors to finish:

```sh
LLVM_SYS_231_PREFIX=/opt/homebrew/opt/llvm \
  EL_KILL_STRESS_SEED=7 \
  cargo test -p el-driver --features kill-stress-test --test native -- kill_stress
```

`EL_KILL_STRESS_MEAN` sets the mean distance between kills, default 400
safepoints. Stress builds reduce scheduler fixture sizes because each managed
allocation collects.

An isolated-library manifest requires a host C compiler for the companion
helper. `CC` selects that compiler. Validate the linking and helper path with:

```sh
LLVM_SYS_231_PREFIX=/opt/homebrew/opt/llvm \
  cargo test -p el-cli --features managed-runtime --test isolated_ffi
```

Keep `<program>-ffi-helper` beside the program when deploying an isolated build.

## Debug an EL program

Development builds carry DWARF line tables and function names. Release builds
omit them. Local variables, types, and runtime backtraces are unavailable.
Build your project, then open its executable in LLDB:

```sh
el build
lldb build/<target-triple>/debug/<package-name>
```

Set a source breakpoint and start the program:

```text
(lldb) breakpoint set --file main.ell --line 9
(lldb) run
(lldb) bt
```

Frames show EL names and locations, such as `Main.main at main.ell:9:3`.
Inlined functions appear as `[inlined]` frames. On Darwin, keep the
`<package-name>.o` file beside the executable; the debug map points to that
object. `el build` does not run `dsymutil`.

## Handoff check

Run the full contributor check in the compiler checkout:

```sh
make check
```

`make test` runs formatting, Clippy, workspace tests, the Python tool tests, and
`python3 tools/diagnostic_inventory.py --check` without LLVM. If the inventory
check fails, regenerate it as the diagnostics README describes.
`make test-native` runs feature-enabled Clippy, backend, runtime, CLI, and
native tests with LLVM and a C toolchain. It includes GC stress and the
managed allocation-failure test. Workspace tests alone do not run the
feature-gated native suite.

EL standard-library tests live in `tests/stdlib/` and use the ordinary runner:

```sh
cd tests/stdlib
el test
el test --release
```

The terminal package has its own `el test` suite in `packages/tui/`; CLI
pseudo-terminal tests check its terminal behavior.

## V1 release gate

```sh
export LLVM_SYS_231_PREFIX=/opt/homebrew/opt/llvm

cargo fmt --all -- --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
cargo test --release --workspace
cargo test -p el-codegen --features llvm,managed-runtime
cargo test -p el-runtime --features gc-stress-test
cargo test --release -p el-runtime --features gc-stress-test
cargo test -p el-driver --features managed-runtime --test native
cargo test --release -p el-driver --features managed-runtime --test native
cargo test -p el-driver --features gc-stress-test --test native
cargo test --release -p el-driver --features gc-stress-test --test native
cargo test -p el-cli --features managed-runtime --test isolated_ffi
cargo build --workspace --locked --offline
```

Distributions must include the MIT license notice and the notices required by
`LICENSE_POLICY.md`.

## Unicode data regeneration

Unicode 17.0.0 source data and the grapheme conformance corpus are checked in
under `runtime/unicode/17.0.0`. Regenerate the deterministic private tables and
fixtures after verifying pinned inputs:

```sh
python3 tools/generate_unicode_grapheme_tables.py
```

Normal builds consume the checked-in generated files and do not require Python,
network access, a host Unicode library, or locale data.

The lowercase mapping uses checked-in EL data generated from the bundled
Unicode 17.0.0 `UnicodeData.txt` and unconditional `SpecialCasing.txt` mappings,
independently of the Rust toolchain's Unicode version:

```sh
rustc tools/generate_lowercase.rs -o /tmp/el-generate-lowercase
/tmp/el-generate-lowercase
el fmt stdlib/string.ell
```

## Network TLS validation

Darwin links the system Network and Security frameworks. No separate TLS
library is needed by EL executables. Offline tests use OpenSSL 3 when available
and skip with a reason otherwise. They do not install trust roots.

Trusted TLS, host-name mismatch, and TLS read-timeout tests require network opt-in:

```sh
EL_NET_TLS_ONLINE=1 LLVM_SYS_231_PREFIX=/opt/homebrew/opt/llvm \
  cargo test -p el-driver --features gc-stress-test --test native tls_trusted -- --nocapture
```

Default validation uses local peers and reserved `.invalid` names.

## Sanitizers and fuzzing

`EL_RUNTIME_SANITIZE=address,undefined` instruments the private C runtime;
Boehm GC remains uninstrumented. Set `ASAN_OPTIONS=detect_leaks=0` because the
collector's allocations are not tracked. Use the same sanitizer setting for
all code linking that runtime. Unset the setting to return to a normal build.

Actor runtime tests also run under ThreadSanitizer:

```sh
EL_RUNTIME_SANITIZE=thread cargo test -p el-runtime --features boehm
```

On Linux, ThreadSanitizer delays the signals that Boehm uses to stop threads.
Disable collection for this synchronization check:

```sh
GC_DONT_GC=1 EL_RUNTIME_SANITIZE=thread cargo test -p el-runtime --features boehm
```

Collection-dependent tests skip in this mode and run in the other gates.
Darwin uses Mach calls to stop threads and needs no `GC_DONT_GC` setting.

Repeat the timing-dependent suite before trusting one passing run.
ThreadSanitizer's shadow stack is limited to 65,536 entries. Deep recursion can
exceed that limit before an OS-thread actor reaches its runtime stack limit.
Keep recursive sanitizer fixtures below that depth.

Workspace tests include seeded parser and formatter mutations and a mutation
test for resolution, checking, lowering, and Generic Core verification. Set
`EL_MUTATION_ROUNDS` to change its default of 40 mutations per source.
Coverage-guided `parse`, `format`, and `check` targets under `fuzz/` need
nightly Rust. See the authoritative
[build instructions](https://github.com/el-lang-org/el/blob/main/docs/BUILDING.md#sanitizers-and-fuzzing)
for commands and corpus handling.
